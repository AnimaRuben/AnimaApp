import { jsPDF } from 'jspdf'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import QuadrantChart from '../components/dashboard/QuadrantChart'
import { buildQuadrantCells, buildParcels } from './quadrantData'
import { buildDivisions, buildOverlaps } from './panel3Data'
import { fetchBodySensationsByRecordIds } from './dashboardQueries'
import { formatMissingRanges } from './dashboardData'
import { quadrantLabelFromValues } from './rulerDictionary'

const MARGIN = 14

function formatDate(value) {
  if (!value) return '—'
  try {
    return new Date(value).toLocaleString()
  } catch {
    return String(value)
  }
}

function shortDateLabel(value) {
  return String(value || '').slice(5)
}

function safeFileName(text) {
  return String(text || 'informe')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 60) || 'informe'
}

async function svgMarkupToPngDataUrl(svgMarkup, width = 1360, height = 1400) {
  const svg = svgMarkup.includes('xmlns=')
    ? svgMarkup
    : svgMarkup.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)

  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = (e) => reject(e)
      image.src = url
    })

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)
    return canvas.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}

function renderQuadrantToDataUrl({ cells, maxCount, parcels, maxParcelCount, parcelMode }) {
  const markup = renderToStaticMarkup(
    createElement(QuadrantChart, {
      cells,
      maxCount,
      parcels,
      maxParcelCount,
      parcelMode,
      selectedKey: null,
      hoveredKey: null,
      onHoverCell: () => {},
      onLeaveCell: () => {},
      onSelectCell: () => {},
      onSelectParcel: () => {},
    })
  )
  const match = markup.match(/<svg[\s\S]*<\/svg>/)
  const svg = match ? match[0] : markup
  return svgMarkupToPngDataUrl(svg)
}

function groupSensations(sensations) {
  const map = new Map()
  for (const s of sensations || []) {
    const part = String(s.body_part || '').trim() || '(sin parte)'
    const sensation = String(s.sensation || '').trim() || '(sin sensación)'
    const intensity = Number(s.intensity) || 0
    const key = `${part.toLowerCase()}|${sensation.toLowerCase()}|${intensity}`
    const prev = map.get(key)
    if (prev) prev.count += 1
    else map.set(key, { part, sensation, intensity, count: 1 })
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.part.localeCompare(b.part, 'es'))
}

function buildSensationsIndex(sensations) {
  const map = new Map()
  for (const s of sensations || []) {
    const rid = s.record_id
    if (!rid) continue
    const list = map.get(rid) || []
    list.push(s)
    map.set(rid, list)
  }
  return map
}

function addPageIfNeeded(doc, y, needed = 26) {
  const pageHeight = doc.internal.pageSize.getHeight()
  const bottom = pageHeight - 16
  if (y + needed > bottom) {
    doc.addPage()
    return MARGIN + 2
  }
  return y
}

function addTitle(doc, text, y, size = 15) {
  y = addPageIfNeeded(doc, y, 18)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(size)
  doc.setTextColor(28, 52, 43)
  doc.text(text, MARGIN, y)
  doc.setTextColor(0, 0, 0)
  return y + 9
}

function addSubtitle(doc, text, y) {
  y = addPageIfNeeded(doc, y, 14)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(36, 68, 56)
  doc.text(text, MARGIN, y)
  doc.setTextColor(0, 0, 0)
  return y + 7
}

function addParagraph(doc, text, y, opts = {}) {
  const {
    indent = MARGIN,
    size = 10.5,
    color = [38, 45, 42],
    maxWidth,
    lineHeight = 6,
  } = opts
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(size)
  doc.setTextColor(...color)
  const width = maxWidth || (doc.internal.pageSize.getWidth() - indent - MARGIN)
  const lines = doc.splitTextToSize(String(text || ''), width)
  for (const line of lines) {
    y = addPageIfNeeded(doc, y, lineHeight + 2)
    doc.text(line, indent, y)
    y += lineHeight
  }
  doc.setTextColor(0, 0, 0)
  return y
}

function drawBarChart(doc, {
  data,
  y,
  height,
  labelKey,
  valueKey,
  labelFormatter = (v) => String(v || ''),
  average,
  inactiveKey,
  hyperKey,
}) {
  const pageWidth = doc.internal.pageSize.getWidth()
  const width = pageWidth - MARGIN * 2
  y = addPageIfNeeded(doc, y, height + 10)

  const list = Array.isArray(data) ? data : []
  const plotX = MARGIN + 16
  const plotY = y + 8
  const plotW = width - 24
  const plotH = height - 30
  const values = list.map((d) => Number(d?.[valueKey]) || 0)
  const maxValue = Math.max(1, ...values, Math.ceil(Number(average) || 0))

  doc.setFillColor(251, 253, 252)
  doc.setDrawColor(220, 231, 226)
  doc.rect(MARGIN, y, width, height, 'FD')

  // Rejilla horizontal y etiquetas de escala.
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(95, 110, 104)
  for (let i = 0; i <= 2; i += 1) {
    const gy = plotY + plotH - (plotH * i) / 2
    doc.setDrawColor(224, 233, 229)
    doc.line(plotX, gy, plotX + plotW, gy)
    doc.text(String(Math.round((maxValue * i) / 2)), MARGIN + 3, gy + 2)
  }

  if (Number(average) > 0) {
    const ay = plotY + plotH - (Number(average) / maxValue) * plotH
    doc.setDrawColor(190, 120, 70)
    doc.setLineDashPattern([2, 2], 0)
    doc.line(plotX, ay, plotX + plotW, ay)
    doc.setLineDashPattern([], 0)
    doc.setFontSize(8)
    doc.setTextColor(170, 95, 45)
    doc.text(`Media ${Number(average).toFixed(1)}`, plotX + plotW - 2, ay - 2, { align: 'right' })
  }

  // Barras.
  const slot = plotW / Math.max(list.length, 1)
  const barW = Math.max(0.6, Math.min(14, slot * 0.72))
  list.forEach((d, i) => {
    const count = Number(d?.[valueKey]) || 0
    const barH = (count / maxValue) * (plotH - 3)
    const bx = plotX + i * slot + (slot - barW) / 2

    if (d?.[inactiveKey]) doc.setFillColor(214, 222, 218)
    else if (d?.[hyperKey]) doc.setFillColor(198, 132, 72)
    else doc.setFillColor(47, 107, 85)

    if (barH > 0) {
      doc.rect(bx, plotY + plotH - barH, barW, barH, 'F')
    }
  })

  // Etiquadas de eje X (limitadas para no solapar).
  const maxLabels = Math.max(4, Math.floor(plotW / 14))
  const step = Math.max(1, Math.ceil(list.length / maxLabels))
  doc.setFontSize(7)
  doc.setTextColor(105, 118, 112)
  list.forEach((d, i) => {
    if (i % step !== 0 && i !== list.length - 1) return
    const bx = plotX + i * slot + slot / 2
    doc.text(labelFormatter(d?.[labelKey]), bx, plotY + plotH + 5, { align: 'right', angle: 45 })
  })

  doc.setTextColor(0, 0, 0)
  return y + height
}

function drawEvolutionChart(doc, { data, y, height }) {
  const pageWidth = doc.internal.pageSize.getWidth()
  const width = pageWidth - MARGIN * 2
  y = addPageIfNeeded(doc, y, height + 10)

  const list = Array.isArray(data) ? data : []
  const plotX = MARGIN + 16
  const plotY = y + 8
  const plotW = width - 24
  const plotH = height - 34

  doc.setFillColor(251, 253, 252)
  doc.setDrawColor(220, 231, 226)
  doc.rect(MARGIN, y, width, height, 'FD')

  const yFor = (value) => plotY + plotH - ((value + 5) / 10) * plotH

  // Rejilla horizontal y escala de -5 a +5, con linea neutra en 0.
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(95, 110, 104)
  for (const tick of [-5, -2.5, 0, 2.5, 5]) {
    const gy = yFor(tick)
    if (tick === 0) doc.setDrawColor(170, 180, 175)
    else doc.setDrawColor(224, 233, 229)
    doc.setLineDashPattern(tick === 0 ? [2, 2] : [], 0)
    doc.line(plotX, gy, plotX + plotW, gy)
    doc.setLineDashPattern([], 0)
    doc.text(tick > 0 ? `+${tick}` : String(tick), MARGIN + 3, gy + 2)
  }

  const slot = plotW / Math.max(list.length, 1)
  const xFor = (i) => (list.length === 1 ? plotX + plotW / 2 : plotX + i * slot + slot / 2)

  const series = [
    { key: 'valence', color: [47, 111, 159] },
    { key: 'activation', color: [217, 131, 36] },
  ]

  doc.setLineWidth(0.7)
  for (const s of series) {
    doc.setDrawColor(...s.color)
    doc.setFillColor(...s.color)
    let prev = null
    list.forEach((d, i) => {
      const raw = d?.[s.key]
      if (raw === null || raw === undefined || raw === '') {
        prev = null
        return
      }
      const value = Math.max(-5, Math.min(5, Number(raw)))
      if (!Number.isFinite(value)) {
        prev = null
        return
      }
      const px = xFor(i)
      const py = yFor(value)
      if (prev) doc.line(prev.x, prev.y, px, py)
      doc.circle(px, py, 0.9, 'F')
      prev = { x: px, y: py }
    })
  }
  doc.setLineWidth(0.2)

  // Etiquetas de semana (limitadas para no solapar).
  const maxLabels = Math.max(4, Math.floor(plotW / 14))
  const step = Math.max(1, Math.ceil(list.length / maxLabels))
  doc.setFontSize(7)
  doc.setTextColor(105, 118, 112)
  list.forEach((d, i) => {
    if (i % step !== 0 && i !== list.length - 1) return
    doc.text(shortDateLabel(d?.weekStart), xFor(i), plotY + plotH + 5, { align: 'right', angle: 45 })
  })

  // Leyenda.
  doc.setFontSize(8)
  doc.setTextColor(47, 111, 159)
  doc.text('Valencia (agradable + / desagradable -)', plotX, y + height - 3)
  doc.setTextColor(217, 131, 36)
  doc.text('Activacion (activa + / desactiva -)', plotX + plotW / 2 + 2, y + height - 3)
  doc.setTextColor(0, 0, 0)
  return y + height
}

function drawHourStats(doc, hourStats, y) {
  const pageWidth = doc.internal.pageSize.getWidth()
  const width = pageWidth - MARGIN * 2
  y = addPageIfNeeded(doc, y, 52)

  addSubtitle(doc, 'Franjas horarias del día', y)
  y += 1

  const counts = Array.isArray(hourStats?.counts) ? hourStats.counts : Array(24).fill(0)
  const max = Math.max(1, ...counts)
  const slot = width / 24
  const barW = Math.max(1, slot - 1.2)
  const barMaxH = 16
  const barBottom = y + barMaxH

  counts.forEach((count, hour) => {
    const h = (Number(count) / max) * barMaxH
    doc.setFillColor(47, 107, 85)
    if (h > 0) doc.rect(MARGIN + hour * slot + 0.6, barBottom - h, barW, h, 'F')
    if (hour % 6 === 0) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7)
      doc.setTextColor(105, 118, 112)
      doc.text(`${String(hour).padStart(2, '0')}h`, MARGIN + hour * slot + slot / 2, barBottom + 5, { align: 'center' })
    }
  })

  y = barBottom + 10
  doc.setTextColor(0, 0, 0)
  const mode = hourStats?.mode
  const second = hourStats?.second
  y = addParagraph(doc, `Hora moda: ${mode ? `${String(mode.hour).padStart(2, '0')}:00 (${mode.count} registros)` : 'sin datos'}`, y, { size: 9.5 })
  y = addParagraph(doc, `Segunda hora con más registros: ${second ? `${String(second.hour).padStart(2, '0')}:00 (${second.count})` : 'sin datos'}`, y, { size: 9.5 })
  y = addParagraph(doc, `Sin registros: ${formatMissingRanges(hourStats?.missingHours)}`, y, { size: 9.5 })
  return y
}

function addDiagramPage(doc, { dataUrl, title, subtitle, caption }) {
  doc.addPage()
  let y = MARGIN + 2
  y = addTitle(doc, title, y, 16)
  y = addParagraph(doc, subtitle, y, { size: 10, color: [90, 100, 96] })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  if (!dataUrl) {
    return addParagraph(doc, 'No se pudo renderizar el diagrama.', y, { color: [160, 70, 70] })
  }

  const props = doc.getImageProperties(dataUrl)
  const ratio = props.height / props.width
  const maxW = pageWidth - 16
  const maxH = pageHeight - y - 26
  let drawW = maxW
  let drawH = drawW * ratio
  if (drawH > maxH) {
    drawH = maxH
    drawW = drawH / ratio
  }

  const x = (pageWidth - drawW) / 2
  doc.addImage(dataUrl, 'PNG', x, y, drawW, drawH)
  y += drawH + 7
  return addParagraph(doc, caption, y, { size: 9, color: [110, 120, 115] })
}

function addCellOrParcelDetails(doc, items, sensationsByRecordId, y, { mode }) {
  if (!items || items.length === 0) {
    return addParagraph(doc, 'No hay datos para mostrar.', y, { color: [100, 100, 100] })
  }

  for (const item of items) {
    const isParcel = mode === 'parcel'
    const title = isParcel
      ? `Parcela: ${item.label} (${item.totalCount} registros, ${item.cells.length} casillas)`
      : `Casilla: ${item.label} · ${item.count} registros`

    y = addPageIfNeeded(doc, y, 34)
    y = addSubtitle(doc, title, y)

    const names = (item.names || []).map((n) => `${n.name} (${n.count})`).join(', ')
    y = addParagraph(doc, `Nombres: ${names || '—'}`, y, { indent: 18 })

    const recordIds = item.recordIds || []
    const sensations = []
    for (const rid of recordIds) {
      const list = sensationsByRecordId.get(rid)
      if (list?.length) sensations.push(...list)
    }
    const grouped = groupSensations(sensations)
    if (grouped.length === 0) {
      y = addParagraph(doc, 'Sensaciones corporales: sin datos.', y, { indent: 18, color: [110, 110, 110] })
    } else {
      y = addParagraph(doc, 'Sensaciones corporales:', y, { indent: 18 })
      for (const s of grouped) {
        y = addParagraph(doc, `- ${s.part}: ${s.sensation} (int. ${s.intensity})${s.count > 1 ? ` x${s.count}` : ''}`, y, { indent: 24 })
      }
    }

    const descriptions = item.descriptions || []
    if (descriptions.length === 0) {
      y = addParagraph(doc, 'Descripciones: sin descripción.', y, { indent: 18, color: [110, 110, 110] })
    } else {
      y = addParagraph(doc, 'Descripciones:', y, { indent: 18 })
      for (const d of descriptions) {
        y = addParagraph(doc, `- "${d.text}"${d.count > 1 ? ` (x${d.count})` : ''}`, y, { indent: 24 })
      }
    }

    y += 4
  }

  return y
}

export async function exportDashboardPdf({
  selectionLabel,
  range,
  invertSelection,
  filteredRecords,
  filteredDailySeries,
  weeklySeries,
  weeklyEvolution,
  hourStats,
  dissonances,
}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  let y = MARGIN + 2

  // --- Página 1: cabecera + Panel 1 a tamaño completo ---
  y = addTitle(doc, 'Informe de registros emocionales', y, 17)
  const rangeText = range?.startDateKey && range?.endDateKey
    ? `${range.startDateKey} a ${range.endDateKey}`
    : 'Todo el periodo'
  const metaLines = [
    `Usuario / selección: ${selectionLabel || '—'}`,
    `Periodo analizado: ${rangeText}${invertSelection ? ' (selección invertida)' : ''}`,
    `Fecha de exportación: ${formatDate(new Date())}`,
    `Registros incluidos: ${(filteredRecords || []).length}`,
  ]
  for (const line of metaLines) {
    y = addParagraph(doc, line, y, { size: 10, color: [55, 60, 58], lineHeight: 5.5 })
  }
  y += 3

  y = addTitle(doc, '1. Registros por día', y, 13)
  y = drawBarChart(doc, {
    data: filteredDailySeries,
    y,
    height: 122,
    labelKey: 'date',
    valueKey: 'count',
    labelFormatter: shortDateLabel,
    inactiveKey: 'isInactive',
  })
  y += 6

  y = addTitle(doc, 'Registros por semana', y, 12)
  y = drawBarChart(doc, {
    data: weeklySeries,
    y,
    height: 46,
    labelKey: 'weekStart',
    valueKey: 'count',
    labelFormatter: shortDateLabel,
    average: weeklySeries?.[0]?.average,
    hyperKey: 'isHyperactive',
  })
  y += 6

  y = addTitle(doc, 'Evolucion semanal (valencia y activacion)', y, 12)
  y = drawEvolutionChart(doc, { data: weeklyEvolution, y, height: 64 })
  y += 6

  y = drawHourStats(doc, hourStats, y)

  // --- Datos de cuadrantes del resumen del periodo ---
  const { cells, maxCount } = buildQuadrantCells(filteredRecords || [])
  const parcels = buildParcels(cells, 3)
  const maxParcelCount = parcels.reduce((m, p) => Math.max(m, p.totalCount), 0)

  const allRecordIds = (filteredRecords || []).map((r) => r.id).filter(Boolean)
  let sensationsByRecordId = new Map()
  try {
    const sensations = await fetchBodySensationsByRecordIds(allRecordIds)
    sensationsByRecordId = buildSensationsIndex(sensations)
  } catch (err) {
    console.error('Error cargando sensaciones para PDF:', err)
  }

  const cellItems = cells.map((c) => ({
    ...c,
    label: `${quadrantLabelFromValues(
      c.x > 0 ? 'agradable' : 'desagradable',
      c.y > 0 ? 'activa' : 'desactiva'
    )} · casilla (${c.x > 0 ? '+' : ''}${c.x}, ${c.y > 0 ? '+' : ''}${c.y})`,
  }))

  // --- Página propia: diagrama sin parcelas ---
  let imgSinParcelas = null
  try {
    imgSinParcelas = await renderQuadrantToDataUrl({ cells, maxCount, parcels, maxParcelCount, parcelMode: false })
  } catch (err) {
    console.error('Error renderizando cuadrante sin parcelas:', err)
  }
  addDiagramPage(doc, {
    dataUrl: imgSinParcelas,
    title: '2. Diagrama de cuadrantes (sin parcelas)',
    subtitle: 'Color según el número de registros por casilla. * indica varios nombres en la casilla.',
    caption: 'Resumen del periodo seleccionado en la barra de tiempo.',
  })

  // --- Detalle legible por casilla ---
  y = MARGIN + 2
  doc.addPage()
  y = addTitle(doc, 'Detalle por casilla (sin parcelas)', y, 15)
  y = addCellOrParcelDetails(doc, cellItems, sensationsByRecordId, y, { mode: 'cell' })

  // --- Página propia: diagrama con parcelas ---
  let imgConParcelas = null
  try {
    imgConParcelas = await renderQuadrantToDataUrl({ cells, maxCount, parcels, maxParcelCount, parcelMode: true })
  } catch (err) {
    console.error('Error renderizando cuadrante con parcelas:', err)
  }
  addDiagramPage(doc, {
    dataUrl: imgConParcelas,
    title: '3. Diagrama de cuadrantes (con parcelas)',
    subtitle: 'Casillas vecinas con nombres similares se muestran como una única parcela.',
    caption: 'Mismo periodo y selección que el diagrama anterior.',
  })

  // --- Detalle legible por parcela ---
  y = MARGIN + 2
  doc.addPage()
  y = addTitle(doc, 'Detalle por parcela', y, 15)
  const parcelItems = parcels.map((p) => ({ ...p }))
  y = addCellOrParcelDetails(doc, parcelItems, sensationsByRecordId, y, { mode: 'parcel' })

  // --- Disonancias confirmadas ---
  y = addTitle(doc, '4. Disonancias confirmadas (RULER)', y, 15)
  const confirmed = Array.isArray(dissonances) ? dissonances : []
  if (confirmed.length === 0) {
    y = addParagraph(doc, 'No hay disonancias confirmadas.', y, { color: [100, 100, 100] })
  } else {
    for (const d of confirmed) {
      y = addPageIfNeeded(doc, y, 16)
      const line = `- "${d.feeling_word}" | Usuario: ${quadrantLabelFromValues(d.user_valence, d.user_activation)} | RULER esperado: ${quadrantLabelFromValues(d.expected_valence, d.expected_activation)} | Tipo: ${d.detection_type === 'missing_in_dictionary' ? 'no estaba en diccionario' : 'cuadrante distinto'} | ${formatDate(d.created_at)}`
      y = addParagraph(doc, line, y, { indent: 18 })
    }
  }

  // --- Divisiones ---
  y = addTitle(doc, '5. Divisiones', y, 15)
  const divisions = buildDivisions(filteredRecords || [])
  if (divisions.length === 0) {
    y = addParagraph(doc, 'No se han detectado divisiones.', y, { color: [100, 100, 100] })
  } else {
    for (const d of divisions) {
      y = addParagraph(doc, `- ${d.name} (${d.totalCount} registros, ${d.locationCount} ubicaciones)`, y, { indent: 18 })
      for (const loc of d.locations) {
        y = addParagraph(doc, `  · ${loc.quadrant} — valencia ${loc.valence} ${loc.valenceIntensity}, activación ${loc.activation} ${loc.activationIntensity} (${loc.count})`, y, { indent: 24 })
      }
    }
  }

  // --- Solapamientos ---
  y = addTitle(doc, '6. Solapamientos', y, 15)
  const overlaps = buildOverlaps(filteredRecords || [])
  if (overlaps.length === 0) {
    y = addParagraph(doc, 'No se han detectado solapamientos.', y, { color: [100, 100, 100] })
  } else {
    for (const o of overlaps) {
      y = addParagraph(doc, `- ${o.label} (${o.totalCount} registros, ${o.nameCount} nombres) — ${o.quadrant}`, y, { indent: 18 })
      y = addParagraph(doc, `  Nombres: ${o.names.map((n) => `${n.name} (${n.count})`).join(', ')}`, y, { indent: 24 })
    }
  }

  // Pie de página en todas las hojas.
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(120, 120, 120)
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - MARGIN, doc.internal.pageSize.getHeight() - 8, { align: 'right' })
    doc.setTextColor(0, 0, 0)
  }

  const name = safeFileName(selectionLabel || 'informe')
  const datePart = new Date().toISOString().slice(0, 10)
  doc.save(`informe_emocional_${name}_${datePart}.pdf`)
}


async function renderSideSection(doc, side, { label, range, invertSelection }) {
  let y = MARGIN + 2
  doc.addPage()
  y = addTitle(doc, `Comparacion ${label}`, y, 16)
  const rangeText = range?.startDateKey && range?.endDateKey
    ? `${range.startDateKey} a ${range.endDateKey}`
    : 'Todo el periodo'
  const metaLines = [
    `Lado: ${label}`,
    `Usuario / seleccion: ${side.selectionLabel || '-'}`,
    `Periodo analizado: ${rangeText}${invertSelection ? ' (seleccion invertida)' : ''}`,
    `Registros incluidos: ${(side.filteredRecords || []).length}`,
  ]
  for (const line of metaLines) {
    y = addParagraph(doc, line, y, { size: 10, color: [55, 60, 58], lineHeight: 5.5 })
  }
  y += 3

  y = addTitle(doc, '1. Registros por dia', y, 13)
  y = drawBarChart(doc, {
    data: side.filteredDailySeries,
    y,
    height: 96,
    labelKey: 'date',
    valueKey: 'count',
    labelFormatter: shortDateLabel,
    inactiveKey: 'isInactive',
  })
  y += 5

  y = addTitle(doc, 'Registros por semana', y, 12)
  y = drawBarChart(doc, {
    data: side.weeklySeries,
    y,
    height: 42,
    labelKey: 'weekStart',
    valueKey: 'count',
    labelFormatter: shortDateLabel,
    average: side.weeklySeries?.[0]?.average,
    hyperKey: 'isHyperactive',
  })
  y += 5

  y = addTitle(doc, 'Evolucion semanal (valencia y activacion)', y, 12)
  y = drawEvolutionChart(doc, { data: side.weeklyEvolution, y, height: 56 })
  y += 5

  y = drawHourStats(doc, side.hourStats, y)

  const { cells, maxCount } = buildQuadrantCells(side.filteredRecords || [])
  const parcels = buildParcels(cells, 3)
  const maxParcelCount = parcels.reduce((m, p) => Math.max(m, p.totalCount), 0)
  const allRecordIds = (side.filteredRecords || []).map((r) => r.id).filter(Boolean)
  let sensationsByRecordId = new Map()
  try {
    const sensations = await fetchBodySensationsByRecordIds(allRecordIds)
    sensationsByRecordId = buildSensationsIndex(sensations)
  } catch (err) {
    console.error('Error cargando sensaciones para PDF:', err)
  }

  const cellItems = cells.map((c) => ({
    ...c,
    label: `${quadrantLabelFromValues(
      c.x > 0 ? 'agradable' : 'desagradable',
      c.y > 0 ? 'activa' : 'desactiva'
    )} · casilla (${c.x > 0 ? '+' : ''}${c.x}, ${c.y > 0 ? '+' : ''}${c.y})`,
  }))

  let imgSinParcelas = null
  try {
    imgSinParcelas = await renderQuadrantToDataUrl({ cells, maxCount, parcels, maxParcelCount, parcelMode: false })
  } catch (err) {
    console.error('Error renderizando cuadrante sin parcelas:', err)
  }
  addDiagramPage(doc, {
    dataUrl: imgSinParcelas,
    title: `2. ${label} - Diagrama de cuadrantes (sin parcelas)`,
    subtitle: 'Color segun el numero de registros por casilla. * indica varios nombres en la casilla.',
    caption: `Comparacion lado ${label}.`,
  })

  y = MARGIN + 2
  doc.addPage()
  y = addTitle(doc, `Detalle por casilla (sin parcelas) · ${label}`, y, 15)
  y = addCellOrParcelDetails(doc, cellItems, sensationsByRecordId, y, { mode: 'cell' })

  let imgConParcelas = null
  try {
    imgConParcelas = await renderQuadrantToDataUrl({ cells, maxCount, parcels, maxParcelCount, parcelMode: true })
  } catch (err) {
    console.error('Error renderizando cuadrante con parcelas:', err)
  }
  addDiagramPage(doc, {
    dataUrl: imgConParcelas,
    title: `3. ${label} - Diagrama de cuadrantes (con parcelas)`,
    subtitle: 'Casillas vecinas con nombres similares se muestran como una unica parcela.',
    caption: `Comparacion lado ${label}.`,
  })

  y = MARGIN + 2
  doc.addPage()
  y = addTitle(doc, `Detalle por parcela · ${label}`, y, 15)
  y = addCellOrParcelDetails(doc, parcels.map((p) => ({ ...p })), sensationsByRecordId, y, { mode: 'parcel' })

  y = addTitle(doc, `4. ${label} - Disonancias confirmadas (RULER)`, y, 15)
  const confirmed = Array.isArray(side.dissonances) ? side.dissonances : []
  if (confirmed.length === 0) {
    y = addParagraph(doc, 'No hay disonancias confirmadas.', y, { color: [100, 100, 100] })
  } else {
    for (const d of confirmed) {
      y = addPageIfNeeded(doc, y, 16)
      const line = `- "${d.feeling_word}" | Usuario: ${quadrantLabelFromValues(d.user_valence, d.user_activation)} | RULER esperado: ${quadrantLabelFromValues(d.expected_valence, d.expected_activation)} | Tipo: ${d.detection_type === 'missing_in_dictionary' ? 'no estaba en diccionario' : 'cuadrante distinto'} | ${formatDate(d.created_at)}`
      y = addParagraph(doc, line, y, { indent: 18 })
    }
  }

  y = addTitle(doc, `5. ${label} - Divisiones`, y, 15)
  const divisions = buildDivisions(side.filteredRecords || [])
  if (divisions.length === 0) {
    y = addParagraph(doc, 'No se han detectado divisiones.', y, { color: [100, 100, 100] })
  } else {
    for (const d of divisions) {
      y = addParagraph(doc, `- ${d.name} (${d.totalCount} registros, ${d.locationCount} ubicaciones)`, y, { indent: 18 })
      for (const loc of d.locations) {
        y = addParagraph(doc, `  · ${loc.quadrant} - valencia ${loc.valence} ${loc.valenceIntensity}, activacion ${loc.activation} ${loc.activationIntensity} (${loc.count})`, y, { indent: 24 })
      }
    }
  }

  y = addTitle(doc, `6. ${label} - Solapamientos`, y, 15)
  const overlaps = buildOverlaps(side.filteredRecords || [])
  if (overlaps.length === 0) {
    y = addParagraph(doc, 'No se han detectado solapamientos.', y, { color: [100, 100, 100] })
  } else {
    for (const o of overlaps) {
      y = addParagraph(doc, `- ${o.label} (${o.totalCount} registros, ${o.nameCount} nombres) - ${o.quadrant}`, y, { indent: 18 })
      y = addParagraph(doc, `  Nombres: ${o.names.map((n) => `${n.name} (${n.count})`).join(', ')}`, y, { indent: 24 })
    }
  }
}

export async function exportDashboardComparisonPdf({ range, invertSelection, labelA, labelB, sideA, sideB }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  let y = MARGIN + 2

  y = addTitle(doc, 'Informe comparativo de registros emocionales', y, 17)
  const rangeText = range?.startDateKey && range?.endDateKey
    ? `${range.startDateKey} a ${range.endDateKey}`
    : 'Todo el periodo'
  const metaLines = [
    'Comparacion: A vs B',
    `A: ${labelA || '-'}`,
    `B: ${labelB || '-'}`,
    `Periodo analizado (comun): ${rangeText}${invertSelection ? ' (seleccion invertida)' : ''}`,
    `Fecha de exportacion: ${formatDate(new Date())}`,
  ]
  for (const line of metaLines) {
    y = addParagraph(doc, line, y, { size: 10, color: [55, 60, 58], lineHeight: 5.5 })
  }

  y += 4
  y = addTitle(doc, 'Resumen comparativo', y, 14)
  const rows = [
    ['Registros', String(sideA.filteredRecords?.length || 0), String(sideB.filteredRecords?.length || 0)],
    ['Disonancias confirmadas (rango)', String(sideA.panel3Stats?.confirmedInRange?.length || 0), String(sideB.panel3Stats?.confirmedInRange?.length || 0)],
    ['Pendientes', String(sideA.panel3Stats?.pending?.length || 0), String(sideB.panel3Stats?.pending?.length || 0)],
    ['Divisiones', String(sideA.panel3Stats?.divisions?.length || 0), String(sideB.panel3Stats?.divisions?.length || 0)],
    ['Solapamientos', String(sideA.panel3Stats?.overlaps?.length || 0), String(sideB.panel3Stats?.overlaps?.length || 0)],
  ]
  y = addParagraph(doc, 'Metrica | A | B', y, { size: 9.5, color: [90, 100, 96] })
  for (const [name, a, b] of rows) {
    y = addParagraph(doc, `${name}: ${a}  /  ${b}`, y, { indent: 18, size: 10 })
  }

  await renderSideSection(doc, sideA, { label: `A · ${labelA}`, range, invertSelection })
  await renderSideSection(doc, sideB, { label: `B · ${labelB}`, range, invertSelection })

  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(120, 120, 120)
    doc.text(`Pagina ${i} de ${pageCount}`, pageWidth - MARGIN, doc.internal.pageSize.getHeight() - 8, { align: 'right' })
    doc.setTextColor(0, 0, 0)
  }

  const name = safeFileName(`comparacion_${labelA || 'A'}_vs_${labelB || 'B'}`)
  const datePart = new Date().toISOString().slice(0, 10)
  doc.save(`informe_emocional_${name}_${datePart}.pdf`)
}
