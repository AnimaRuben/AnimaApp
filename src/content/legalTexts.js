// Textos legales definitivos de ÁnimaApp.
// Estructura: no hace falta tocar los componentes.

export const CONSENT_TEXT_VERSION = '1.0'

export const consentTexts = {
  title: 'Consentimiento informado',
  version: CONSENT_TEXT_VERSION,
  purposeCheckbox:
    'Acepto que mis datos emocionales sean recogidos y tratados con la finalidad de analizar mi estado emocional y planificar intervenciones personalizadas.',
  pushCheckbox: 'Acepto recibir notificaciones push para recordatorios de registro',
  minorNotice:
    'Para menores de 14 años, el consentimiento debe ser prestado por el padre/madre/tutor legal. Introduce el email del tutor legal para generar el enlace de autorización; el centro educativo se lo entregará en mano o recogerá el consentimiento en papel. No se envían correos.',
  sections: [
    {
      id: 'finalidad',
      title: 'Consentimiento informado',
      paragraphs: [
        'Antes de comenzar a usar ÁnimaApp, lee y acepta lo siguiente:',
        'Qué datos recogemos: tu correo electrónico y tus registros emocionales (valencia, activación, intensidad, palabra descriptiva, sensaciones corporales y descripción opcional).',
        'Para qué: para analizar tu estado emocional y planificar intervenciones personalizadas.',
        'Quién los trata: Rubén Tejada Grasa, con correo de contacto ruben.tejada.grasa@gmail.com.',
        'Dónde se almacenan: en Supabase, con servidores en la Unión Europea.',
        'Tus derechos: acceso, rectificación, supresión, portabilidad, limitación y oposición. Puedes ejercerlos escribiendo a ruben.tejada.grasa@gmail.com.',
        'Retirada del consentimiento: puedes retirar tu consentimiento en cualquier momento.',
      ],
    },
    {
      id: 'datos',
      title: 'Datos que se recogen',
      paragraphs: [
        'Datos identificativos: correo electrónico.',
        'Datos emocionales: valencia (agradable/desagradable) e intensidad, activación (activa/desactiva) e intensidad, palabra descriptiva, descripción opcional (máx. 140 caracteres).',
        'Datos corporales: parte del cuerpo, sensación e intensidad.',
        'Datos de uso: fecha y hora de los registros, suscripción a notificaciones push.',
      ],
    },
    {
      id: 'derechos',
      title: 'Derechos y retirada del consentimiento',
      paragraphs: [
        'Puedes ejercer los siguientes derechos:',
        'Acceso: saber qué datos tenemos sobre ti.',
        'Rectificación: corregir datos inexactos.',
        'Supresión: solicitar el borrado de tus datos.',
        'Portabilidad: recibir tus datos en un formato estructurado.',
        'Limitación: solicitar que limitemos el tratamiento.',
        'Oposición: oponerte al tratamiento.',
        'Para ejercerlos, escríbenos a ruben.tejada.grasa@gmail.com. También puedes reclamar ante la Agencia Española de Protección de Datos (www.aepd.es).',
      ],
    },
  ],
  declaration: [
    'Declaro tener 14 años o más y acepto que mis datos emocionales sean recogidos y tratados por Rubén Tejada Grasa con la finalidad de analizar mi estado emocional y planificar intervenciones personalizadas.',
  ],
}

export const privacyPolicyTexts = {
  title: 'Política de privacidad',
  sections: [
    {
      id: 'responsable',
      title: 'Responsable del tratamiento',
      paragraphs: [
        'Rubén Tejada Grasa',
        '18061608F',
        'C/Beratúa 35 1º izquierda, 26005 Logroño (La Rioja)',
        'Correo electrónico: ruben.tejada.grasa@gmail.com',
      ],
    },
    {
      id: 'finalidad',
      title: 'Finalidad del tratamiento',
      paragraphs: [
        'Los datos personales que nos facilitas a través de esta aplicación se utilizan para:',
        '- Registrar tu estado emocional (valencia, activación, intensidad, palabra descriptiva, sensaciones corporales y descripción opcional) en los momentos en que decidas hacerlo.',
        '- Analizar tus registros emocionales para planificar intervenciones personalizadas.',
        '- Enviarte recordatorios (notificaciones push) para que realices registros, si así lo autorizas.',
      ],
    },
    {
      id: 'no-ia',
      title: 'No uso de inteligencia artificial para inferir emociones ni perfilado del alumnado',
      paragraphs: [
        'Esta aplicación no utiliza sistemas de inteligencia artificial para inferir, deducir o reconocer emociones del alumnado. Tampoco utiliza técnicas de perfilado ni de evaluación automática de la personalidad, el comportamiento o el rendimiento del alumnado.',
        'Los datos emocionales que se recogen son aportados directamente por la persona usuaria (o, en su caso, por su padre, madre o tutor legal) a través del formulario de registro. La aplicación no analiza automáticamente el contenido de los registros para extraer conclusiones sobre el estado emocional del alumnado. El análisis de los datos lo realiza manualmente el responsable del tratamiento (la persona responsable del programa), con la única finalidad de planificar intervenciones personalizadas.',
        'La aplicación no utiliza modelos de lenguaje, sistemas de recomendación automática, ni algoritmos de aprendizaje automático para clasificar, predecir o evaluar el estado emocional del alumnado. Los gráficos, histogramas y alertas que muestra el panel de administración son cálculos estadísticos descriptivos (conteos, medias, frecuencias) sobre los datos aportados por el propio usuario, no inferencias ni predicciones.',
        'En particular, la aplicación no cumple ninguno de los supuestos prohibidos por el artículo 5.1.f del Reglamento de Inteligencia Artificial de la Unión Europea (Reglamento (UE) 2024/1689), que prohíbe los sistemas de IA para inferir emociones en centros de trabajo y centros educativos, así como los sistemas de categorización biométrica para deducir datos sensibles.',
        'El responsable del tratamiento no utiliza los datos para entrenar modelos de inteligencia artificial ni los cede a terceros con esa finalidad. Los datos se almacenan en Supabase con medidas de seguridad (RLS, cifrado en tránsito, MFA para administradores) y solo son accesibles al responsable del tratamiento.',
      ],
    },
    {
      id: 'base-juridica',
      title: 'Base jurídica',
      paragraphs: [
        'El tratamiento de tus datos emocionales se basa en tu consentimiento explícito (Art. 6.1.a y Art. 9.2.a del RGPD). Los datos emocionales son datos de salud (categoría especial), y por eso necesitamos tu consentimiento explícito para tratarlos.',
        'Puedes retirar tu consentimiento en cualquier momento, sin que ello afecte a la licitud del tratamiento basado en el consentimiento previo.',
      ],
    },
    {
      id: 'categorias',
      title: 'Categorías de datos',
      paragraphs: [
        'Datos identificativos: correo electrónico.',
        'Datos emocionales: valencia (agradable/desagradable) e intensidad, activación (activa/desactiva) e intensidad, palabra descriptiva, descripción opcional (máx. 140 caracteres).',
        'Datos corporales: parte del cuerpo, sensación e intensidad.',
        'Datos de uso: fecha y hora de los registros, suscripción a notificaciones push.',
      ],
    },
    {
      id: 'conservacion',
      title: 'Conservación de los datos',
      paragraphs: [
        'Tus datos se conservan mientras mantengas tu cuenta activa. Si solicitas el borrado de tu cuenta, eliminaremos tus datos personales y emocionales en un plazo máximo de 10 días, salvo obligación legal de conservarlos.',
      ],
    },
    {
      id: 'destinatarios',
      title: 'Destinatarios',
      paragraphs: [
        'Los datos se almacenan en Supabase (proveedor de base de datos en la nube), con servidores ubicados en la Unión Europea (región de Frankfurt/Irlanda). Supabase actúa como encargado del tratamiento y cuenta con medidas de seguridad certificadas (SOC 2 Type 2, ISO 27001).',
        'No cedemos tus datos a terceros, salvo obligación legal.',
      ],
    },
    {
      id: 'derechos',
      title: 'Derechos',
      paragraphs: [
        'Puedes ejercer los siguientes derechos:',
        'Acceso: saber qué datos tenemos sobre ti.',
        'Rectificación: corregir datos inexactos.',
        'Supresión: solicitar el borrado de tus datos.',
        'Portabilidad: recibir tus datos en un formato estructurado.',
        'Limitación: solicitar que limitemos el tratamiento.',
        'Oposición: oponerte al tratamiento.',
        'Para ejercerlos, escríbenos a ruben.tejada.grasa@gmail.com. También puedes reclamar ante la Agencia Española de Protección de Datos (www.aepd.es).',
      ],
    },
    {
      id: 'seguridad',
      title: 'Medidas de seguridad',
      paragraphs: [
        'Aplicamos medidas técnicas y organizativas para proteger tus datos: cifrado en tránsito (HTTPS), control de acceso basado en roles (RLS), autenticación de dos factores para administradores, y backups periódicos.',
      ],
    },
    {
      id: 'menores',
      title: 'Menores de edad',
      paragraphs: [
        'Esta aplicación puede ser utilizada por menores de edad en el contexto de programas educativos o académicos. De conformidad con el artículo 7 de la LOPDGDD, el tratamiento de datos personales de un menor de edad únicamente podrá fundarse en su consentimiento cuando sea mayor de 14 años.',
        'El tratamiento de datos de salud de menores requiere consentimiento explícito (Art. 9.2.a RGPD) y, cuando el menor tenga menos de 14 años, dicho consentimiento deberá ser otorgado por sus padres o tutores legales. Para los menores de 14 años, el consentimiento deberá ser prestado por el titular de la patria potestad o tutela. El responsable del tratamiento articulará los procedimientos para verificar de modo efectivo la edad del menor y la autenticidad del consentimiento prestado por sus representantes legales.',
        'Los datos se conservarán durante el tiempo que dure el programa educativo o académico en el que participe el menor, y se eliminarán una vez finalizado, salvo obligación legal de conservarlos.',
      ],
    },
    {
      id: 'cambios',
      title: 'Cambios en esta política',
      paragraphs: [
        'Podemos actualizar esta política. Te notificaremos los cambios significativos.',
        'Última actualización: 20/12/2026',
      ],
    },
  ],
}

export const familiesTexts = {
  title: 'Información para familias',
  sections: [
    {
      id: 'que-es',
      title: 'Información sobre protección de datos para familias',
      paragraphs: [
        'Aplicación: ÁnimaApp',
        'Responsable: Rubén Tejada Grasa',
        'Contacto: ruben.tejada.grasa@gmail.com',
        'Centro educativo: ___________________________',
      ],
    },
    {
      id: 'datos',
      title: '¿Qué datos se recogen?',
      paragraphs: [
        'A través de la aplicación, el alumnado registra:',
        '- Su correo electrónico (para acceder a la aplicación).',
        '- Su estado emocional: si se siente agradable o desagradable y con qué intensidad (1-5); si se siente activo o desactivo y con qué intensidad (1-5); una palabra que describa cómo se siente; y una descripción opcional (máximo 140 caracteres).',
        '- Sensaciones corporales: en qué parte del cuerpo nota algo, qué sensación es y con qué intensidad (1-5).',
        '- Fecha y hora de cada registro.',
        'No se recogen datos de salud física, ni datos biométricos, ni imágenes ni grabaciones de voz.',
      ],
    },
    {
      id: 'finalidad',
      title: '¿Para qué se usan?',
      paragraphs: [
        'Para analizar el estado emocional del alumnado y planificar intervenciones personalizadas en el marco del programa educativo. El análisis lo realiza manualmente el responsable del programa. La aplicación no toma decisiones automáticas sobre el alumnado.',
      ],
    },
    {
      id: 'responsable',
      title: '¿Quién los trata?',
      paragraphs: [
        'El responsable del tratamiento es Rubén Tejada Grasa, con correo de contacto ruben.tejada.grasa@gmail.com. El centro educativo _________________ participa como colaborador en el programa.',
      ],
    },
    {
      id: 'almacenamiento',
      title: '¿Dónde se almacenan?',
      paragraphs: [
        'Los datos se almacenan en Supabase, un proveedor de base de datos en la nube con servidores en la Unión Europea. Supabase cumple con el RGPD y cuenta con medidas de seguridad certificadas (SOC 2 Type 2, ISO 27001).',
      ],
    },
    {
      id: 'no-ia',
      title: '¿Se usa inteligencia artificial?',
      paragraphs: [
        'No. La aplicación no utiliza sistemas de inteligencia artificial para inferir, deducir o reconocer emociones del alumnado. Tampoco utiliza técnicas de perfilado ni de evaluación automática de la personalidad, el comportamiento o el rendimiento. Los datos emocionales son aportados directamente por el propio usuario a través del formulario, y el análisis lo realiza manualmente el responsable del programa.',
        'La aplicación no cumple ninguno de los supuestos prohibidos por el Reglamento de Inteligencia Artificial de la Unión Europea (Reglamento (UE) 2024/1689), que prohíbe los sistemas de IA para inferir emociones en centros educativos.',
      ],
    },
    {
      id: 'conservacion',
      title: '¿Cuánto tiempo se conservan?',
      paragraphs: [
        'Los datos se conservan durante el tiempo que dure el programa educativo o académico en el que participe el alumnado, y se eliminan una vez finalizado, salvo obligación legal de conservarlos.',
      ],
    },
    {
      id: 'acceso',
      title: '¿Quién puede acceder a los datos?',
      paragraphs: [
        'Solo el responsable del programa (Rubén Tejada Grasa) puede acceder a los datos de todos los usuarios. Cada usuario solo puede ver sus propios registros. El acceso está protegido con autenticación de dos factores (MFA) y control de acceso basado en roles (RLS).',
      ],
    },
    {
      id: 'derechos',
      title: '¿Cuáles son los derechos de las familias y del alumnado?',
      paragraphs: [
        'Pueden ejercer los siguientes derechos:',
        '- Acceso: saber qué datos tenemos sobre el alumnado.',
        '- Rectificación: corregir datos inexactos.',
        '- Supresión: solicitar el borrado de los datos.',
        '- Portabilidad: recibir los datos en un formato estructurado.',
        '- Limitación: solicitar que limitemos el tratamiento.',
        '- Oposición: oponerse al tratamiento.',
        'Para ejercerlos, escriban a ruben.tejada.grasa@gmail.com. También pueden reclamar ante la Agencia Española de Protección de Datos (www.aepd.es).',
      ],
    },
    {
      id: 'menores',
      title: '¿Qué pasa si el alumnado es menor de 14 años?',
      paragraphs: [
        'En España, los menores de 14 años no pueden dar su consentimiento por sí mismos. En ese caso, el consentimiento debe ser prestado por el padre, madre o tutor legal, conforme al artículo 7 de la Ley Orgánica 3/2018 (LOPDGDD). La aplicación articula los procedimientos para verificar la edad del menor y la autenticidad del consentimiento prestado por sus representantes legales.',
      ],
    },
    {
      id: 'retirada',
      title: '¿Qué pasa si quieren retirar el consentimiento?',
      paragraphs: [
        'Pueden retirar el consentimiento en cualquier momento, escribiendo a ruben.tejada.grasa@gmail.com. La retirada del consentimiento no afecta a la licitud del tratamiento realizado antes de la retirada.',
      ],
    },
    {
      id: 'reclamar',
      title: '¿Dónde pueden reclamar?',
      paragraphs: [
        'Ante la Agencia Española de Protección de Datos (www.aepd.es), o ante el Delegado de Protección de Datos del centro educativo, si lo hubiera.',
        'Última actualización: 21/12/2026',
      ],
    },
  ],
}