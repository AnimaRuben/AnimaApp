# Arquitectura — Registro emocional (PWA)

> Documentación técnica para mantenimiento del proyecto. Para instalación y uso rápido, ver [`README.md`](./README.md).

## 1. Visión general del proyecto

**Qué es.** Aplicación web progresiva (PWA) para registrar estados emocionales de forma estructurada y analizar los registros desde un panel de administración.

**Para quién.**
- **Usuarios**: registran cómo se sienten (valencia, activación, intensidad, nombre de emoción, sensaciones corporales y descripción opcional).
- **Administradores**: revisan patrones por usuario o por grupo, detectan disonancias respecto al diccionario RULER, y exportan informes PDF.

**Problema que resuelve.**
- Captura consistente de datos emocionales (en vez de notas libres no estructuradas).
- Persistencia segura por usuario en Supabase (PostgreSQL + Auth) con Row Level Security (RLS).
- Análisis visual (histogramas, diagrama de cuadrantes, parcelas) y alertas automáticas para seguimiento.
- Recordatorios opcionales por notificaciones push (PWA).

**Alcance actual.** Proyecto funcionalmente completo hasta la fase final: fases 1, 1.5, 2.5, 2A, 2B, 2C (incluida ampliación) y fase final de automatización de búsquedas (alertas). No hay backend propio aparte de Supabase (BaaS) y una Edge Function para recordatorios.

## 2. Diagrama de flujo

```mermaid
flowchart LR
  subgraph U[Usuario]
    A[Login / Registro\n/login]
    B[Tutoriales\n/tutorial\n/instalar]
    C[Registro emocional\n/ por pasos]
    D[Ajustes / Notificaciones\n/ajustes]
  end

  subgraph FE[Frontend PWA\nReact + Vite]
    SW[Service Worker\nsrc/sw.js]
  end

  subgraph SB[Supabase]
    AUTH[Auth\nemail + contraseña]
    DB[(PostgreSQL + RLS)]
    EF[Edge Function\nsend-reminders]
  end

  subgraph AD[Administrador]
    P[Panel /panel\nsolo role=admin]
    P1[Panel 1\nRegistros por tiempo]
    P2[Panel 2\nCuadrantes y parcelas]
    P3[Panel 3\nDisonancias/divisiones/solapamientos]
    AL[Alertas automáticas]
    PDF[Exportar PDF]
  end

  A --> AUTH
  AUTH --> B --> C
  C -->|insert| DB
  DB -->|emotion_records\nbody_sensations| C

  D -->|push_subscriptions\nnotification_schedule\nprofiles| DB
  EF -->|lee pendientes\nservice_role| DB
  EF -->|Web Push| SW
  SW -->|notificación + click| C

  P -->|consultas con sesión anon + RLS| DB
  DB -->|datos propios o admin via is_admin()| P
  P --> P1 & P2 & P3
  P1 & P2 & P3 --> AL
  P --> PDF
```

**Notas de confianza:**
- El frontend usa **solo** `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (`src/lib/supabaseClient.js`). Nunca usa `service_role`.
- La Edge Function `send-reminders` usa `SUPABASE_SERVICE_ROLE_KEY` en servidor (secreto), no en el cliente.
- El acceso a datos de otros usuarios en el panel depende de RLS + `public.is_admin()`.

## 3. Stack técnico

| Capa | Tecnología | Uso en el proyecto |
|---|---|---|
| Frontend | React 18, React Router 6 | SPA, rutas protegidas, estado de UI |
| Build | Vite 6 (`@vitejs/plugin-react`) | Desarrollo y build (`dist/`) |
| PWA | `vite-plugin-pwa` (injectManifest), Workbox | Manifest, precache, service worker propio |
| Backend/BaaS | Supabase Auth + Postgres + RLS | Autenticación, datos, seguridad por filas |
| Funciones server-side | Supabase Edge Functions (Deno) | Envío de recordatorios push (`send-reminders`) |
| Visualización Panel 1 | Recharts | Histogramas diario/semanal y franjas horarias |
| Visualización Panel 2 | SVG propio (React) | Grid 10x10, celdas, parcelas fusionadas, interacción |
| Exportación | jsPDF | PDF vectorial (Panel 1) + imagen de cuadrantes (SVG→PNG) |
| Fechas/zona horaria | `date-fns`, `date-fns-tz` | Normalización por `profiles.timezone`, rangos, series |
| Despliegue | Vercel | SPA rewrite (`vercel.json`) |

**Dependencias relevantes (`package.json`):** `@supabase/supabase-js`, `react`, `react-dom`, `react-router-dom`, `recharts`, `date-fns`, `date-fns-tz`, `jspdf`, `html2canvas`, `vite-plugin-pwa`/Workbox.

> Nota: `html2canvas` está en dependencias; la exportación actual del PDF dibuja el Panel 1 con vectores jsPDF y renderiza los cuadrantes convirtiendo SVG a PNG en canvas (`src/lib/pdfExport.js`).

## 4. Estructura de carpetas

```text
emociones-pwa/
├── public/                          # Iconos/favicons PWA
├── src/
│   ├── main.jsx                     # Bootstrap React + AuthProvider + BrowserRouter
│   ├── App.jsx                      # Definición de rutas
│   ├── sw.js                        # Service Worker (precache + push + click)
│   ├── context/
│   │   └── AuthContext.jsx          # Sesión, perfil, acciones de perfil
│   ├── components/
│   │   ├── ProtectedRoute.jsx       # Guardia de auth/tutorial/PWA/admin
│   │   ├── Layout.jsx               # Cabecera/navegación
│   │   ├── NotificationToggle.jsx   # Activación push en ajustes
│   │   ├── BodySensationList.jsx    # UI sensaciones corporales
│   │   ├── LikertScale.jsx          # Escala de intensidad 1-5
│   │   ├── ConfirmDialog.jsx        # Diálogo de confirmación
│   │   ├── record/                  # Pasos del formulario de registro
│   │   ├── dashboard/               # Panel admin (provider, paneles, alertas, PDF)
│   │   ├── consent/                 # Formulario de consentimiento y tutor
│   │   ├── legal/                   # Render de documentos legales
│   │   └── settings/                # Exportación y borrado de cuenta
│   ├── content/
│   │   └── legalTexts.js            # Textos legales (pendientes de pegar)
│   ├── pages/
│   │   ├── LoginPage.jsx
│   │   ├── ConsentPage.jsx
│   │   ├── GuardianConsentConfirmationPage.jsx
│   │   ├── PrivacyPolicyPage.jsx
│   │   ├── FamiliesInfoPage.jsx
│   │   ├── TutorialPage.jsx
│   │   ├── PwaInstallTutorialPage.jsx
│   │   ├── RecordPage.jsx
│   │   ├── SettingsPage.jsx
│   │   └── DashboardPage.jsx
│   ├── lib/
│   │   ├── supabaseClient.js        # Cliente Supabase (anon)
│   │   ├── consent.js               # Helpers RGPD + llamadas a Edge Functions
│   │   ├── userDataExport.js        # Exportación JSON del usuario
│   │   ├── push.js                  # Soporte/alta/baja de suscripción push
│   │   ├── dashboardQueries.js      # Consultas Supabase del panel
│   │   ├── dashboardData.js         # Normalización timezone + series/filtros
│   │   ├── quadrantData.js          # Celdas, parcelas, geometría SVG
│   │   ├── rulerDictionary.js       # Diccionario RULER + normalización
│   │   ├── panel3Data.js            # Disonancias/divisiones/solapamientos
│   │   ├── alertsData.js            # Cálculo puro de alertas
│   │   └── pdfExport.js             # Generación de PDF
│   └── styles/app.css               # Estilos globales
├── supabase/
│   ├── schema.sql                   # Base: profiles, emotion_records, body_sensations, RLS
│   ├── phase2_5_notifications.sql   # Push + schedule + funciones de generación
│   ├── phase2a_admin_access.sql     # Rol admin + is_admin() + policies admin
│   ├── phase2c_ruler_dissonances.sql
│   ├── phase2c_ruler_dictionary_additions.sql
│   ├── phase1_1_gdpr.sql            # Campos RGPD, tutor, has_valid_consent(), FK
│   └── functions/
│       ├── send-reminders/index.ts  # Edge Function de recordatorios push
│       ├── consent/index.ts         # Consentimiento: genera enlace del tutor (sin email)
│       └── delete-account/index.ts  # Borrado de cuenta con service_role
├── .env.example
├── vercel.json
├── vite.config.js
├── README.md
└── ARCHITECTURE.md
```

**Archivos clave (responsabilidad rápida):**
- `src/App.jsx`: rutas (`/login`, `/tutorial`, `/instalar`, `/ajustes`, `/panel`, `/`).
- `src/components/ProtectedRoute.jsx`: redirecciones por sesión/perfil/tutorial/PWA/admin/consentimiento RGPD.
- `src/pages/ConsentPage.jsx`: alta de consentimiento; en menores genera y muestra el enlace del tutor (sin envío de correo).
- `src/lib/consent.js`: `consentStatus`, `hasValidConsent` y llamadas a `consent` / `delete-account`.
- `src/content/legalTexts.js`: única fuente de los textos de privacidad, consentimiento y familias.
- `src/context/AuthContext.jsx`: carga/creación defensiva de perfil, sincroniza timezone, acciones `markTutorialSeen`, `markPwaTutorialSeen`, `setNotificationsEnabled`.
- `src/pages/RecordPage.jsx`: flujo de 5 pasos y guardado en `emotion_records` + `body_sensations`.
- `src/pages/DashboardPage.jsx`: carga datos, calcula series/resúmenes/alertas, compone paneles.
- `src/components/dashboard/DashboardProvider.jsx`: estado compartido `selection`, `range`, `invertSelection`.
- `src/lib/dashboardData.js`: normalización por timezone y filtrado por rango local.
- `src/lib/rulerDictionary.js`: diccionario base RULER y matching (exact/stem/ambiguous/missing).

## 5. Base de datos

Modelo en Supabase (Postgres). Todas las tablas de datos usan RLS.

### Tablas

| Tabla | Propósito | Campos/relaciones clave |
|---|---|---|
| `public.profiles` | Perfil de usuario y flags de onboarding/configuración/RGPD | `id` (PK, FK `auth.users.id`), `email`, `has_seen_tutorial`, `has_seen_pwa_tutorial`, `timezone`, `notifications_enabled`, `role` (`user`/`admin`), `consent_given_at`, `consent_version`, `birth_date`, `is_under_14`, `guardian_email`, `guardian_consent_given_at`, timestamps |
| `public.guardian_consent_requests` | Solicitudes de autorización de tutores (solo service_role) | `id`, `user_id` (FK `auth.users`, cascade), `guardian_email`, `token_hash` (SHA-256, unique), `consent_version`, `created_at`, `expires_at`, `confirmed_at` |
| `public.emotion_records` | Registro emocional principal | `id` (PK), `user_id` (FK `auth.users`), `valence`, `valence_intensity`, `activation`, `activation_intensity`, `feeling_word`, `description` (<=140), `created_at` |
| `public.body_sensations` | Sensaciones corporales asociadas a un registro | `id` (PK), `record_id` (FK `emotion_records`, cascade), `body_part`, `sensation`, `intensity` |
| `public.push_subscriptions` | Suscripciones Web Push por dispositivo/usuario | `id`, `user_id`, `endpoint`, `p256dh`, `auth`, `user_agent`, timestamps; `unique(user_id, endpoint)` |
| `public.notification_schedule` | Horarios planificados de recordatorios | `id`, `user_id`, `scheduled_at`, `local_date`, `sent`, `sent_at`, `created_at`; `unique(user_id, scheduled_at)` |
| `public.ruler_dissonances` | Disonancias confirmadas por admin | `id`, `user_id`, `record_id` (unique), valores usuario/esperado, `detection_type`, `confirmed_by`, `created_at` |
| `public.ruler_dictionary_additions` | Palabras añadidas al diccionario por admin | `id`, `word`, `normalized_word` (unique), `quadrant`, `confirmed_by`, `created_at` |

### RLS y políticas (resumen)

| Tabla | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `profiles` | propio (`id = auth.uid()`) + admin (`is_admin()`) | propio (`id = auth.uid()`) | propio (`id = auth.uid()`) | — |
| `emotion_records` | propio (`user_id = auth.uid()`) + admin | propio (`user_id = auth.uid()`) y `has_valid_consent(auth.uid())` | — | — |
| `guardian_consent_requests` | — (sin policies; solo service_role desde Edge Functions) | — | — | — |
| `body_sensations` | propio si el `record_id` pertenece al usuario + admin | propio si el `record_id` pertenece al usuario | — | — |
| `push_subscriptions` | propio | propio | propio | propio |
| `notification_schedule` | propio | — (solo funciones SECURITY DEFINER / service role) | — | — |
| `ruler_dissonances` | admin | admin y `confirmed_by = auth.uid()` | admin y `confirmed_by = auth.uid()` | admin |
| `ruler_dictionary_additions` | admin | admin y `confirmed_by = auth.uid()` | admin | admin |

### Funciones / triggers / extensiones
- `public.handle_new_user()` + trigger `on_auth_user_created`: crea fila en `profiles` al registrarse.
- `public.is_admin()`: función `SECURITY DEFINER` estable; evita recursión RLS y centraliza el rol admin.
- `public.has_valid_consent(uuid)`: exige consentimiento vigente y, si es menor de 14, autorización del tutor.
- `public.protect_gdpr_columns()`: trigger que impide que el cliente anon/authenticated escriba campos RGPD.
- `generate_notification_schedule_for_user`, `generate_daily_schedules`, `ensure_today_schedule`: generación de horarios (fase 2.5).
- Extensiones usadas en SQL: `pgcrypto` (UUIDs), y en fase 2.5 también `pg_net` / `pg_cron` (habilitación indicada en SQL).

### Notas de modelo
- No se modifica `emotion_records` ni `body_sensations` para 2C/alertas: el análisis se calcula sobre datos existentes.
- Las tablas de fase 2C se crean por SQL manual idempotente.

## 6. Fases del proyecto

| Fase | Objetivo | Implementación principal | SQL / config |
|---|---|---|---|
| 1 | Registro emocional base | Auth email+contraseña, tutorial, formulario por pasos, guardado en Supabase | `schema.sql` |
| 1.5 | Onboarding PWA / ajustes | Tutorial de instalación PWA, página de ajustes, mejoras de flujo | (sin SQL nuevo específico) |
| 1.1 | RGPD completo | Consentimiento informado, menores con tutor, páginas legales, exportación y borrado de cuenta | `phase1_1_gdpr.sql`, Edge Functions `consent` y `delete-account` |
| 2.5 | Notificaciones push | Suscripción push, horario local por usuario, Edge Function `send-reminders`, SW recibe/click | `phase2_5_notifications.sql`, secretos/VAPID/función |
| 2A | Panel admin (base) | Ruta `/panel` solo admin, selector usuario, barra de tiempo compartida, Panel 1 (diario/semanal/horas), normalización por timezone | `phase2a_admin_access.sql` |
| 2B | Panel 2 (cuadrantes) | Grid 10x10 valencia×activación, detalle de casilla, parcelas por similitud, vista día/resumen | Requiere 2A (lectura admin) |
| 2C | Panel 3 + grupo + PDF | Disonancias RULER (detectar/confirmar), divisiones, solapamientos, análisis por grupo, exportación PDF | `phase2c_ruler_dissonances.sql` |
| 2C (ampliación) | Diccionario compartido + PDF legible | Añadir palabra al diccionario desde disonancia pendiente; PDF con histograma vectorial y páginas de cuadrantes más legibles | `phase2c_ruler_dictionary_additions.sql` |
| Final | Automatización de búsquedas (alertas) | Alertas automáticas por panel, toggle mostrar/ocultar, botón Recalcular, filtrado de alertas insuficientes en UI | Sin SQL nuevo |

## 7. Flujos principales

### 7.1 Registro emocional
1. Usuario autenticado entra en `/` (`RecordPage`).
2. Completa 5 pasos: valencia, activación, palabra, sensaciones corporales, descripción (opcional).
3. Se inserta `emotion_records` y, si hay, `body_sensations`.
4. Se muestra confirmación (`RecordSuccess`).

### 7.2 Auth y onboarding
- `/login`: registro/inicio de sesión con Supabase Auth.
- `ProtectedRoute` controla acceso por sesión, consentimiento RGPD y flags (`has_seen_tutorial`, `has_seen_pwa_tutorial`, `role`).
- `AuthContext` carga perfil, lo crea defensivamente si falta y actualiza `timezone` del dispositivo cuando cambia.

### 7.2.1 Consentimiento RGPD (Mejora 1.1)
1. Sin `consent_given_at` vigente, `/login` y las rutas protegidas redirigen a `/consentimiento`.
2. La Edge Function `consent` valida la fecha de nacimiento en servidor y calcula `is_under_14`.
3. Adulto: guarda fecha/versión de consentimiento y continúa al tutorial.
4. Menor de 14: guarda la solicitud en `guardian_consent_requests` con un token SHA-256 y **devuelve `confirmationUrl`**; no se envía correo. El enlace se muestra y se puede copiar en la pantalla del menor y se conserva en `sessionStorage`.
5. El centro entrega el enlace en mano o recoge el consentimiento en papel; al abrir `/confirmar-tutor?token=...`, `confirm_guardian` marca `confirmed_at` y `guardian_consent_given_at`.
6. Hasta entonces `has_valid_consent()` es falsa y RLS impide insertar en `emotion_records`.
7. En `/ajustes`: exportación `mis_datos_YYYY-MM-DD.json` y borrado con reautenticación; `delete-account` usa `service_role` y el JWT verificado.

### 7.3 Notificaciones push
1. Usuario activa notificaciones en `/ajustes` (`NotificationToggle`).
2. El navegador concede permiso y se crea suscripción Push (`src/lib/push.js`).
3. La suscripción se guarda en `push_subscriptions`; se asegura horario del día (`ensure_today_schedule` RPC).
4. La Edge Function `send-reminders` consulta horarios pendientes y envía Web Push.
5. `src/sw.js` muestra la notificación y abre/enfoca la app al hacer click.

### 7.4 Panel de administración
- Ruta `/panel` protegida por `requireAdmin`.
- `DashboardProvider` mantiene estado compartido: `selection` (all/user/group), `range`, `invertSelection`.
- `DashboardPage` carga perfiles/registros/disonancias/additions y calcula datos derivados con `useMemo`.

### 7.5 Panel 1 (línea de registros)
- `dashboardData.js` normaliza `created_at` a fecha/hora local según `profiles.timezone`.
- Se generan series diarias/semanales y estadísticas horarias.
- `TimeBar` define rango; `invertSelection` invierte el filtro.

### 7.6 Panel 2 (cuadrantes y parcelas)
- `quadrantData.js` mapea cada registro a coordenada `(x,y)` en grid 10x10.
- Celdas: conteo, nombres, descripciones y recordIds.
- Parcelas: agrupa celdas adyacentes (8 direcciones) con nombre top similar (Levenshtein <= 3).
- `QuadrantChart` (SVG) renderiza; al seleccionar celda/parcela se cargan sensaciones bajo demanda.

### 7.7 Panel 3 (disonancias, divisiones, solapamientos)
- `panel3Data.js` compara `feeling_word` con diccionario base + `ruler_dictionary_additions`.
- Estados de detección: `missing`, `ambiguous`, `match`.
- Pendientes: no confirmadas y sin match en cuadrante esperado.
- Admin puede confirmar disonancia (`ruler_dissonances`) o añadir palabra al diccionario (`ruler_dictionary_additions`).
- También calcula divisiones (misma palabra en varias celdas) y solapamientos (varios nombres en una celda).

### 7.8 Alertas automáticas
- Cálculo puro en `src/lib/alertsData.js` (Panel 1/2/3).
- Cada alerta incluye `insufficientData`; la UI (`AlertsList/AlertsSection`) oculta las insuficientes y ajusta el contador.
- Botón **Recalcular** incrementa versión de cálculo; no recarga Supabase ni cierra listas abiertas.

### 7.9 Exportación PDF
- `ExportPdfButton` invoca `exportDashboardPdf`.
- PDF A4 con jsPDF: cabecera, resumen del periodo, histograma vectorial, franjas horarias, páginas de cuadrantes (sin/con parcelas), detalle por casilla/parcela, disonancias confirmadas, divisiones y solapamientos.
- Usa el resumen del periodo seleccionado por la barra de tiempo.

## 8. Decisiones de diseño clave

- **SVG propio para Panel 2**: permite control exacto del grid 10x10, coordenadas semánticas, fusión de parcelas, hover/selección y render reutilizable en PDF.
- **Recharts para Panel 1**: solución directa para histogramas y series temporales en UI.
- **Diccionario RULER en código + extensiones en BD**: base estable versionada (`rulerDictionary.js`) y aprendizaje operativo por admin (`ruler_dictionary_additions`).
- **Normalización morfológica**: acentos, minúsculas, sufijos/género/plurales y variantes explícitas para reducir falsos pendientes.
- **Análisis por grupo como agregación**: el grupo se trata como conjunto de `user_id` seleccionados; mismas métricas y paneles.
- **Estado compartido en `DashboardProvider`**: evita incoherencias entre selector, barra de tiempo, paneles, alertas y PDF.
- **PDF híbrido (vector + imagen de cuadrante)**: el Panel 1 se dibuja vectorial para legibilidad; los cuadrantes se renderizan desde SVG a PNG para conservar fidelidad visual.
- **Sin `service_role` en frontend**: todas las consultas del cliente usan sesión autenticada + RLS.
- **Alertas insuficientes ocultas en presentación**: el cálculo conserva el estado interno, pero la UI muestra solo hallazgos accionables/informativos con datos suficientes.
- **Timezone por perfil**: evita sesgos al analizar usuarios en zonas distintas (especialmente en vista “Todos”).

## 9. Configuración inicial y despliegue

### 9.1 Prerrequisitos
- Node.js LTS (20/22 recomendado).
- Proyecto Supabase.
- Cuenta Vercel (para despliegue PWA en HTTPS).

### 9.2 Variables de entorno (frontend)
Crear `.env.local` (o variables en hosting) a partir de `.env.example`:

```env
VITE_SUPABASE_URL=https://<tu-proyecto>.supabase.co
VITE_SUPABASE_ANON_KEY=<tu_anon_key>
VITE_VAPID_PUBLIC_KEY=<tu_vapid_public_key>   # necesario para notificaciones push
```

**Nunca** exponer `service_role` en frontend.

### 9.3 SQL en Supabase (orden recomendado)

Ejecutar manualmente en SQL Editor (idempotentes los de fase 2A/2C):

1. `supabase/schema.sql` (base obligatoria)
2. `supabase/phase2_5_notifications.sql` (si se usa notificaciones push)
3. `supabase/phase2a_admin_access.sql` (rol admin + `is_admin()` + policies)
4. `supabase/phase2c_ruler_dissonances.sql` (disonancias confirmadas)
5. `supabase/phase2c_ruler_dictionary_additions.sql` (diccionario compartido)
6. `supabase/phase1_1_gdpr.sql` (consentimiento, tutor, RLS reforzado y FK de borrado)

Asignar admin (después de 2A):

```sql
update public.profiles
set role = 'admin'
where email = 'tu-correo@ejemplo.com';
```

### 9.4 Configuración Supabase Auth
- Email provider con confirmación activada (según configuración actual del proyecto).
- URL Configuration:
  - Site URL local: `http://localhost:5173`
  - Redirect URLs: `http://localhost:5173/**` y la URL pública de producción (`https://.../**`).

### 9.5 Ejecución local

```powershell
npm install
npm run dev
```

Prueba en red local:

```powershell
npm run dev -- --host
```

### 9.6 Build / despliegue (Vercel)
- Build command: `npm run build`
- Output: `dist`
- `vercel.json` incluye rewrite SPA a `index.html`.
- Configurar en Vercel las variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (y `VITE_VAPID_PUBLIC_KEY` si aplica).
- Añadir dominio de producción en Supabase Auth Redirect URLs.

### 9.7 Edge Function `send-reminders` (fase 2.5)
- Código: `supabase/functions/send-reminders/index.ts`.
- Requiere secretos/configuración en entorno Supabase (nombres usados por la función): `CRON_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
- La función valida `Authorization: Bearer <CRON_SECRET>`.
- **Estado**: implementada en repositorio; su despliegue/operación y hardening de seguridad/observabilidad se consideran tareas operativas pendientes de validación en entorno.

### 9.8 Edge Functions de RGPD (Mejora 1.1)
- `supabase/functions/consent/index.ts`: acciones `adult`, `under14` y `confirm_guardian`.
  - Secretos usados: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`.
  - Para `under14` devuelve `{ ok, status: 'guardian_pending', guardian_email, confirmationUrl, confirmationPath, expires_at }`.
  - La URL se construye con la cabecera `Origin`/`Referer` de la petición; si no está, `confirmationPath` es relativo y el cliente lo resuelve con `window.location.origin`.
  - **No hay envío de correos**: no se usan `RESEND_API_KEY`, `GDPR_FROM_EMAIL` ni `SITE_URL`. El enlace lo entrega el centro educativo en mano o recoge el consentimiento en papel.
  - El token solo se guarda hasheado (SHA-256) en `guardian_consent_requests`; `confirm_guardian` es pública y consume el enlace una sola vez.
- `supabase/functions/delete-account/index.ts`: verifica el JWT enviado por el cliente y llama a `auth.admin.deleteUser()` con `service_role`. La contraseña solo se usa en cliente para reautenticar; nunca viaja a la función.

## 10. Seguridad y cumplimiento

### Seguridad implementada (en código/SQL)
- **RLS habilitado** en tablas de datos.
- **Aislamiento por usuario**: políticas `*_own` para registros, sensaciones, perfil y suscripciones.
- **Acceso admin controlado**: `public.is_admin()` (SECURITY DEFINER) y políticas `*_admin_*` en tablas necesarias para panel/2C.
- **Frontend sin secretos privilegiados**: usa clave anon.
- **Confirmación de disonancias/diccionario**: restringida a admin; `confirmed_by` debe ser el usuario autenticado en inserts de 2C.
- **Defensa en cliente**: rutas protegidas por rol y estado de onboarding.

### Consideraciones RGPD / privacidad (operativas)
- Los registros emocionales y sensaciones corporales son **datos sensibles**: aplicar minimización y acceso restringido.
- Consentimiento explícito antes del primer registro; `has_valid_consent()` se exige también en RLS de `emotion_records`.
- Menores de 14: autorización del tutor mediante enlace de un solo uso entregado manualmente por el centro; **no se envían correos**.
- Borrado de cuenta disponible en ajustes con reautenticación y `service_role` solo en servidor; exportación JSON del propio usuario.
- Definir base legal, información a personas usuarias y política de conservación/borrado.
- Limitar el número de administradores y revisar accesos periódicamente.
- El PDF exportado contiene datos personales/sensibles: tratarlo como documento confidencial.

### MFA y hardening (estado)
- **MFA en la app**: no implementado en la UI/código actual.
- **Recomendado**: habilitar MFA para cuentas admin en Supabase Auth y definir política interna de uso.
- **`send-reminders`**: revisar hardening antes de uso productivo (gestión de secretos, rate limits/monitoreo, alertas de fallo, rotación VAPID/cron secret, pruebas E2E).

### Limitaciones conocidas
- No hay umbrales configurables para alertas (las alertas se calculan con reglas fijas).
- No hay historial de alertas ni notificaciones basadas en alertas.
- El proyecto no incluye suite de tests automatizados en `package.json` (solo `dev/build/preview`).
- El bundle JS principal supera 500 kB en build (advertencia de Vite; no bloqueante).

## Mejora 3.5: exportación CSV/JSON
- Botones **Exportar CSV** y **Exportar JSON** en el panel, junto a Exportar PDF.
- Respetan usuario/grupo y rango de tiempo (incluye invertir selección).
- JSON: un archivo con `selection`, `range`, `records`, `body_sensations`, `alerts`, `dissonances`, `divisions`, `overlaps`.
- CSV: varios archivos (registros, sensaciones, alertas, disonancias confirmadas, divisiones, solapamientos).
- Las alertas se exportan completas con `insufficient_data`; disonancias confirmadas limitadas al rango (`confirmedInRange`).
- Sin SQL nuevo ni cambios en el cálculo de métricas.

## Mejora 3.4 (comparacion)


### Mejora 3.4 (comparacion entre grupos)
- Selector con modo Comparar (A/B), cada lado: all/user/group. Estado en DashboardContext (selection.type='compare').
- DashboardPage calcula dos pipelines independientes (A/B) reutilizando queries y funciones puras existentes; rango comun.
- Panel 1 comparativo superpone series (diario/semanal/evolucion) y muestra horas lado a lado; Panel 2/3 se renderizan dos veces.
- Exportacion comparativa: PDF duplicado por lado; JSON {mode:"comparison",range,a,b}; CSV ZIP con comparison_side/comparison_label.
