# Registro emocional (PWA)

Aplicación web progresiva (PWA) para registrar estados emocionales. Guarda los datos en Supabase (PostgreSQL + Auth) con seguridad por filas (RLS).

> Documentación técnica de arquitectura y mantenimiento: [`ARCHITECTURE.md`](./ARCHITECTURE.md).

## Stack

- **Frontend:** React + Vite (JavaScript)
- **PWA:** `vite-plugin-pwa`
- **Backend:** Supabase (Auth email+contraseña, Postgres, RLS)

## Estructura

```text
emociones-pwa/
├── public/                 # Iconos y favicon
├── src/
│   ├── components/         # Layout, ruta protegida, Likert, lista de sensaciones
│   ├── context/            # AuthContext (sesión + perfil)
│   ├── lib/                # Cliente Supabase
│   ├── pages/              # Login, Tutorial, Registro
│   ├── styles/             # CSS
│   ├── App.jsx
│   └── main.jsx
├── supabase/
│   └── schema.sql          # SQL para crear tablas y políticas RLS
├── .env.example
├── .env.local              # (local, NO subir a git)
├── package.json
└── vite.config.js
```

## 1) Requisitos

- [Node.js LTS](https://nodejs.org/) (20 o 22). Incluye `npm`.

Comprueba en una terminal:

```powershell
node --version
npm --version
```

## 2) Configurar Supabase (hazlo tú)

1. Entra en tu proyecto: https://supabase.com/dashboard
2. **SQL Editor > New query**: pega y ejecuta el contenido de `supabase/schema.sql`.
3. **Authentication > Providers > Email**: deja **Confirm email = ACTIVADO**.
4. **Authentication > URL Configuration**:
   - **Site URL**: `http://localhost:5173`
   - **Redirect URLs**: añade `http://localhost:5173/**`
   - (Cuando despliegues, añade también la URL pública, ej. `https://tu-app.vercel.app/**`).
5. **Verifica el trigger de perfil** (recomendado): crea un usuario de prueba y comprueba en **Table Editor > profiles** que aparece una fila con `has_seen_tutorial = false`. Si no aparece, revisa **Database > Triggers** (`on_auth_user_created`) y los logs.

> Nota: la app incluye un "upsert" defensivo del perfil al iniciar sesión por si el trigger fallara, pero lo ideal es que el trigger funcione.

## 3) Variables de entorno

Ya se incluye un `.env.local` con tu proyecto (solo para uso local). Si necesitas recrearlo, copia `.env.example`:

```env
VITE_SUPABASE_URL=https://fyzpgbodiqnrulcjttvk.supabase.co
VITE_SUPABASE_ANON_KEY=tu_publishable_anon_key
```

**Importante:** nunca uses la clave `service_role` en el frontend.

## 4) Ejecutar en local

```powershell
cd emociones-pwa
npm install
npm run dev
```

Abre: http://localhost:5173

## 5) Probar en el móvil (misma WiFi)

1. Conecta el móvil a la misma WiFi que el ordenador.
2. Arranca el servidor expuesto a la red:

```powershell
npm run dev -- --host
```

3. Abre en el móvil la URL "Network" que muestra la terminal (ej. `http://192.168.X.X:5173`).
4. Para que el **enlace de confirmación de email** funcione desde el móvil en local, añade esa URL de red en Supabase > **Authentication > URL Configuration > Redirect URLs** (ej. `http://192.168.X.X:5173/**`). Alternativa: confirma el email desde el ordenador.

> La instalación como PWA (icono en pantalla de inicio) normalmente requiere HTTPS. En red local puede no aparecer. Para probar la PWA real, despliega la app.

## 6) Desplegar (para probar PWA real en el móvil)

- Sube la carpeta a un repositorio (GitHub) y despliégala en **Vercel** o **Netlify**.
- Comando de build: `npm run build` (salida: `dist/`).
- Configura las variables de entorno en el hosting: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
- Añade la URL pública en Supabase (Site URL / Redirect URLs).

## Comprobación rápida

- [ ] Registro de cuenta (con confirmación de email activada).
- [ ] Confirmo el email y puedo iniciar sesión.
- [ ] La primera vez veo el tutorial; al pulsar "Continuar" voy al registro.
- [ ] Si cierro la app antes de "Continuar", el tutorial vuelve a aparecer.
- [ ] "Ver tutorial" solo navega (no cambia el estado).
- [ ] Puedo guardar un registro con 0 sensaciones corporales.
- [ ] Puedo guardar un registro con varias sensaciones.
- [ ] Veo los datos en Supabase (Table Editor) y RLS impide ver datos de otros usuarios.
# Fase 2A: panel de control
## Ruta
- `/panel` es visible y accesible solo para usuarios con `role = 'admin'` en `profiles`.
- El panel usa el cliente Supabase autenticado (RLS), nunca service_role.
- En la cabecera aparece el enlace "Panel" solo para administradores.

## SQL de administrador
Si tu proyecto no tiene todavía el rol y las políticas de administrador, ejecuta manualmente en SQL Editor:

```sql
\i supabase/phase2a_admin_access.sql
```

O copia y pega el contenido de `supabase/phase2a_admin_access.sql`. El archivo es idempotente.

Para convertirte en administrador:

```sql
update public.profiles
set role = 'admin'
where email = 'tu-correo@ejemplo.com';
```

## Barra de tiempo y Panel 1
- Selecciona rango con los deslizadores de la barra o un punto/día concreto.
- "Invertir selección" muestra todo lo que queda fuera del rango.
- "Ver todo" restablece la selección.
- El panel 1 muestra histograma diario, semanal, hora moda y franjas horarias sin registros.
- Con "Todos los usuarios", cada registro se normaliza con la zona horaria de su propio usuario (`profiles.timezone`).
# Fase 2B: panel 2 (diagrama de cuadrantes y parcelas)
## Qué muestra
- Un plano 10x10 (4 cuadrantes, 5x5 cada uno) con valencia en X y activación en Y.
- Cada registro cae en una casilla según su valencia/activación e intensidad (1-5).
- El color indica cuántos registros hay en la casilla.
- En cada casilla aparece el nombre más frecuente y `*` si hay más nombres.

## Interacción
- Al tocar o hacer clic en una casilla se muestra el detalle: lista completa de nombres con frecuencia y sensaciones corporales asociadas (`body_sensations`).
- Toggle **"Ver parcelas"**: agrupa casillas anexas (lado o esquina) cuyos nombres top son similares (distancia Levenshtein <= 3) y las fusiona en una sola forma con el nombre mayoritario.
- Selector **"Vista"**: "Resumen del periodo" o un día concreto dentro del rango seleccionado en la barra de tiempo.
- El panel 2 respeta el mismo selector de usuario y la misma barra de tiempo (rango + invertir selección) que el panel 1.

## Datos y permisos
- Consulta `emotion_records` y `body_sensations` con el cliente Supabase autenticado (RLS). No usa `service_role`.
- Requiere que el SQL de admin (`supabase/phase2a_admin_access.sql`) esté aplicado para que el admin pueda leer datos de todos los usuarios.
# Fase 2C: panel 3 + exportar PDF + grupo de usuarios
## SQL (obligatorio para disonancias confirmadas)
Ejecuta manualmente en Supabase SQL Editor el archivo:
- `supabase/phase2c_ruler_dissonances.sql`

Es idempotente. Requiere que ya exista `public.is_admin()` (de `phase2a_admin_access.sql`).

## Panel 3
- Detecta disonancias automáticamente comparando `feeling_word` con `src/lib/rulerDictionary.js` (normalización morfológica).
- Casos: palabra no existe en diccionario, o existe pero en cuadrante distinto al marcado por el usuario.
- El admin revisa y confirma manualmente; la confirmación se guarda en `ruler_dissonances`.
- Muestra también divisiones (mismo nombre en varias casillas) y solapamientos (varios nombres en una misma casilla).
- Todo respeta el usuario/grupo y el rango de la barra de tiempo.

## Análisis por grupo
- Selector: Todos / Un usuario / Seleccionar grupo (checkboxes + Aplicar grupo).
- El grupo se agrega como un único conjunto de registros en paneles 1, 2 y 3.

## Exportar PDF
- Botón "Exportar PDF" en el panel de control.
- Incluye: usuario/grupo, rango, histograma (Panel 1), cuadrantes sin parcelas y con parcelas, detalle por casilla/parcela (nombres, sensaciones, descripciones), disonancias confirmadas, divisiones y solapamientos.
- Usa el resumen del periodo seleccionado por la barra de tiempo.

## Nota
- Las consultas usan el cliente Supabase autenticado (RLS). No se usa `service_role`.
# Fase 2C (ampliación): diccionario compartido y PDF legible
## SQL nuevo (ejecutar manualmente)
Ejecuta en Supabase SQL Editor:
- `supabase/phase2c_ruler_dictionary_additions.sql`

Idempotente. Requiere `public.is_admin()` de `phase2a_admin_access.sql`.

## Añadir palabra al diccionario desde disonancias
- En Panel 3, las disonancias `missing_in_dictionary` muestran **Añadir al diccionario**.
- Se elige uno de los 4 cuadrantes y se guarda en `ruler_dictionary_additions` (RLS solo admin).
- Al cargar el panel, esas palabras se combinan con el diccionario base de `src/lib/rulerDictionary.js`.
- La palabra deja de aparecer como pendiente (si se añade al cuadrante marcado por el usuario).

## PDF
- Panel 1 se dibuja como histograma vectorial a tamaño completo (día, semana y franjas horarias).
- Cada diagrama de cuadrantes (sin/con parcelas) ocupa una página propia.
- Detalle por casilla/parcela con fuente mayor y más espacio.

# Fase final: automatización de búsquedas (alertas)
## SQL
No requiere SQL nuevo. Usa los datos ya cargados en el panel (registros, disonancias, diccionario compartido).

## Qué hace
- Debajo de cada panel aparece el botón **Alertas (n)**; las tarjetas están ocultas por defecto.
- Cada tarjeta muestra un hallazgo informativo. No es clicable y no navega a otra pantalla.
- Si un hallazgo no se puede calcular con los datos disponibles, se omite de la lista y no cuenta en `Alertas (n)`.
- Si no queda ningún hallazgo calculable, aparece **Sin datos suficientes para generar alertas.**
- El botón **Recalcular** está debajo de la barra de tiempo. Fuerza el recálculo sin recargar Supabase ni cambiar el estado abierto/cerrado de las listas.

## Cálculo
- Panel 1: inactividad, hiperactividad, hora moda, segunda hora, franjas sin registros, racha, día con más/menos registros, tendencia semanal, concentración horaria y fin de semana.
- Panel 2: cuadrante dominante/vacío, casillas, diversidad, concentración y parcelas.
- Panel 3: disonancias pendientes/confirmadas, tipo más frecuente, divisiones, solapamientos y palabras.
- Todo respeta el usuario/grupo, el rango y “Invertir selección” de la barra de tiempo.

# Mejora 3.5: exportación CSV/JSON
## SQL
No requiere SQL nuevo.

## Qué hace
- En el panel de control (`/panel`) aparecen botones **Exportar CSV** y **Exportar JSON** junto a **Exportar PDF**.
- Respetan la selección actual (usuario/grupo) y el rango de la barra de tiempo (incluye “Invertir selección”).
- **Exportar JSON** descarga 1 archivo estructurado con: `selection`, `range`, `records`, `body_sensations`, `alerts`, `dissonances`, `divisions`, `overlaps`.
- **Exportar CSV** descarga 1 archivo ZIP con 6 CSV (registros, sensaciones corporales, alertas, disonancias confirmadas, divisiones, solapamientos) para facilitar análisis en Excel/R/Python.
- Las alertas se exportan todas (incluidas las insuficientes) con `insufficient_data` booleano.
- Las disonancias exportadas son las confirmadas dentro del rango seleccionado (`confirmedInRange`).

# Mejora 3.3: línea de tiempo de evolución (valencia/activación media)
## SQL
No requiere SQL nuevo.

## Qué hace
- Panel 1 incluye un gráfico de líneas **Evolución semanal de valencia y activación**, debajo de “Registros por semana”.
- Valencia con signo: `agradable` = `+intensidad`, `desagradable` = `−intensidad`.
- Activación con signo: `activa` = `+intensidad`, `desactiva` = `−intensidad`.
- Agrupación semanal por `weekStart` (lunes local según `profiles.timezone`), respetando usuario/grupo, rango y “Invertir selección”.
- Eje Y de −5 a +5, dos líneas (azul = valencia, naranja = activación), tooltip con ambos valores y leyenda.
- El mismo gráfico se incluye en el PDF, dibujado con vectores de jsPDF junto al resto del Panel 1.


# Mejora 3.4: comparacion entre grupos
## SQL
No requiere SQL nuevo.

## Que hace
- En /panel, el selector incluye modo **Comparar** con dos lados (A y B).
- Cada lado puede ser Todos, un usuario o un grupo; el rango de tiempo y "Invertir seleccion" se aplican a ambos.
- Se muestran metricas clave A/B y los Paneles 1/2/3 duplicados por lado (con alertas por lado).
- Exportar PDF/CSV/JSON funciona en modo comparacion:
  - PDF: informe con resumen A/B y secciones por lado.
  - JSON: un unico archivo con estructura { mode: "comparison", range, a: {...}, b: {...} }.
  - CSV: un unico ZIP con los mismos CSV e incluye columnas comparison_side y comparison_label.


# Mejora 2.5: modo offline real
## SQL
No requiere SQL nuevo.

## Qué hace
- Si no hay conexión (o falla la red al guardar), el registro se guarda en IndexedDB (librería `idb`) con todos sus campos y sensaciones corporales.
- La interfaz muestra un banner de modo offline y un contador de registros pendientes.
- Al volver la conexión (o al abrir/recuperar la app con sesión activa), los pendientes se sincronizan automáticamente a Supabase; también hay botón `Sincronizar ahora`.
- Cada pendiente guarda `userId`: solo se muestran/sincronizan los de la cuenta actual; al cerrar sesión no se borran.


## Corrección arranque offline (2.5)
- La sesión se lee de `localStorage` (`sb-<project-ref>-auth-token`) al arrancar: si hay sesión cacheada se muestra la app sin esperar a Supabase.
- El perfil también se cachea en `localStorage`; offline se usa esa copia y no se muestra el aviso de SQL/RLS.
- La verificación de sesión/perfil se hace en segundo plano cuando vuelve la conexión.
- Los errores de red en el panel muestran estado "Sin conexión" en vez de un error de consulta.
- El Service Worker sirve `index.html` desde la precaché para rutas SPA al recargar offline.


# Mejora 1.1: RGPD completo

## SQL
Ejecutar en Supabase SQL Editor, en este orden:
1. `supabase/phase1_1_gdpr.sql` (después de los scripts de fases anteriores).

Añade campos de consentimiento en `profiles`, la tabla `guardian_consent_requests`, el helper `has_valid_consent()`, protección de campos RGPD, endurecimiento del insert de `emotion_records` y recrea las FK de `confirmed_by` con `ON DELETE SET NULL`.

## Edge Functions
Desplegar:
- `supabase/functions/consent`
- `supabase/functions/delete-account`

Secrets comunes: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`.
La función `consent` **no usa** `RESEND_API_KEY`, `GDPR_FROM_EMAIL` ni `SITE_URL`: si los tenías configurados, puedes borrarlos. El enlace se construye con el origen de la petición y se devuelve en la respuesta (`confirmationUrl`).

## Flujo
- Login -> consentimiento -> tutorial -> registro.
- Menores de 14 años: se genera un enlace de una sola vez (válido 7 días) que el centro educativo entrega al tutor en mano o recoge el consentimiento en papel. **No se envía ningún correo**. La pantalla del menor muestra y permite copiar el enlace; también se conserva en la sesión del navegador. Hasta que el tutor lo confirme no se puede registrar.
- Ajustes permite exportar `mis_datos_YYYY-MM-DD.json` y borrar la cuenta con reautenticación por contraseña.
- `/privacidad` y `/familias` son públicas y están enlazadas desde login y ajustes.

## Textos legales
Los textos definitivos se pegan en `src/content/legalTexts.js`. Hay marcadores `PENDIENTE: pegar aquí ...` para política de privacidad, consentimiento informado, declaración responsable e información para familias.
