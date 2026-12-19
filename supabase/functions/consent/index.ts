import { createClient } from "npm:@supabase/supabase-js@2.49.1";

type Action = "adult" | "under14" | "confirm_guardian";

type Body = {
  action?: Action;
  birthDate?: string;
  guardianEmail?: string;
  consentVersion?: string;
  token?: string;
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function computeIsUnder14(birthDate: string): boolean {
  const birth = new Date(`${birthDate}T00:00:00Z`);
  if (Number.isNaN(birth.getTime())) throw new Error("Fecha de nacimiento no válida");

  const now = new Date();
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - birth.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < birth.getUTCDate())) {
    age -= 1;
  }
  return age < 14;
}

async function hashToken(token: string): Promise<string> {
  const bytes = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function newToken(): string {
  return `${crypto.randomUUID()}-${crypto.randomUUID().replace(/-/g, "")}`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    return json({ error: "Missing server configuration" }, 500);
  }

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }
  if (!body || typeof body !== "object") {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const action = body.action;
  if (action !== "adult" && action !== "under14" && action !== "confirm_guardian") {
    return json({ error: "Unknown action" }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);

  try {
    if (action === "confirm_guardian") {
      const token = (body.token || "").trim();
      if (!token) return json({ error: "Falta el token de autorización" }, 400);

      const tokenHash = await hashToken(token);
      const nowIso = new Date().toISOString();

      const { data: request, error: requestError } = await admin
        .from("guardian_consent_requests")
        .select("id, user_id, consent_version, expires_at, confirmed_at")
        .eq("token_hash", tokenHash)
        .is("confirmed_at", null)
        .maybeSingle();

      if (requestError) throw requestError;
      if (!request) {
        return json({ error: "El enlace no es válido o ya fue usado" }, 404);
      }
      if (request.expires_at && request.expires_at < nowIso) {
        return json({ error: "El enlace ha caducado. Pide una nueva autorización." }, 410);
      }

      const { data: profile, error: profileReadError } = await admin
        .from("profiles")
        .select("consent_given_at, consent_version")
        .eq("id", request.user_id)
        .maybeSingle();
      if (profileReadError) throw profileReadError;

      const { error: markError } = await admin
        .from("guardian_consent_requests")
        .update({ confirmed_at: nowIso })
        .eq("id", request.id);

      if (markError) throw markError;

      const { error: profileError } = await admin
        .from("profiles")
        .update({
          // Se conserva la fecha en la que la persona aceptó el tratamiento;
          // ahora se añade la autorización del tutor.
          consent_given_at: profile?.consent_given_at || nowIso,
          consent_version: request.consent_version || profile?.consent_version || "1.0",
          guardian_consent_given_at: nowIso,
          is_under_14: true,
        })
        .eq("id", request.user_id);

      if (profileError) throw profileError;

      return json({ ok: true, status: "guardian_confirmed" });
    }

    // adult / under14 requieren sesión válida del propio usuario.
    const authHeader = req.headers.get("Authorization") || "";
    const jwt = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!jwt) return json({ error: "Falta sesión activa" }, 401);

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(jwt);
    if (authError || !authData?.user) {
      return json({ error: "Sesión no válida" }, 401);
    }
    const user = authData.user;

    const birthDate = (body.birthDate || "").trim();
    if (!birthDate) return json({ error: "Falta la fecha de nacimiento" }, 400);
    const isUnder14 = computeIsUnder14(birthDate);
    const consentVersion = body.consentVersion || "1.0";
    const nowIso = new Date().toISOString();

    if (action === "adult") {
      if (isUnder14) {
        return json({ error: "Para menores de 14 años se requiere autorización del tutor" }, 400);
      }

      const { error } = await admin
        .from("profiles")
        .update({
          birth_date: birthDate,
          is_under_14: false,
          consent_given_at: nowIso,
          consent_version: consentVersion,
          guardian_email: null,
          guardian_consent_given_at: null,
        })
        .eq("id", user.id);

      if (error) throw error;
      return json({ ok: true, status: "consented" });
    }

    // action === "under14"
    if (!isUnder14) {
      return json({ error: "Esta opción es solo para menores de 14 años" }, 400);
    }
    const guardianEmail = (body.guardianEmail || "").trim();
    if (!guardianEmail || !guardianEmail.includes("@")) {
      return json({ error: "Introduce un email de tutor válido" }, 400);
    }

    const resendKey = Deno.env.get("RESEND_API_KEY");
    const fromEmail = Deno.env.get("GDPR_FROM_EMAIL");
    const siteUrl = Deno.env.get("SITE_URL");
    if (!resendKey || !fromEmail || !siteUrl) {
      return json({ error: "Falta configuración de email (RESEND_API_KEY, GDPR_FROM_EMAIL, SITE_URL)" }, 500);
    }

    const token = newToken();
    const tokenHash = await hashToken(token);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    // Solo una solicitud vigente por usuario.
    const { error: deleteError } = await admin
      .from("guardian_consent_requests")
      .delete()
      .eq("user_id", user.id)
      .is("confirmed_at", null);
    if (deleteError) throw deleteError;

    const { error: insertError } = await admin.from("guardian_consent_requests").insert({
      user_id: user.id,
      guardian_email: guardianEmail,
      token_hash: tokenHash,
      consent_version: consentVersion,
      expires_at: expiresAt,
    });
    if (insertError) throw insertError;

    const { error: profileError } = await admin
      .from("profiles")
      .update({
        birth_date: birthDate,
        is_under_14: true,
        guardian_email: guardianEmail,
        consent_given_at: nowIso,
        consent_version: consentVersion,
        guardian_consent_given_at: null,
      })
      .eq("id", user.id);
    if (profileError) throw profileError;

    const confirmUrl = `${siteUrl.replace(/\/$/, "")}/confirmar-tutor?token=${encodeURIComponent(token)}`;
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [guardianEmail],
        subject: "Autorización de consentimiento - Registro emocional",
        html: [
          "<p>Se ha solicitado autorización para el registro emocional de una persona menor de 14 años.</p>",
          "<p>Puedes revisar la política de privacidad antes de autorizar.</p>",
          `<p><a href="${confirmUrl}">Autorizar el consentimiento</a></p>`,
          "<p>Este enlace caduca en 7 días y solo se puede usar una vez.</p>",
        ].join(""),
      }),
    });

    if (!emailResponse.ok) {
      const detail = await emailResponse.text();
      console.error("Resend error", emailResponse.status, detail);
      return json(
        {
          error: "La solicitud se guardó, pero no se pudo enviar el correo. Vuelve a intentarlo.",
          status: "guardian_pending",
        },
        502,
      );
    }

    return json({ ok: true, status: "guardian_pending", guardian_email: guardianEmail });
  } catch (err) {
    console.error("consent function error", err);
    return json({ error: err instanceof Error ? err.message : "Error interno" }, 500);
  }
});
