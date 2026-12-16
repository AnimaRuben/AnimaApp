import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

type ScheduleRow = {
  id: string;
  user_id: string;
  scheduled_at: string;
};

type SubscriptionRow = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

const corsHeaders = {
  "Content-Type": "application/json",
};

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: corsHeaders,
    });
  }

  const cronSecret = Deno.env.get("CRON_SECRET");
  const authHeader = req.headers.get("Authorization") || "";
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: corsHeaders,
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const vapidSubject = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com";

  if (!supabaseUrl || !serviceRoleKey || !vapidPublicKey || !vapidPrivateKey) {
    return new Response(JSON.stringify({ error: "Missing server configuration" }), {
      status: 500,
      headers: corsHeaders,
    });
  }

  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  const nowIso = new Date().toISOString();
  const { data: dueSchedules, error: scheduleError } = await supabase
    .from("notification_schedule")
    .select("id, user_id, scheduled_at")
    .eq("sent", false)
    .lte("scheduled_at", nowIso)
    .order("scheduled_at", { ascending: true })
    .limit(200);

  if (scheduleError) {
    return new Response(JSON.stringify({ error: scheduleError.message }), {
      status: 500,
      headers: corsHeaders,
    });
  }

  const schedules = (dueSchedules || []) as ScheduleRow[];
  if (schedules.length === 0) {
    return new Response(JSON.stringify({ ok: true, processed: 0, sent: 0, removed: 0 }), {
      status: 200,
      headers: corsHeaders,
    });
  }

  const userIds = [...new Set(schedules.map((s) => s.user_id))];
  const { data: subsData, error: subsError } = await supabase
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", userIds);

  if (subsError) {
    return new Response(JSON.stringify({ error: subsError.message }), {
      status: 500,
      headers: corsHeaders,
    });
  }

  const subs = (subsData || []) as SubscriptionRow[];
  const subsByUser = new Map<string, SubscriptionRow[]>();
  for (const sub of subs) {
    const list = subsByUser.get(sub.user_id) || [];
    list.push(sub);
    subsByUser.set(sub.user_id, list);
  }

  let sentCount = 0;
  let removedCount = 0;
  let processedCount = 0;

  for (const schedule of schedules) {
    const userSubs = subsByUser.get(schedule.user_id) || [];
    processedCount += 1;

    // Si no hay suscripciones, marcar como enviado para no reintentar indefinidamente.
    if (userSubs.length === 0) {
      await supabase
        .from("notification_schedule")
        .update({ sent: true, sent_at: new Date().toISOString() })
        .eq("id", schedule.id);
      continue;
    }

    let anySuccess = false;
    let hasRemainingSub = false;

    for (const sub of userSubs) {
      const payload = JSON.stringify({
        title: "Registro emocional",
        body: "¿Cómo te sientes ahora? Tómate un momento para registrarlo.",
        url: "/",
        tag: `reminder-${schedule.id}`,
      });

      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload,
          { TTL: 60 * 60 },
        );
        sentCount += 1;
        anySuccess = true;
        hasRemainingSub = true;
      } catch (err) {
        const status = (err as { statusCode?: number })?.statusCode;
        if (status === 404 || status === 410) {
          await supabase.from("push_subscriptions").delete().eq("id", sub.id);
          removedCount += 1;
          // suscripción expirada: no cuenta como restante
        } else {
          console.error("Push send error", { scheduleId: schedule.id, subId: sub.id, status, err });
          hasRemainingSub = true; // error temporal, reintentar después
        }
      }
    }

    // Marcar como enviado si se entregó a alguna suscripción, o si no quedan suscripciones válidas.
    if (anySuccess || !hasRemainingSub) {
      await supabase
        .from("notification_schedule")
        .update({ sent: true, sent_at: new Date().toISOString() })
        .eq("id", schedule.id);
    }
    // Si no hubo éxito pero quedan subs con error temporal, no se marca: se reintenta en la próxima ejecución.
  }

  return new Response(
    JSON.stringify({ ok: true, processed: processedCount, sent: sentCount, removed: removedCount }),
    { status: 200, headers: corsHeaders },
  );
});
