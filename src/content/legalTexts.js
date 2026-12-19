// Aquí se pegarán los textos legales definitivos cuando el usuario los facilite.
// La estructura ya está lista: no hace falta tocar los componentes.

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
      title: 'Finalidad del tratamiento',
      paragraphs: ['PENDIENTE: pegar aquí el texto de finalidad del consentimiento informado.'],
    },
    {
      id: 'datos',
      title: 'Datos que se recogen',
      paragraphs: ['PENDIENTE: pegar aquí el texto sobre los datos recogidos.'],
    },
    {
      id: 'derechos',
      title: 'Derechos y retirada del consentimiento',
      paragraphs: ['PENDIENTE: pegar aquí el texto sobre derechos y retirada.'],
    },
  ],
  declaration: [
    'PENDIENTE: pegar aquí la declaración responsable.',
  ],
}

export const privacyPolicyTexts = {
  title: 'Política de privacidad',
  sections: [
    {
      id: 'responsable',
      title: 'Responsable del tratamiento',
      paragraphs: ['PENDIENTE: pegar aquí el texto del responsable del tratamiento.'],
    },
    {
      id: 'finalidad',
      title: 'Finalidad y base jurídica',
      paragraphs: ['PENDIENTE: pegar aquí el texto de finalidad y base jurídica.'],
    },
    {
      id: 'datos',
      title: 'Datos tratados y conservación',
      paragraphs: ['PENDIENTE: pegar aquí el texto de datos y plazos de conservación.'],
    },
    {
      id: 'no-ia',
      title: 'No uso de inteligencia artificial para inferir emociones ni perfilado del alumnado',
      paragraphs: [
        'PENDIENTE: pegar aquí el texto proporcionado sobre no uso de inteligencia artificial para inferir emociones ni perfilado del alumnado.',
      ],
    },
    {
      id: 'menores',
      title: 'Menores de 14 años',
      paragraphs: ['PENDIENTE: pegar aquí el texto sobre menores y consentimiento del tutor.'],
    },
    {
      id: 'destinatarios',
      title: 'Destinatarios y encargados',
      paragraphs: ['PENDIENTE: pegar aquí el texto de destinatarios/encargados (Supabase, hosting). No se usa ningún proveedor de correo: el enlace del tutor se entrega manualmente.'],
    },
    {
      id: 'derechos',
      title: 'Derechos de las personas interesadas',
      paragraphs: ['PENDIENTE: pegar aquí el texto de derechos (acceso, rectificación, supresión, portabilidad, oposición).'],
    },
    {
      id: 'contacto',
      title: 'Contacto',
      paragraphs: ['PENDIENTE: pegar aquí el correo de contacto del responsable.'],
    },
  ],
}

export const familiesTexts = {
  title: 'Información para familias',
  sections: [
    {
      id: 'que-es',
      title: 'Qué es la aplicación',
      paragraphs: ['PENDIENTE: pegar aquí el texto de presentación para familias.'],
    },
    {
      id: 'datos',
      title: 'Qué datos se recogen',
      paragraphs: ['PENDIENTE: pegar aquí el texto de datos recogidos.'],
    },
    {
      id: 'no-ia',
      title: 'No uso de inteligencia artificial para inferir emociones ni perfilado del alumnado',
      paragraphs: ['PENDIENTE: pegar aquí el texto para familias sobre no uso de IA.'],
    },
    {
      id: 'consentimiento',
      title: 'Consentimiento y autorización de tutores',
      paragraphs: ['PENDIENTE: pegar aquí el texto sobre cómo se solicita la autorización.'],
    },
    {
      id: 'contacto',
      title: 'Contacto con el centro',
      paragraphs: ['PENDIENTE: pegar aquí el correo/teléfono de contacto para familias.'],
    },
  ],
}
