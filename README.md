# Registro emocional (PWA)

Aplicación web progresiva (PWA) para registrar estados emocionales. Guarda los datos en Supabase (PostgreSQL + Auth) con seguridad por filas (RLS).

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
