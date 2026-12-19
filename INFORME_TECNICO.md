# INFORME TÉCNICO — ÁnimaApp

## 1. Visión general

ÁnimaApp es una aplicación web progresiva (PWA) para el registro estructurado de estados emocionales y su análisis posterior por parte de un administrador. Está construida con React + Vite en el frontend y Supabase (PostgreSQL + Auth + Edge Functions) como backend. Se despliega en Vercel con HTTPS automático.

El sistema tiene dos roles: usuario (registra emociones) y administrador (analiza los datos de todos los usuarios). El control de acceso se basa en Row Level Security (RLS) de PostgreSQL y una función is_admin() que centraliza la verificación del rol.

## 2. Arquitectura

### 2.1. Frontend
- React 18 con React Router 6 para la navegación.
- Vite 6 como bundler y servidor de desarrollo.
- vite-plugin-pwa en modo injectManifest con un Service Worker propio (src/sw.js).
- Recharts para los histogramas del Panel 1.
- SVG propio para el diagrama de cuadrantes del Panel 2.
- jsPDF para la exportación a PDF (histograma vectorial + SVG→PNG para los cuadrantes).
- date-fns y date-fns-tz para la normalización por zona horaria.
- idb para IndexedDB (modo offline).
- client-zip para generar el ZIP de los CSV.

### 2.2. Backend (Supabase)
- PostgreSQL con las tablas: profiles, emotion_records, body_sensations, push_subscriptions, notification_schedule, ruler_dissonances, ruler_dictionary_additions, guardian_consent_requests.
- Auth con email + contraseña, confirmación de email, MFA (TOTP) para administradores.
- Edge Functions (Deno): send-reminders, consent, delete-account.
- pg_cron y pg_net para la generación de horarios y el envío de recordatorios.
- RLS en todas las tablas de datos. Políticas *_own para usuarios y *_admin_* para administradores. La función is_admin() (SECURITY DEFINER) evita la recursión RLS.

### 2.3. Despliegue
- GitHub como repositorio remoto.
- Vercel con despliegue automático desde main, HTTPS gratuito, variables de entorno (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_VAPID_PUBLIC_KEY) y rewrite SPA (vercel.json).

## 3. Funcionalidades

### 3.1. Usuario
- Registro en 5 pasos: sensaciones corporales (lista plana, 0 filas permitidas), valencia + intensidad (1-5), activación + intensidad (1-5), palabra descriptiva, descripción opcional (140 caracteres).
- Tutorial de primera vez (video + juego, placeholders) y tutorial de instalación PWA (iOS/Android).
- Notificaciones push con 4 recordatorios aleatorios al día entre las 08:00 y las 23:59 (hora local del usuario).
- Modo offline con IndexedDB: los registros se guardan localmente y se sincronizan automáticamente al recuperar la conexión. Arranque offline con sesión cacheada.
- Consentimiento informado obligatorio antes de registrar. Detección de menores de 14 años con consentimiento del tutor (enlace de confirmación entregado manualmente por el centro).
- Exportación de datos (mis_datos_YYYY-MM-DD.json) y borrado de cuenta con re-autenticación.
- Páginas legales: /privacidad y /familias.

### 3.2. Administrador
- Acceso a /panel solo con role = 'admin'.
- Selector de usuario, grupo o "Todos". Barra de tiempo compartida con rango e "Invertir selección".
- Panel 1: histograma diario/semanal, hora moda, periodos sin registros, línea de evolución semanal de valencia y activación (con signo).
- Panel 2: diagrama de cuadrantes 10×10 (4 cuadrantes × 25 casillas), coloreado por frecuencia, nombres con frecuencia, detalle de body_sensations y descripción, modo parcela (Levenshtein ≤ 3, fusión en polígono).
- Panel 3: disonancias respecto al diccionario RULER (detección automática + confirmación manual + añadir al diccionario), divisiones (mismo nombre en varias casillas), solapamientos (varios nombres en una casilla).
- Alertas automáticas por panel, con botón "Alertas" (oculto por defecto) y botón "Recalcular". Las alertas con datos insuficientes se ocultan.
- Exportación PDF (histograma vectorial, dos diagramas de cuadrantes, detalle de casillas/parcelas, disonancias, divisiones, solapamientos), CSV (ZIP con 6 CSV) y JSON.
- Análisis por grupo (agregación de varios usuarios) y comparación entre grupos (A vs B, con métricas, paneles duplicados, PDF/CSV/JSON comparativos).

## 4. Seguridad
- RLS en todas las tablas. Los usuarios solo ven sus propios datos; el administrador ve todos gracias a is_admin().
- Frontend solo usa la clave anon (publishable). Nunca service_role.
- Edge Functions usan service_role en servidor (secretos de Supabase).
- MFA activado en la cuenta de administrador (TOTP).
- Campos RGPD protegidos por un trigger BEFORE UPDATE que impide que el rol authenticated modifique consent_given_at, consent_version, birth_date, is_under_14, guardian_email, guardian_consent_given_at.
- emotion_records exige has_valid_consent(auth.uid()) para insertar.
- FK de confirmed_by recreadas con ON DELETE SET NULL para no bloquear el borrado de cuentas admin.
- Edge Function consent con verify_jwt = false para permitir la confirmación pública del tutor, pero con validación del token en guardian_consent_requests (caducidad 7 días, un solo uso).
- Edge Function delete-account verifica el JWT del usuario y usa service_role para auth.admin.deleteUser().

## 5. Cumplimiento RGPD
- Consentimiento explícito (Art. 6.1.a y 9.2.a RGPD) para datos de salud.
- Detección de menores de 14 años (Art. 7 LOPDGDD) con consentimiento del tutor.
- Política de privacidad y hoja de información para familias accesibles desde login y ajustes.
- Sección "No uso de IA para inferir emociones ni perfilado" en la política, alineada con el Art. 5.1.f del Reglamento de IA (UE) 2024/1689.
- Derechos: acceso, rectificación, supresión, portabilidad, limitación, oposición. Exportación de datos y borrado de cuenta implementados.
- Conservación: mientras la cuenta esté activa; borrado en 10 días tras solicitud.
- Encargado del tratamiento: Supabase (servidores en la UE, SOC 2 Type 2, ISO 27001).

## 6. Estructura de carpetas
emociones-pwa/
├── public/
├── src/
│   ├── main.jsx, App.jsx, sw.js
│   ├── context/ (AuthContext, OfflineSyncContext)
│   ├── components/ (UI, record/, dashboard/, consent/, legal/, settings/)
│   ├── pages/ (Login, Tutorial, PwaInstall, Record, Settings, Dashboard, Consent, GuardianConfirmation, PrivacyPolicy, FamiliesInfo)
│   ├── lib/ (supabaseClient, push, dashboardQueries, dashboardData, quadrantData, rulerDictionary, panel3Data, alertsData, pdfExport, dataExport, userDataExport, consent, offlineDb, offlineRecords)
│   ├── content/legalTexts.js
│   └── styles/app.css
├── supabase/
│   ├── schema.sql
│   ├── phase2_5_notifications.sql
│   ├── phase2a_admin_access.sql
│   ├── phase2c_ruler_dissonances.sql
│   ├── phase2c_ruler_dictionary_additions.sql
│   ├── phase1_1_gdpr.sql
│   └── functions/ (send-reminders, consent, delete-account)
├── .env.example, vercel.json, vite.config.js
├── README.md, ARCHITECTURE.md

## 7. Fases del proyecto
| Fase | Objetivo |
|---|---|
| 1 | Registro emocional + Supabase |
| 1.5 | Una pregunta por pantalla |
| 2.5 | Notificaciones push + tutorial PWA |
| 2A | Barra de tiempo + Panel 1 |
| 2B | Panel 2 (cuadrantes y parcelas) |
| 2C | Panel 3 + PDF + análisis por grupo |
| Final | Alertas automáticas |
| 1.3 | MFA admin |
| 4.3 | Documentación (ARCHITECTURE.md) |
| 3.5 | Exportar CSV/JSON (ZIP) |
| 3.3 | Línea de evolución (en PDF) |
| 3.4 | Comparación entre grupos |
| 2.5 | Modo offline real |
| 1.1 | RGPD completo |

## 8. Limitaciones conocidas
- No hay tests automatizados.
- El bundle JS supera 500 kB (advertencia de Vite, no bloqueante).
- No hay umbrales configurables para alertas.
- No hay historial de alertas.
- El modo offline solo aplica a la pantalla de registro del usuario, no al panel de administrador.
- La confirmación del tutor se hace por entrega manual del enlace (no hay envío de correos).
- El diccionario RULER base está en código; las palabras añadidas por el admin se guardan en Supabase.
