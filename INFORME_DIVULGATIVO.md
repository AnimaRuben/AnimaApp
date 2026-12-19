# INFORME DIVULGATIVO — ÁnimaApp

## ¿Qué es ÁnimaApp?

ÁnimaApp es una aplicación para el móvil (y también para el ordenador) que sirve para registrar cómo te sientes en distintos momentos del día. La usan personas que participan en un programa de inteligencia emocional. Cada persona anota, de forma sencilla, si se siente agradable o desagradable, si se siente activa o desactiva, qué sensación nota en el cuerpo y una palabra que describa su estado.

Tú, como responsable del programa, puedes entrar en un panel de control y ver los datos de todas las personas participantes, analizarlos y generar informes. La aplicación está pensada para que tú puedas planificar intervenciones personalizadas a partir de lo que observas.

## ¿Cómo se usa?

Para las personas participantes:
1. Se registran con su correo y una contraseña.
2. La primera vez ven un tutorial (un vídeo y un juego) y otro tutorial para instalar la app en el móvil.
3. Cada vez que entran, rellenan 5 preguntas, una por pantalla.
4. Pueden activar notificaciones para que la app les recuerde registrar 4 veces al día.
5. Si no tienen conexión, pueden seguir registrando: los datos se guardan en el móvil y se envían solos cuando vuelve la conexión.
6. Pueden exportar sus datos y borrar su cuenta cuando quieran.

Para ti (administrador):
1. Entras con tu cuenta (protegida con un segundo factor de seguridad).
2. Ves un panel con tres apartados: una línea de tiempo con los registros, un diagrama de cuadrantes emocionales y un apartado de disonancias, divisiones y solapamientos.
3. Puedes filtrar por persona, por grupo o comparar dos grupos.
4. Puedes exportar todo a PDF, CSV o JSON.
5. La app te muestra "alertas" automáticas (por ejemplo, "hay 3 días sin registros" o "el 60% de los registros están en el cuadrante agradable+activa").

## ¿Cómo está construida?

- Frontend: una aplicación web hecha con React, que se instala en el móvil como si fuera una app (PWA).
- Backend: Supabase, un servicio en la nube que guarda los datos en una base de datos PostgreSQL y gestiona el inicio de sesión.
- Despliegue: Vercel, que publica la aplicación en internet con HTTPS gratuito.
- Notificaciones: un servicio de push web que envía recordatorios al móvil.
- Modo offline: los datos se guardan en el propio móvil (IndexedDB) y se sincronizan cuando hay conexión.

## ¿Es segura?

Sí, dentro de lo razonable para un proyecto de este tamaño:
- Cada usuario solo puede ver sus propios datos. Tú, como administrador, puedes ver todos.
- La base de datos tiene reglas de seguridad (RLS) que impiden que un usuario acceda a datos de otro.
- Tu cuenta de administrador tiene autenticación de dos factores (además de la contraseña, un código que cambia cada 30 segundos).
- Las claves sensibles nunca están en el frontend.
- Los campos legales (consentimiento, fecha de nacimiento, etc.) están protegidos para que solo se puedan modificar por los canales correctos.

## ¿Cumple con el RGPD?

Sí, se ha diseñado pensando en el RGPD:
- Consentimiento explícito antes de registrar datos emocionales (que son datos de salud).
- Detección de menores de 14 años: en ese caso, el consentimiento lo da el padre, madre o tutor legal.
- Política de privacidad y hoja de información para familias accesibles desde la app.
- Derecho de acceso, rectificación, supresión, portabilidad, limitación y oposición: puedes exportar tus datos y borrar tu cuenta.
- No se usa inteligencia artificial para inferir emociones ni para perfilar alumnos. La política lo deja claro, alineado con el Reglamento de IA de la UE.
- Los datos se almacenan en servidores de la Unión Europea (Supabase, región de Frankfurt/Irlanda).

## ¿Qué se puede hacer con ella?

- Registrar emociones de forma estructurada y sencilla.
- Ver la evolución temporal de cada persona o grupo.
- Detectar patrones: cuadrantes dominantes, casillas más frecuentes, disonancias entre lo que dice el usuario y lo que dice el diccionario RULER, divisiones (mismo nombre en varios sitios), solapamientos (varios nombres en el mismo sitio).
- Exportar informes en PDF, CSV o JSON.
- Comparar grupos.
- Recibir alertas automáticas.

## ¿Qué limitaciones tiene?

- No tiene tests automáticos.
- El modo offline solo funciona en la pantalla de registro, no en el panel de administrador.
- La confirmación del tutor se hace entregando el enlace en mano (no se envían correos).
- Algunas alertas pueden ocultarse si no hay datos suficientes.
- No hay umbrales configurables para las alertas.

## En resumen

ÁnimaApp es una herramienta sencilla para el usuario y potente para el administrador, construida con tecnología moderna (React, Supabase, Vercel, PWA), segura (RLS, MFA, claves protegidas), cumplidora con el RGPD (consentimiento, menores, derechos, no IA) y gratuita en su infraestructura (planes gratuitos de Supabase y Vercel). Está pensada para usarse en contextos educativos y de intervención psicológica, con especial atención a los menores de edad.
