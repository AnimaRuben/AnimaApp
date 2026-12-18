// Diccionario RULER por cuadrante.
// Clave: `${valence}|${activation}` (coincide con emotion_records).
// Puedes editar este archivo manualmente para ajustar palabras/variantes.

export const RULER_QUADRANTS = {
  'desagradable|activa': {
    label: 'Q1 · Activo / Desagradable',
    valence: 'desagradable',
    activation: 'activa',
    words: [
      'enfurecido', 'aterrado', 'estresado', 'inquieto', 'impactado',
      'desesperado', 'furioso', 'frustrado', 'tenso', 'atónito',
      'exasperado', 'asustado', 'enfadado', 'nervioso', 'agitado',
      'ansioso', 'aprensivo', 'preocupado', 'irritado', 'enojado',
      'indignado', 'afligido', 'afectado', 'intranquilo', 'molesto',
    ],
  },
  'agradable|activa': {
    label: 'Q2 · Activo / Agradable',
    valence: 'agradable',
    activation: 'activa',
    words: [
      'sorprendido', 'encantado', 'festivo', 'eufórico', 'extasiado',
      'hiperactivo', 'jovial', 'motivado', 'inspirado', 'exultante',
      'enérgico', 'animado', 'emocionado', 'optimista', 'entusiasta',
      'complacido', 'centrado', 'feliz', 'orgulloso', 'ilusionado',
      'agradable', 'alegre', 'esperanzado', 'juguetón', 'dichoso',
    ],
  },
  'desagradable|desactiva': {
    label: 'Q3 · Desactivo / Desagradable',
    valence: 'desagradable',
    activation: 'desactiva',
    words: [
      'rechazado', 'taciturno', 'decepcionado', 'decaído', 'apático',
      'pesimista', 'malhumorado', 'desanimado', 'triste', 'aburrido',
      'enajenado', 'infeliz', 'solitario', 'descorazonado', 'cansado',
      'desalentado', 'deprimido', 'huraño', 'exhausto', 'fatigado',
      'devastado', 'desesperanzado', 'desolado', 'consumido', 'agotado',
    ],
  },
  'agradable|desactiva': {
    label: 'Q4 · Desactivo / Agradable',
    valence: 'agradable',
    activation: 'desactiva',
    words: [
      'gustoso', 'despreocupado', 'contento', 'amoroso', 'realizado',
      'calmado', 'seguro', 'satisfecho', 'agradecido', 'conmovido',
      'relajado', 'distendido', 'descansado', 'afortunado', 'equilibrado',
      'apacible', 'reflexivo', 'pacificado', 'cómodo', 'desenfadado',
      'soñoliento', 'complaciente', 'tranquilo', 'afable', 'sereno',
    ],
  },
}

// Variantes explícitas (forma normalizada -> forma canónica del diccionario).
// Útil para excepciones que la regla morfológica no cubre bien.
export const EXPLICIT_VARIANTS = {
  // ejemplo: 'ansiosa': 'ansioso',
}

export function quadrantKey(valence, activation) {
  return `${valence}|${activation}`
}

export function quadrantLabelFromValues(valence, activation) {
  return RULER_QUADRANTS[quadrantKey(valence, activation)]?.label || `${valence} / ${activation}`
}

export function normalizeBase(word) {
  return String(word || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-zñü\s-]/gu, '')
    .replace(/\s+/g, ' ')
}

const SUFFIXES = [
  'ciones', 'cion',
  'mente',
  'idades', 'idad',
  'ados', 'adas', 'ido', 'ida', 'idos', 'idas',
  'oso', 'osa', 'osos', 'osas',
  'ado', 'ada',
  'ble', 'bles',
]

function stripOneTrailingVowel(value) {
  if (value.length <= 3) return value
  if (/[aeiou]$/.test(value)) return value.slice(0, -1)
  return value
}

function stripCommonSuffix(value) {
  if (value.length <= 4) return value
  for (const suffix of SUFFIXES) {
    if (value.endsWith(suffix) && value.length - suffix.length >= 3) {
      return value.slice(0, -suffix.length)
    }
  }
  return value
}

// Opción C: quitar sufijos comunes y, si no aplica, quitar última vocal (género).
// Ejemplos: irritado -> irrit, irritada -> irrit, irritacion -> irrit.
export function stemWord(word) {
  let base = normalizeBase(word).replace(/\s+/g, ' ').trim()
  if (!base) return ''
  // aplicar variantes explícitas sobre forma normalizada
  if (EXPLICIT_VARIANTS[base]) base = normalizeBase(EXPLICIT_VARIANTS[base])

  const withSuffix = stripCommonSuffix(base)
  if (withSuffix !== base) {
    // "irritacion" -> "irrita" -> "irrit"; "irritado" -> "irrit"
    const stem = stripOneTrailingVowel(withSuffix)
    return stem.length >= 2 ? stem : withSuffix
  }

  // Sin sufijo: quitar una vocal final para género (ansioso/ansiosa -> ansios)
  const stem = stripOneTrailingVowel(base)
  return stem.length >= 2 ? stem : base
}

function buildRulerIndex() {
  const exact = new Map() // normalized -> { quadrant, canonical }
  const stems = new Map() // stem -> Map(quadrant -> canonical)

  for (const [quadrant, info] of Object.entries(RULER_QUADRANTS)) {
    for (const word of info.words) {
      const canonical = String(word).trim()
      const norm = normalizeBase(canonical)
      if (norm) exact.set(norm, { quadrant, canonical })

      const stem = stemWord(canonical)
      if (!stem) continue
      const bucket = stems.get(stem) || new Map()
      if (!bucket.has(quadrant)) bucket.set(quadrant, canonical)
      stems.set(stem, bucket)
    }
  }

  return { exact, stems }
}

let _index = null
function getIndex() {
  if (!_index) _index = buildRulerIndex()
  return _index
}

// Devuelve:
// - { status: 'match', quadrant, canonical, matchType } si coincide
// - { status: 'ambiguous', candidates } si el stem coincide con varios cuadrantes
// - { status: 'missing' } si no se encuentra
export function findRulerQuadrant(word) {
  const norm = normalizeBase(word)
  if (!norm) return { status: 'missing' }

  // Soportar variantes explícitas
  const explicitTarget = EXPLICIT_VARIANTS[norm]
  const lookupNorm = explicitTarget ? normalizeBase(explicitTarget) : norm

  const { exact, stems } = getIndex()
  const exactHit = exact.get(lookupNorm) || exact.get(norm)
  if (exactHit) {
    return { status: 'match', quadrant: exactHit.quadrant, canonical: exactHit.canonical, matchType: 'exact' }
  }

  const stem = stemWord(lookupNorm)
  if (!stem) return { status: 'missing' }
  const bucket = stems.get(stem)
  if (!bucket || bucket.size === 0) return { status: 'missing' }

  const candidates = [...bucket.entries()].map(([quadrant, canonical]) => ({ quadrant, canonical }))
  if (candidates.length === 1) {
    return { status: 'match', quadrant: candidates[0].quadrant, canonical: candidates[0].canonical, matchType: 'stem' }
  }
  return { status: 'ambiguous', candidates }
}

export function getQuadrantOptions() {
  return Object.entries(RULER_QUADRANTS).map(([key, info]) => ({
    key,
    label: info.label,
    valence: info.valence,
    activation: info.activation,
  }))
}
