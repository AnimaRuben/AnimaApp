export function getSelectionLabel(selection, profiles) {
  if (!selection || selection.type === 'all') return 'Todos los usuarios'
  if (selection.type === 'user') {
    const p = profiles.find((x) => x.id === selection.userId)
    return p?.email || selection.userId || 'Usuario'
  }
  if (selection.type === 'group') {
    const emails = (selection.userIds || []).map((id) => profiles.find((p) => p.id === id)?.email || id)
    return emails.length ? `Grupo: ${emails.join(', ')}` : 'Grupo (sin usuarios)'
  }
  if (selection.type === 'compare') return 'Comparación'
  return 'Selección'
}

export function isGroupSelectionEmpty(selection) {
  return selection?.type === 'group' && (!selection.userIds || selection.userIds.length === 0)
}

function signedAverage(records, valueKey, positive, negative) {
  let sum = 0
  let count = 0
  for (const r of records || []) {
    const side = r?.[valueKey === 'valence_intensity' ? 'valence' : 'activation']
    const raw = Number(r?.[valueKey])
    if (!Number.isFinite(raw) || raw < 1 || raw > 5) continue
    if (side === positive) {
      sum += raw
      count += 1
    } else if (side === negative) {
      sum -= raw
      count += 1
    }
  }
  return count ? Number((sum / count).toFixed(2)) : null
}

function dominantQuadrant(panel2Summary) {
  const cells = panel2Summary?.cells || []
  const totals = new Map()
  for (const c of cells) {
    if (!c || c.count <= 0) continue
    const q = c.x > 0
      ? (c.y > 0 ? 'Agradable / Activa' : 'Agradable / Desactiva')
      : (c.y > 0 ? 'Desagradable / Activa' : 'Desagradable / Desactiva')
    totals.set(q, (totals.get(q) || 0) + c.count)
  }
  let best = null
  for (const [label, count] of totals.entries()) {
    if (!best || count > best.count) best = { label, count }
  }
  return best?.label || '—'
}

export function buildComparisonMetrics({ records, panel2Summary, panel3Stats }) {
  const list = records || []
  const days = new Set(list.map((r) => r.localDate).filter(Boolean))
  return {
    recordCount: list.length,
    daysWithRecords: days.size,
    avgValence: signedAverage(list, 'valence_intensity', 'agradable', 'desagradable'),
    avgActivation: signedAverage(list, 'activation_intensity', 'activa', 'desactiva'),
    dominantQuadrant: dominantQuadrant(panel2Summary),
    confirmedDissonances: (panel3Stats?.confirmedInRange || []).length,
    pendingDissonances: (panel3Stats?.pending || []).length,
    divisions: (panel3Stats?.divisions || []).length,
    overlaps: (panel3Stats?.overlaps || []).length,
  }
}

export function mergeSeriesByKey(a, b, key, fieldsA = {}, fieldsB = {}) {
  const map = new Map()
  const add = (list, fields) => {
    for (const item of list || []) {
      const k = item?.[key]
      if (!k) continue
      const row = map.get(k) || { [key]: k }
      for (const [out, src] of Object.entries(fields)) row[out] = item?.[src] ?? null
      map.set(k, row)
    }
  }
  add(a, fieldsA)
  add(b, fieldsB)
  return [...map.values()].sort((x, y) => String(x[key]).localeCompare(String(y[key])))
}
