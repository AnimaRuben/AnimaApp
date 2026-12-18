import { findRulerQuadrant, normalizeBase, quadrantKey, quadrantLabelFromValues } from './rulerDictionary'
import { recordToQuadrantCoords, quadrantLabel } from './quadrantData'

function normWord(word) {
  return normalizeBase(word)
}

export function detectDissonances(records, confirmedDissonances = [], dictionaryAdditions = []) {
  const confirmedByRecordId = new Map()
  for (const d of confirmedDissonances || []) {
    if (d?.record_id) confirmedByRecordId.set(d.record_id, d)
  }

  const pending = []
  const confirmed = []

  for (const record of records || []) {
    const existing = confirmedByRecordId.get(record.id)
    if (existing) {
      confirmed.push(existing)
      continue
    }

    const match = findRulerQuadrant(record.feeling_word, dictionaryAdditions)
    const userValence = record.valence
    const userActivation = record.activation
    const userQuadrant = quadrantKey(userValence, userActivation)

    if (match.status === 'missing' || match.status === 'ambiguous') {
      pending.push({
        record,
        recordId: record.id,
        userId: record.user_id,
        feelingWord: record.feeling_word || '',
        detectionType: 'missing_in_dictionary',
        match,
        userValence,
        userActivation,
        userValenceIntensity: record.valence_intensity,
        userActivationIntensity: record.activation_intensity,
        expectedValence: '',
        expectedActivation: '',
      })
      continue
    }

    if (match.status === 'match' && match.quadrant !== userQuadrant) {
      const [expectedValence, expectedActivation] = match.quadrant.split('|')
      pending.push({
        record,
        recordId: record.id,
        userId: record.user_id,
        feelingWord: record.feeling_word || '',
        detectionType: 'quadrant_mismatch',
        match,
        userValence,
        userActivation,
        userValenceIntensity: record.valence_intensity,
        userActivationIntensity: record.activation_intensity,
        expectedValence,
        expectedActivation,
      })
    }
  }

  // También incluir confirmadas que no estén en los registros filtrados? No: el panel muestra
  // lo relevante al rango/selección actual. Pero el PDF/lista confirmada puede querer verlas.
  // Añadimos las confirmadas que correspondan a registros filtrados (ya hecho) y además
  // dejamos disponibles las confirmadas pasadas por prop aparte.
  const confirmedInRangeIds = new Set(confirmed.map((d) => d.id))
  const confirmedOutsideButLoaded = (confirmedDissonances || []).filter((d) => !confirmedInRangeIds.has(d.id))

  return {
    pending,
    confirmedInRange: confirmed,
    confirmedAllLoaded: confirmedDissonances || [],
    confirmedOutsideButLoaded,
  }
}

export function buildDivisions(records) {
  const groups = new Map()

  for (const record of records || []) {
    const word = String(record.feeling_word || '').trim()
    const norm = normWord(word)
    if (!norm) continue
    const key = norm
    let g = groups.get(key)
    if (!g) {
      g = { key: norm, displayNames: new Map(), locations: new Map(), totalCount: 0 }
      groups.set(key, g)
    }
    g.totalCount += 1
    g.displayNames.set(word, (g.displayNames.get(word) || 0) + 1)

    const coords = recordToQuadrantCoords(record)
    const locKey = `${record.valence}|${record.activation}|${record.valence_intensity}|${record.activation_intensity}`
    const prev = g.locations.get(locKey)
    if (prev) {
      prev.count += 1
    } else {
      g.locations.set(locKey, {
        key: locKey,
        valence: record.valence,
        activation: record.activation,
        valenceIntensity: record.valence_intensity,
        activationIntensity: record.activation_intensity,
        x: coords?.x ?? null,
        y: coords?.y ?? null,
        quadrant: quadrantLabelFromValues(record.valence, record.activation),
        count: 1,
      })
    }
  }

  const divisions = []
  for (const g of groups.values()) {
    if (g.locations.size <= 1) continue
    const displayNames = [...g.displayNames.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
      .map(([name, count]) => ({ name, count }))
    const locations = [...g.locations.values()].sort((a, b) => b.count - a.count)
    divisions.push({
      key: g.key,
      name: displayNames[0]?.name || g.key,
      displayNames,
      totalCount: g.totalCount,
      locations,
      locationCount: locations.length,
    })
  }

  divisions.sort((a, b) => b.locationCount - a.locationCount || b.totalCount - a.totalCount || a.name.localeCompare(b.name, 'es'))
  return divisions
}

export function buildOverlaps(records) {
  const cells = new Map()

  for (const record of records || []) {
    const coords = recordToQuadrantCoords(record)
    if (!coords) continue
    const key = coords.key
    let cell = cells.get(key)
    if (!cell) {
      cell = {
        key,
        x: coords.x,
        y: coords.y,
        valence: record.valence,
        activation: record.activation,
        valenceIntensity: record.valence_intensity,
        activationIntensity: record.activation_intensity,
        quadrant: quadrantLabelFromValues(record.valence, record.activation),
        label: quadrantLabel(coords.x, coords.y),
        totalCount: 0,
        names: new Map(),
      }
      cells.set(key, cell)
    }
    cell.totalCount += 1
    const word = String(record.feeling_word || '').trim() || '(sin nombre)'
    const norm = normWord(word) || word.toLowerCase()
    const prev = cell.names.get(norm)
    if (prev) {
      prev.count += 1
      // conservar la forma más frecuente/legible
      if (!prev.variants[word]) prev.variants[word] = 0
      prev.variants[word] += 1
      prev.name = Object.entries(prev.variants).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))[0][0]
    } else {
      cell.names.set(norm, { name: word, count: 1, variants: { [word]: 1 } })
    }
  }

  const overlaps = []
  for (const cell of cells.values()) {
    if (cell.names.size <= 1) continue
    const names = [...cell.names.values()]
      .map(({ name, count }) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'))
    overlaps.push({
      ...cell,
      names,
      nameCount: names.length,
    })
  }

  overlaps.sort((a, b) => b.nameCount - a.nameCount || b.totalCount - a.totalCount || a.key.localeCompare(b.key))
  return overlaps
}
