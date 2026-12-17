// Utilidades para el Panel 2: diagrama de cuadrantes y parcelas.
// Todo es cálculo puro (sin React, sin Supabase).

export function normalizeName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/\s+/g, ' ')
}

export function displayName(name) {
  const clean = String(name || '').trim().replace(/\s+/g, ' ')
  return clean || '(sin nombre)'
}

export function levenshtein(a, b) {
  const s = normalizeName(a)
  const t = normalizeName(b)
  if (s === t) return 0
  if (!s.length) return t.length
  if (!t.length) return s.length

  const rows = s.length + 1
  const cols = t.length + 1
  const dp = Array.from({ length: rows }, () => Array(cols).fill(0))
  for (let i = 0; i < rows; i += 1) dp[i][0] = i
  for (let j = 0; j < cols; j += 1) dp[0][j] = j

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      )
    }
  }
  return dp[s.length][t.length]
}

export function areNamesSimilar(a, b, threshold = 3) {
  const na = normalizeName(a)
  const nb = normalizeName(b)
  if (!na || !nb) return false
  return levenshtein(na, nb) <= threshold
}

export function recordToQuadrantCoords(record) {
  const valence = record?.valence
  const activation = record?.activation
  const vIntensity = Number(record?.valence_intensity)
  const aIntensity = Number(record?.activation_intensity)

  if (!['agradable', 'desagradable'].includes(valence)) return null
  if (!['activa', 'desactiva'].includes(activation)) return null
  if (!Number.isInteger(vIntensity) || vIntensity < 1 || vIntensity > 5) return null
  if (!Number.isInteger(aIntensity) || aIntensity < 1 || aIntensity > 5) return null

  const x = valence === 'agradable' ? vIntensity : -vIntensity
  const y = activation === 'activa' ? aIntensity : -aIntensity
  return { x, y, key: `${x},${y}` }
}

function incrementNameCount(nameMap, rawName) {
  const shown = displayName(rawName)
  const norm = normalizeName(shown)
  if (!norm) return
  const current = nameMap.get(norm)
  if (current) {
    current.count += 1
  } else {
    nameMap.set(norm, { name: shown, count: 1, norm })
  }
}

function sortNames(nameMap) {
  return [...nameMap.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'))
    .map(({ name, count }) => ({ name, count }))
}

function cleanDescription(value) {
  const text = String(value ?? '').trim()
  return text.length > 0 ? text : ''
}

function incrementDescriptionCount(descMap, rawDescription) {
  const text = cleanDescription(rawDescription)
  if (!text) return
  const key = text.toLowerCase()
  const prev = descMap.get(key)
  if (prev) {
    prev.count += 1
  } else {
    descMap.set(key, { text, count: 1 })
  }
}

function sortDescriptions(descMap) {
  return [...descMap.values()]
    .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text, 'es'))
    .map(({ text, count }) => ({ text, count }))
}

export function buildQuadrantCells(records) {
  const cellsByKey = new Map()

  for (const record of records || []) {
    const coords = recordToQuadrantCoords(record)
    if (!coords) continue
    const { x, y, key } = coords

    let cell = cellsByKey.get(key)
    if (!cell) {
      cell = {
        key,
        x,
        y,
        count: 0,
        recordIds: [],
        nameMap: new Map(),
        descriptionMap: new Map(),
      }
      cellsByKey.set(key, cell)
    }

    cell.count += 1
    if (record.id) cell.recordIds.push(record.id)
    incrementNameCount(cell.nameMap, record.feeling_word)
    incrementDescriptionCount(cell.descriptionMap, record.description)
  }

  const cells = [...cellsByKey.values()].map((cell) => {
    const names = sortNames(cell.nameMap)
    const descriptions = sortDescriptions(cell.descriptionMap)
    return {
      key: cell.key,
      x: cell.x,
      y: cell.y,
      count: cell.count,
      recordIds: cell.recordIds,
      names,
      topName: names[0]?.name || '(sin nombre)',
      topNameCount: names[0]?.count || 0,
      descriptions,
    }
  })

  cells.sort((a, b) => b.count - a.count || a.y - b.y || a.x - b.x)

  const maxCount = cells.reduce((max, c) => Math.max(max, c.count), 0)
  return { cellsByKey: new Map(cells.map((c) => [c.key, c])), cells, maxCount }
}

export function buildDailyQuadrantIndex(records) {
  const byDate = new Map()
  for (const record of records || []) {
    if (!record?.localDate) continue
    const list = byDate.get(record.localDate) || []
    list.push(record)
    byDate.set(record.localDate, list)
  }
  const result = []
  for (const [date, list] of byDate.entries()) {
    result.push({ date, count: list.length, records: list })
  }
  result.sort((a, b) => a.date.localeCompare(b.date))
  return result
}

// --- Parcelas ---

const NEIGHBOR_DIRS = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0],           [1, 0],
  [-1, 1],  [0, 1],  [1, 1],
]

export function buildParcels(cells, similarityThreshold = 3) {
  const byKey = new Map((cells || []).map((c) => [c.key, c]))
  const visited = new Set()
  const parcels = []

  for (const cell of cells || []) {
    if (visited.has(cell.key)) continue
    // BFS/DFS para componente conexa por adyacencia + similitud de nombre top.
    const stack = [cell.key]
    const componentKeys = []
    visited.add(cell.key)

    while (stack.length > 0) {
      const currentKey = stack.pop()
      componentKeys.push(currentKey)
      const current = byKey.get(currentKey)
      if (!current) continue

      for (const [dx, dy] of NEIGHBOR_DIRS) {
        const nk = `${current.x + dx},${current.y + dy}`
        if (visited.has(nk)) continue
        const neighbor = byKey.get(nk)
        if (!neighbor) continue
        if (!areNamesSimilar(current.topName, neighbor.topName, similarityThreshold)) continue
        visited.add(nk)
        stack.push(nk)
      }
    }

    const parcelCells = componentKeys.map((k) => byKey.get(k)).filter(Boolean)
    const aggregateMap = new Map()
    const descAggregateMap = new Map()
    let totalCount = 0
    const recordIds = []
    for (const pc of parcelCells) {
      totalCount += pc.count
      recordIds.push(...pc.recordIds)
      for (const n of pc.names) {
        const norm = normalizeName(n.name)
        const prev = aggregateMap.get(norm)
        if (prev) prev.count += n.count
        else aggregateMap.set(norm, { name: n.name, count: n.count })
      }
      for (const d of pc.descriptions || []) {
        const key = d.text.toLowerCase()
        const prev = descAggregateMap.get(key)
        if (prev) prev.count += d.count
        else descAggregateMap.set(key, { text: d.text, count: d.count })
      }
    }
    const names = [...aggregateMap.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'))
    const descriptions = [...descAggregateMap.values()].sort((a, b) => b.count - a.count || a.text.localeCompare(b.text, 'es'))

    parcels.push({
      id: `parcel-${parcelCells.map((c) => c.key).sort().join('|')}`,
      cells: parcelCells,
      cellKeys: new Set(parcelCells.map((c) => c.key)),
      totalCount,
      recordIds,
      names,
      descriptions,
      label: names[0]?.name || parcelCells[0]?.topName || '(sin nombre)',
    })
  }

  // Orden estable para render.
  parcels.sort((a, b) => b.totalCount - a.totalCount || a.label.localeCompare(b.label, 'es'))
  return parcels
}

// --- Geometría SVG ---

export const GRID_SIZE = 10
export const CELL_PX = 48
export const GRID_PX = GRID_SIZE * CELL_PX
export const AXIS_MARGIN = 44
export const BOTTOM_MARGIN = 60
export const SVG_WIDTH = GRID_PX + AXIS_MARGIN + 24
export const SVG_HEIGHT = GRID_PX + AXIS_MARGIN + BOTTOM_MARGIN
// Compatibilidad por si algún import antiguo usa SVG_SIZE.
export const SVG_SIZE = SVG_WIDTH

// Convierte coordenada de cuadrante (x,y) a esquina superior izquierda de la celda en SVG.
export function cellToSvgRect(x, y) {
  const colIndex = x < 0 ? x + 5 : x + 4 // -5..-1 => 0..4, 1..5 => 5..9
  // Filas de arriba a abajo: y=5 -> 0, ..., y=1 -> 4, y=-1 -> 5, ..., y=-5 -> 9
  const rowIndex = y > 0 ? 5 - y : 4 - y
  return {
    x: AXIS_MARGIN + colIndex * CELL_PX,
    y: AXIS_MARGIN + rowIndex * CELL_PX,
    width: CELL_PX,
    height: CELL_PX,
    colIndex,
    rowIndex,
  }
}

export function cellCenter(x, y) {
  const r = cellToSvgRect(x, y)
  return { cx: r.x + r.width / 2, cy: r.y + r.height / 2 }
}

// Borde exterior de la unión de celdas (para "fusionar" en una sola forma).
export function parcelToPath(cells) {
  if (!cells || cells.length === 0) return ''

  // Mapa de aristas dirigidas; eliminamos las que aparecen en ambos sentidos.
  const edgeMap = new Map()
  const addEdge = (x1, y1, x2, y2) => {
    const key = `${x1},${y1}->${x2},${y2}`
    const opposite = `${x2},${y2}->${x1},${y1}`
    if (edgeMap.has(opposite)) {
      edgeMap.delete(opposite)
    } else {
      edgeMap.set(key, { x1, y1, x2, y2 })
    }
  }

  for (const cell of cells) {
    const r = cellToSvgRect(cell.x, cell.y)
    const x1 = r.x
    const y1 = r.y
    const x2 = r.x + r.width
    const y2 = r.y + r.height
    // Rectángulo en sentido horario.
    addEdge(x1, y1, x2, y1)
    addEdge(x2, y1, x2, y2)
    addEdge(x2, y2, x1, y2)
    addEdge(x1, y2, x1, y1)
  }

  // Encadenar aristas en bucles.
  const edges = [...edgeMap.values()]
  const byStart = new Map()
  for (const e of edges) {
    const k = `${e.x1},${e.y1}`
    const list = byStart.get(k) || []
    list.push(e)
    byStart.set(k, list)
  }

  const used = new Set()
  const loops = []

  for (const e of edges) {
    const startKey = `${e.x1},${e.y1}->${e.x2},${e.y2}`
    if (used.has(startKey)) continue

    const loop = []
    let current = e
    let guard = 0
    while (current && guard < 2000) {
      guard += 1
      const ck = `${current.x1},${current.y1}->${current.x2},${current.y2}`
      if (used.has(ck)) break
      used.add(ck)
      loop.push([current.x1, current.y1])

      const nextKey = `${current.x2},${current.y2}`
      const candidates = (byStart.get(nextKey) || []).filter((n) => !used.has(`${n.x1},${n.y1}->${n.x2},${n.y2}`))
      current = candidates[0] || null
      if (!current) {
        // cerrar bucle implícito
        loop.push([e.x2, e.y2])
        break
      }
      if (current.x1 === e.x1 && current.y1 === e.y1) {
        // volvimos al inicio
        break
      }
    }

    if (loop.length >= 3) {
      // limpiar último punto si duplica el primero
      const first = loop[0]
      const last = loop[loop.length - 1]
      const clean = (last[0] === first[0] && last[1] === first[1]) ? loop.slice(0, -1) : loop
      loops.push(clean)
    }
  }

  return loops
    .map((pts) => {
      if (!pts.length) return ''
      const [sx, sy] = pts[0]
      const rest = pts.slice(1).map(([x, y]) => `L ${x} ${y}`).join(' ')
      return `M ${sx} ${sy} ${rest} Z`
    })
    .join(' ')
}

export function parcelCentroid(cells) {
  if (!cells || cells.length === 0) return { cx: SVG_SIZE / 2, cy: SVG_SIZE / 2 }
  let sx = 0
  let sy = 0
  for (const c of cells) {
    const p = cellCenter(c.x, c.y)
    sx += p.cx
    sy += p.cy
  }
  return { cx: sx / cells.length, cy: sy / cells.length }
}

export function quadrantLabel(x, y) {
  const v = x > 0 ? 'agradable' : 'desagradable'
  const a = y > 0 ? 'activa' : 'desactiva'
  return `${v} ${Math.abs(x)}, ${a} ${Math.abs(y)}`
}

export function cellFill(count, maxCount) {
  if (!count || !maxCount) return '#f4f8f6'
  const ratio = count / maxCount
  // Escala verde (claro -> intenso) consistente con la app.
  const light = [232, 243, 238] // #e8f3ee
  const dark = [47, 107, 85]    // #2f6b55
  const mix = light.map((l, i) => Math.round(l + (dark[i] - l) * (0.25 + ratio * 0.75)))
  return `rgb(${mix[0]}, ${mix[1]}, ${mix[2]})`
}

export function parcelFill(totalCount, maxParcelCount) {
  if (!totalCount || !maxParcelCount) return '#e7f1ec'
  const ratio = totalCount / maxParcelCount
  const light = [225, 239, 232]
  const dark = [45, 98, 78]
  const mix = light.map((l, i) => Math.round(l + (dark[i] - l) * (0.3 + ratio * 0.7)))
  return `rgb(${mix[0]}, ${mix[1]}, ${mix[2]})`
}

export function truncateLabel(text, max = 12) {
  const s = String(text || '')
  if (s.length <= max) return s
  return `${s.slice(0, max - 1)}…`
}
