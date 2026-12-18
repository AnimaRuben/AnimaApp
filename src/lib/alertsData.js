// Cálculo puro de alertas. Sin React, sin Supabase, sin efectos secundarios.
// Los hallazgos se devuelven siempre; `insufficientData` indica que hay que añadir "*".

import { addDays, format, parseISO } from 'date-fns'
import { formatHour } from './dashboardData.js'
import { getQuadrantOptions, normalizeBase, quadrantKey } from './rulerDictionary.js'

function makeAlert(id, title, description, insufficientData = false) {
  return { id, title, description, insufficientData: Boolean(insufficientData) }
}

function num(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

function shown(value, suffix = '') {
  return value === null || value === undefined || value === '' ? `—${suffix}` : `${value}${suffix}`
}

function pct(value) {
  const n = Number(value)
  return Number.isFinite(n) ? Math.round(n) : null
}

function dateLabel(key, pattern, fallbackLength = 5) {
  if (!key) return '—'
  try {
    const date = key instanceof Date ? key : parseISO(key)
    return format(date, pattern)
  } catch {
    return String(key).slice(fallbackLength) || '—'
  }
}

function ddmm(key) {
  return dateLabel(key, 'dd/MM', 5).replace('-', '/')
}

function ddmmyyyy(key) {
  return dateLabel(key, 'dd/MM/yyyy', 5).replace('-', '/')
}

function weekEndLabel(weekStart) {
  if (!weekStart) return '—'
  try {
    return ddmm(addDays(parseISO(weekStart), 6))
  } catch {
    return '—'
  }
}

function signed(value) {
  if (value === null || value === undefined) return '—'
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  return n > 0 ? `+${n}` : String(n)
}

function hourLabel(hour) {
  const n = Number(hour)
  return Number.isFinite(n) ? formatHour(n) : '—'
}

function longestRun(items, matches) {
  let best = { length: 0, startIndex: -1, endIndex: -1 }
  let current = { length: 0, startIndex: -1, endIndex: -1 }

  ;(items || []).forEach((item, index) => {
    if (matches(item)) {
      if (current.length === 0) current.startIndex = index
      current.length += 1
      current.endIndex = index
      if (current.length > best.length) best = { ...current }
    } else {
      current = { length: 0, startIndex: -1, endIndex: -1 }
    }
  })

  return best
}

// ---------------- Panel 1: línea de registros ----------------

export function buildPanel1Alerts({ records = [], dailySeries = [], weeklySeries = [], hourStats } = {}) {
  const days = Array.isArray(dailySeries) ? dailySeries : []
  const weeks = Array.isArray(weeklySeries) ? weeklySeries : []
  const allRecords = Array.isArray(records) ? records : []
  const hasDaily = days.length > 0

  const inactiveRun = longestRun(days, (d) => num(d?.count) === 0)

  const average = num(weeks[0]?.average)
  const topWeek = weeks.length
    ? weeks.reduce((best, w) => (num(w?.count) > num(best.count) ? w : best))
    : null
  const hyperPct = topWeek && average > 0 ? ((num(topWeek.count) - average) / average) * 100 : null
  const hyperOk = weeks.length >= 2 && average > 0 && hyperPct !== null && hyperPct > 0

  const mode = hourStats?.mode
  const modeOk = !!mode && num(mode.count) > 0
  const second = hourStats?.second
  const secondOk = !!second && num(second.count) > 0

  const missingRanges = Array.isArray(hourStats?.missingHours) ? hourStats.missingHours : []
  const longestMissing = missingRanges.reduce((best, range) => {
    const start = num(range?.[0])
    const end = num(range?.[1])
    const length = end >= start ? end - start + 1 : 0
    return length > best.length ? { range, length } : best
  }, { range: null, length: 0 })
  const missingOk = longestMissing.length > 0 && longestMissing.range !== null

  const activeRun = longestRun(days, (d) => num(d?.count) > 0)
  const streakOk = hasDaily && days.length >= 2

  const daysWithRecords = hasDaily ? days.filter((d) => num(d?.count) > 0) : []
  const maxDay = daysWithRecords.length
    ? daysWithRecords.reduce((best, d) => (num(d.count) > num(best.count) ? d : best))
    : null
  const minDay = daysWithRecords.length
    ? daysWithRecords.reduce((best, d) => (num(d.count) < num(best.count) ? d : best))
    : null
  const minOk = !!minDay && daysWithRecords.length >= 2

  const lastWeek = weeks[weeks.length - 1] || null
  const previousWeek = weeks[weeks.length - 2] || null
  const trendOk = weeks.length >= 2 && !!lastWeek && !!previousWeek && num(previousWeek.count) > 0
  let trendPct = null
  let trendWord = 'aumentado'
  if (trendOk) {
    trendPct = Math.abs(((num(lastWeek.count) - num(previousWeek.count)) / num(previousWeek.count)) * 100)
    trendWord = num(lastWeek.count) >= num(previousWeek.count) ? 'aumentado' : 'disminuido'
  }

  const hourCounts = Array.isArray(hourStats?.counts) ? hourStats.counts : []
  const totalHourRecords = hourCounts.reduce((sum, count) => sum + num(count), 0)
  const hoursWithRecords = hourCounts
    .map((count, hour) => ({ hour, count: num(count) }))
    .filter((h) => h.count > 0)
    .sort((a, b) => b.count - a.count || a.hour - b.hour)
  const top3Hours = hoursWithRecords.slice(0, 3)
  const concentrationOk = totalHourRecords > 0 && top3Hours.length >= 3
  const concentrationPct = concentrationOk
    ? (top3Hours.reduce((sum, h) => sum + h.count, 0) / totalHourRecords) * 100
    : null
  const concentrationStart = concentrationOk
    ? hourLabel(Math.min(...top3Hours.map((h) => h.hour)))
    : '—'
  const concentrationEnd = concentrationOk
    ? hourLabel(Math.max(...top3Hours.map((h) => h.hour)))
    : '—'

  let datedRecords = 0
  let weekendRecords = 0
  for (const record of allRecords) {
    if (!record?.localDate) continue
    try {
      const day = parseISO(record.localDate).getDay()
      datedRecords += 1
      if (day === 0 || day === 6) weekendRecords += 1
    } catch {
      // Fecha no válida: no se cuenta para el cálculo de fin de semana.
    }
  }
  const weekendOk = datedRecords > 0
  const weekendPct = weekendOk ? (weekendRecords / datedRecords) * 100 : null
  const weekdayPct = weekendOk ? ((datedRecords - weekendRecords) / datedRecords) * 100 : null

  return [
    makeAlert(
      'p1-inactivity',
      'Inactividad',
      `Hay ${hasDaily ? inactiveRun.length : '—'} días consecutivos sin registros en el periodo seleccionado.`,
      !hasDaily
    ),
    makeAlert(
      'p1-hyperactivity',
      'Hiperactividad',
      `La semana del ${hyperOk ? ddmm(topWeek.weekStart) : '—'} al ${hyperOk ? weekEndLabel(topWeek.weekStart) : '—'} tiene un ${shown(pct(hyperOk ? hyperPct : null), '%')} más de registros que la media semanal.`,
      !hyperOk
    ),
    makeAlert(
      'p1-mode-hour',
      'Hora moda',
      `La hora moda es las ${modeOk ? hourLabel(mode.hour) : '—'}, con ${modeOk ? num(mode.count) : '—'} registros.`,
      !modeOk
    ),
    makeAlert(
      'p1-second-hour',
      'Siguiente hora más frecuente',
      `La siguiente hora más frecuente es las ${secondOk ? hourLabel(second.hour) : '—'}, con ${secondOk ? num(second.count) : '—'} registros.`,
      !secondOk
    ),
    makeAlert(
      'p1-missing-hours',
      'Periodos sin registros',
      `El usuario nunca registra entre las ${missingOk ? hourLabel(longestMissing.range[0]) : '—'} y las ${missingOk ? hourLabel(longestMissing.range[1]) : '—'}.`,
      !missingOk
    ),
    makeAlert(
      'p1-streak',
      'Racha de registros',
      `El usuario ha registrado ${streakOk ? activeRun.length : '—'} días consecutivos sin faltar.`,
      !streakOk
    ),
    makeAlert(
      'p1-max-day',
      'Día con más registros',
      `El día con más registros fue el ${maxDay ? ddmmyyyy(maxDay.date) : '—'}, con ${maxDay ? num(maxDay.count) : '—'} registros.`,
      !maxDay
    ),
    makeAlert(
      'p1-min-day',
      'Día con menos registros',
      `El día con menos registros (sin contar los de 0) fue el ${minOk ? ddmmyyyy(minDay.date) : '—'}, con ${minOk ? num(minDay.count) : '—'} registros.`,
      !minOk
    ),
    makeAlert(
      'p1-weekly-trend',
      'Tendencia semanal',
      `Los registros han ${trendWord} un ${shown(pct(trendOk ? trendPct : null), '%')} en la última semana respecto a la anterior.`,
      !trendOk
    ),
    makeAlert(
      'p1-hour-concentration',
      'Concentración horaria',
      `El ${shown(pct(concentrationOk ? concentrationPct : null), '%')} de los registros se concentran en 3 horas del día (de ${concentrationStart} a ${concentrationEnd}).`,
      !concentrationOk
    ),
    makeAlert(
      'p1-weekend',
      'Registros en fin de semana',
      `El ${shown(pct(weekendPct), '%')} de los registros se hacen en fin de semana, frente al ${shown(pct(weekdayPct), '%')} en días laborables.`,
      !weekendOk
    ),
  ]
}

// ---------------- Panel 2: diagrama de cuadrantes ----------------

export function buildPanel2Alerts({ records = [], summary = {} } = {}) {
  const cells = Array.isArray(summary?.cells) ? summary.cells : []
  const parcels = Array.isArray(summary?.parcels) ? summary.parcels : []
  const options = getQuadrantOptions()
  const allRecords = Array.isArray(records) ? records : []

  const counts = new Map(options.map((option) => [option.key, 0]))
  for (const record of allRecords) {
    const key = quadrantKey(record?.valence, record?.activation)
    if (!counts.has(key)) continue
    counts.set(key, num(counts.get(key)) + 1)
  }

  let total = [...counts.values()].reduce((sum, count) => sum + num(count), 0)
  if (total === 0) total = cells.reduce((sum, cell) => sum + num(cell?.count), 0)
  const hasQuadrantData = total > 0

  let dominantIndex = 0
  for (let i = 1; i < options.length; i += 1) {
    if (num(counts.get(options[i].key)) > num(counts.get(options[dominantIndex].key))) dominantIndex = i
  }
  const dominant = options[dominantIndex]
  const dominantPct = hasQuadrantData ? (num(counts.get(dominant.key)) / total) * 100 : null

  const emptyQuadrant = options.find((option) => num(counts.get(option.key)) === 0)
  const emptyOk = hasQuadrantData && !!emptyQuadrant

  const topCell = cells[0] || null
  const cellTotal = cells.reduce((sum, cell) => sum + num(cell?.count), 0) || total
  const cellConcentrationPct = topCell && cellTotal > 0 ? (num(topCell.count) / cellTotal) * 100 : null

  const parcelLabels = parcels
    .map((parcel) => String(parcel?.label || '').trim())
    .filter(Boolean)
  const parcelsOk = parcelLabels.length > 0
  const parcelNamesShown = parcelLabels.slice(0, 8).join(', ') + (parcelLabels.length > 8 ? ', …' : '')
  const topParcel = parcels[0] || null

  return [
    makeAlert(
      'p2-dominant-quadrant',
      'Cuadrante dominante',
      `El cuadrante ${hasQuadrantData ? dominant.label : '—'} concentra el ${shown(pct(dominantPct), '%')} de los registros.`,
      !hasQuadrantData
    ),
    makeAlert(
      'p2-empty-quadrant',
      'Cuadrante vacío',
      `No hay registros en el cuadrante ${emptyOk ? emptyQuadrant.label : '—'}.`,
      !emptyOk
    ),
    makeAlert(
      'p2-top-cell',
      'Casilla más frecuente',
      `La casilla (${topCell ? signed(topCell.x) : '—'}, ${topCell ? signed(topCell.y) : '—'}) es la más frecuente, con ${topCell ? num(topCell.count) : '—'} registros.`,
      !topCell
    ),
    makeAlert(
      'p2-cell-diversity',
      'Diversidad de casillas',
      `El usuario ha registrado en ${topCell ? cells.length : '—'} casillas distintas de las 100 posibles.`,
      !topCell
    ),
    makeAlert(
      'p2-cell-concentration',
      'Concentración en una casilla',
      `La casilla (${topCell ? signed(topCell.x) : '—'}, ${topCell ? signed(topCell.y) : '—'}) concentra el ${shown(pct(cellConcentrationPct), '%')} de los registros.`,
      !topCell || cellTotal <= 0
    ),
    makeAlert(
      'p2-parcels',
      'Parcelas detectadas',
      `Se han detectado ${parcelsOk ? parcels.length : '—'} parcelas en el modo parcela: [${parcelsOk ? parcelNamesShown : '—'}].`,
      !parcelsOk
    ),
    makeAlert(
      'p2-top-parcel',
      'Parcela más grande',
      `La parcela '${topParcel ? topParcel.label || '—' : '—'}' agrupa ${topParcel ? num(topParcel.cells?.length) : '—'} casillas y ${topParcel ? num(topParcel.totalCount) : '—'} registros.`,
      !topParcel
    ),
  ]
}

// ---------------- Panel 3: disonancias, divisiones y solapamientos ----------------

function dissonanceType(item) {
  return item?.detectionType || item?.detection_type || ''
}

function typeLabel(type) {
  if (type === 'missing_in_dictionary') return 'palabra no está en diccionario'
  if (type === 'quadrant_mismatch') return 'cuadrante distinto'
  return type || '—'
}

export function buildPanel3Alerts(stats = {}) {
  const records = Array.isArray(stats?.records) ? stats.records : []
  const pending = Array.isArray(stats?.pending) ? stats.pending : []
  const confirmed = Array.isArray(stats?.confirmedInRange) ? stats.confirmedInRange : []
  const divisions = Array.isArray(stats?.divisions) ? stats.divisions : []
  const overlaps = Array.isArray(stats?.overlaps) ? stats.overlaps : []
  const hasRecords = records.length > 0

  const typeCounts = new Map()
  for (const item of [...pending, ...confirmed]) {
    const type = dissonanceType(item)
    if (!type) continue
    typeCounts.set(type, num(typeCounts.get(type)) + 1)
  }
  let topType = null
  let topTypeCount = 0
  for (const [type, count] of typeCounts) {
    if (count > topTypeCount || (count === topTypeCount && type === 'missing_in_dictionary')) {
      topType = type
      topTypeCount = count
    }
  }

  const topDivision = divisions[0] || null
  const topOverlap = overlaps[0] || null

  const wordMap = new Map()
  for (const record of records) {
    const norm = normalizeBase(record?.feeling_word)
    if (!norm) continue
    const written = String(record?.feeling_word || '').trim()
    let entry = wordMap.get(norm)
    if (!entry) {
      entry = { count: 0, variants: new Map() }
      wordMap.set(norm, entry)
    }
    entry.count += 1
    if (written) entry.variants.set(written, num(entry.variants.get(written)) + 1)
  }

  const rankedWords = [...wordMap.entries()]
    .map(([norm, entry]) => ({
      norm,
      count: entry.count,
      display: [...entry.variants.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))[0]?.[0] || norm,
    }))
    .sort((a, b) => b.count - a.count || a.norm.localeCompare(b.norm, 'es'))
  const topWord = rankedWords[0] || null
  const repeatedOk = !!topWord && topWord.count > 1

  return [
    makeAlert(
      'p3-pending',
      'Disonancias pendientes',
      `Hay ${hasRecords ? pending.length : '—'} disonancias pendientes de confirmar.`,
      !hasRecords
    ),
    makeAlert(
      'p3-confirmed',
      'Disonancias confirmadas',
      `Se han confirmado ${hasRecords ? confirmed.length : '—'} disonancias en el periodo.`,
      !hasRecords
    ),
    makeAlert(
      'p3-top-type',
      'Tipo de disonancia más frecuente',
      `El tipo de disonancia más frecuente es '${topType ? typeLabel(topType) : '—'}' (${topType ? topTypeCount : '—'} casos).`,
      !topType
    ),
    makeAlert(
      'p3-top-division',
      'División más frecuente',
      `La palabra '${topDivision ? topDivision.name || '—' : '—'}' se usa en ${topDivision ? num(topDivision.locationCount) : '—'} casillas distintas (división más frecuente).`,
      !topDivision
    ),
    makeAlert(
      'p3-top-overlap',
      'Solapamiento más frecuente',
      `La casilla (${topOverlap ? signed(topOverlap.x) : '—'}, ${topOverlap ? signed(topOverlap.y) : '—'}) tiene ${topOverlap ? num(topOverlap.nameCount) : '—'} nombres distintos (solapamiento más frecuente).`,
      !topOverlap
    ),
    makeAlert(
      'p3-unique-words',
      'Palabras únicas',
      `El usuario ha usado ${wordMap.size > 0 ? wordMap.size : '—'} palabras distintas en el periodo.`,
      wordMap.size === 0
    ),
    makeAlert(
      'p3-repeated-word',
      'Palabras repetidas',
      `La palabra '${repeatedOk ? topWord.display : '—'}' es la más usada, con ${repeatedOk ? topWord.count : '—'} registros.`,
      !repeatedOk
    ),
  ]
}
