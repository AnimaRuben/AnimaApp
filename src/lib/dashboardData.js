import {
  format,
  parseISO,
  startOfDay,
  startOfWeek,
  addDays,
  addWeeks,
  differenceInCalendarDays,
  differenceInCalendarWeeks,
} from 'date-fns'
import { toZonedTime } from 'date-fns-tz'

export const DEFAULT_TIMEZONE = 'Europe/Madrid'

function safeTimezone(tz) {
  try {
    if (!tz) return DEFAULT_TIMEZONE
    // Validar que la zona sea soportada
    toZonedTime(new Date(), tz)
    return tz
  } catch {
    return DEFAULT_TIMEZONE
  }
}

function localDateKey(date) {
  return format(date, 'yyyy-MM-dd')
}

function weekStart(date) {
  return startOfWeek(date, { weekStartsOn: 1 })
}

export function normalizeRecords(records, profilesById) {
  return records.map((record) => {
    const profile = profilesById.get(record.user_id)
    const tz = safeTimezone(profile?.timezone)
    const zoned = toZonedTime(new Date(record.created_at), tz)

    return {
      ...record,
      timezone: tz,
      localDate: localDateKey(zoned),
      localDateTime: zoned,
      localHour: zoned.getHours(),
      weekStart: localDateKey(weekStart(zoned)),
      timestamp: new Date(record.created_at).getTime(),
    }
  })
}

export function filterRecordsBySelection(records, range, invertSelection) {
  if (!range || (!range.startDateKey && !range.startDate)) {
    return records
  }

  // Comparamos fechas locales (yyyy-MM-dd), nunca timestamps UTC del navegador.
  // Así el rango respeta la zona horaria de cada usuario (profiles.timezone).
  let inRange
  if (range.startDateKey && range.endDateKey) {
    const startKey = range.startDateKey
    const endKey = range.endDateKey
    inRange = (r) => r.localDate >= startKey && r.localDate <= endKey
  } else {
    // Compatibilidad con rangos guardados antes de esta corrección.
    const start = new Date(range.startDate).getTime()
    const end = new Date(range.endDate).getTime()
    inRange = (r) => r.timestamp >= start && r.timestamp <= end
  }

  return invertSelection ? records.filter((r) => !inRange(r)) : records.filter(inRange)
}

export function buildDailySeries(records) {
  if (records.length === 0) return []

  const dates = records.map((r) => parseISO(r.localDate))
  let current = startOfDay(dates.reduce((min, d) => (d < min ? d : min), dates[0]))
  const last = startOfDay(dates.reduce((max, d) => (d > max ? d : max), dates[0]))

  const counts = new Map()
  for (const r of records) counts.set(r.localDate, (counts.get(r.localDate) || 0) + 1)

  const result = []
  while (current <= last) {
    const dateKey = localDateKey(current)
    result.push({
      date: dateKey,
      count: counts.get(dateKey) || 0,
      isInactive: (counts.get(dateKey) || 0) === 0,
      timestamp: current.getTime(),
    })
    current = addDays(current, 1)
  }
  return result
}

export function buildWeeklySeries(records) {
  if (records.length === 0) return []

  const counts = new Map()
  for (const r of records) counts.set(r.weekStart, (counts.get(r.weekStart) || 0) + 1)

  const weekKeys = [...counts.keys()].sort()
  const firstWeek = parseISO(weekKeys[0])
  const lastWeek = parseISO(weekKeys[weekKeys.length - 1])
  const weekCount = differenceInCalendarWeeks(lastWeek, firstWeek) + 1

  const total = records.length
  const average = weekCount > 0 ? total / weekCount : 0

  const result = []
  let current = startOfWeek(firstWeek, { weekStartsOn: 1 })
  for (let i = 0; i < weekCount; i += 1) {
    const key = localDateKey(current)
    const count = counts.get(key) || 0
    result.push({
      weekStart: key,
      count,
      average,
      isHyperactive: count > average,
    })
    current = addWeeks(current, 1)
  }
  return result
}

// Evolución semanal de intensidad con signo.
// Usa `weekStart` (lunes local, ya normalizado por normalizeRecords).
export function buildWeeklyEvolutionSeries(records) {
  const weeks = new Map()
  for (const r of Array.isArray(records) ? records : []) {
    const key = r?.weekStart
    if (!key) continue
    let entry = weeks.get(key)
    if (!entry) {
      entry = {
        weekStart: key,
        valenceSum: 0,
        valenceCount: 0,
        activationSum: 0,
        activationCount: 0,
      }
      weeks.set(key, entry)
    }

    const v = Number(r.valence_intensity)
    const a = Number(r.activation_intensity)

    if (r.valence === 'agradable' || r.valence === 'desagradable') {
      if (Number.isFinite(v) && v >= 1 && v <= 5) {
        entry.valenceSum += r.valence === 'agradable' ? v : -v
        entry.valenceCount += 1
      }
    }

    if (r.activation === 'activa' || r.activation === 'desactiva') {
      if (Number.isFinite(a) && a >= 1 && a <= 5) {
        entry.activationSum += r.activation === 'activa' ? a : -a
        entry.activationCount += 1
      }
    }
  }

  return [...weeks.values()]
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart))
    .map((w) => ({
      weekStart: w.weekStart,
      valence: w.valenceCount ? Number((w.valenceSum / w.valenceCount).toFixed(2)) : null,
      activation: w.activationCount ? Number((w.activationSum / w.activationCount).toFixed(2)) : null,
      valenceCount: w.valenceCount,
      activationCount: w.activationCount,
    }))
}

export function buildHourStats(records) {
  const counts = Array.from({ length: 24 }, () => 0)
  for (const r of records) {
    if (r.localHour >= 0 && r.localHour <= 23) counts[r.localHour] += 1
  }

  const sorted = counts
    .map((count, hour) => ({ hour, count }))
    .sort((a, b) => b.count - a.count || a.hour - b.hour)

  const mode = sorted[0]?.count > 0 ? sorted[0] : null
  const second = sorted[1]?.count > 0 ? sorted[1] : null

  const missingHours = []
  let runStart = null
  for (let hour = 0; hour < 24; hour += 1) {
    if (counts[hour] === 0) {
      if (runStart === null) runStart = hour
    } else if (runStart !== null) {
      missingHours.push([runStart, hour - 1])
      runStart = null
    }
  }
  if (runStart !== null) missingHours.push([runStart, 23])

  return { counts, mode, second, missingHours }
}

export function formatHour(hour) {
  return `${String(hour).padStart(2, '0')}:00`
}

export function formatMissingRanges(missingHours) {
  if (!missingHours || missingHours.length === 0) return 'Registra en todas las franjas horarias.'
  return missingHours
    .map(([start, end]) => `entre las ${formatHour(start)} y las ${formatHour(end)}:59`)
    .join(', ')
}

export function getFullRange(dailySeries) {
  if (!dailySeries || dailySeries.length === 0) return null
  return {
    startDate: new Date(dailySeries[0].timestamp),
    endDate: new Date(dailySeries[dailySeries.length - 1].timestamp + 24 * 60 * 60 * 1000 - 1),
    startDateKey: dailySeries[0].date,
    endDateKey: dailySeries[dailySeries.length - 1].date,
    startIndex: 0,
    endIndex: dailySeries.length - 1,
  }
}

export function rangeFromIndices(dailySeries, startIndex, endIndex) {
  if (!dailySeries || dailySeries.length === 0) return null
  const s = Math.max(0, Math.min(startIndex, dailySeries.length - 1))
  const e = Math.max(0, Math.min(endIndex, dailySeries.length - 1))
  const start = Math.min(s, e)
  const end = Math.max(s, e)
  return {
    startIndex: start,
    endIndex: end,
    startDate: new Date(dailySeries[start].timestamp),
    endDate: new Date(dailySeries[end].timestamp + 24 * 60 * 60 * 1000 - 1),
    startDateKey: dailySeries[start].date,
    endDateKey: dailySeries[end].date,
  }
}
