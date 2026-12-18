import { jsPDF } from 'jspdf'
import html2canvas from 'html2canvas'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import QuadrantChart from '../components/dashboard/QuadrantChart'
import { buildQuadrantCells, buildParcels } from './quadrantData'
import { buildDivisions, buildOverlaps } from './panel3Data'
import { fetchBodySensationsByRecordIds } from './dashboardQueries'
import { quadrantLabelFromValues } from './rulerDictionary'

function formatDate(value) {
  if (!value) return '—'
  try {
    return new Date(value).toLocaleString()
  } catch {
    return String(value)
  }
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

async function captureElementToImage(element) {
  if (!element) return null
  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: '#ffffff',
    useCORS: true,
    logging: false,
    windowWidth: element.scrollWidth,
  })
  return canvas.toDataURL('image/png')
}

async function svgMarkupToPngDataUrl(svgMarkup, width = 1200, height = 1200) {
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
  // renderToStaticMarkup renders the wrapper div; extract the <svg ...</svg>
  const match = markup.match(/<svg[\s\S]*<\/svg>/)
  const svg = match ? match[0] : markup
  // ajustar height para que no se corte (SVG_HEIGHT=584, SVG_WIDTH=568)
  return svgMarkupToPngDataUrl(svg, 1136, 1168)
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

function addPageIfNeeded(doc, y, needed = 20) {
  const pageHeight = doc.internal.pageSize.getHeight()
  const bottom = pageHeight - 18
  if (y + needed > bottom) {
    doc.addPage()
    return 18
  }
  return y
}

function addTitle(doc, text, y) {
  y = addPageIfNeeded(doc, y, 14)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text(text, 14, y)
  return y + 7
}

function addSubtitle(doc, text, y) {
  y = addPageIfNeeded(doc, y, 10)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text(text, 14, y)
  return y + 5
}

function addParagraph(doc, text, y, opts = {}) {
  const { indent = 14, size = 9, color = [40, 40, 40], maxWidth } = opts
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(size)
  doc.setTextColor(...color)
  const width = maxWidth || (doc.internal.pageSize.getWidth() - indent - 14)
  const lines = doc.splitTextToSize(String(text || ''), width)
  for (const line of lines) {
    y = addPageIfNeeded(doc, y, 5)
    doc.text(line, indent, y)
    y += 4.5
  }
  doc.setTextColor(0, 0, 0)
  return y
}

function addImage(doc, dataUrl, y, maxWidthMm = 180) {
  if (!dataUrl) return y
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 14
  const usableWidth = Math.min(maxWidthMm, pageWidth - margin * 2)

  // Calcular alto manteniendo proporción
  const imgProps = doc.getImageProperties(dataUrl)
  const ratio = imgProps.height / imgProps.width
  let drawWidth = usableWidth
  let drawHeight = drawWidth * ratio

  const maxHeight = pageHeight - 30
  if (drawHeight > maxHeight) {
    drawHeight = maxHeight
    drawWidth = drawHeight / ratio
  }

  y = addPageIfNeeded(doc, y, drawHeight + 10)
  // Si aun así no cabe (página nueva), recalcular
  if (y + drawHeight > pageHeight - 10) {
    doc.addPage()
    y = 18
  }
  doc.addImage(dataUrl, 'PNG', margin, y, drawWidth, drawHeight)
  return y + drawHeight + 6
}

function addCellOrParcelDetails(doc, items, sensationsByRecordId, y, { mode }) {
  if (!items || items.length === 0) {
    return addParagraph(doc, 'No hay datos para mostrar.', y, { color: [90, 90, 90] })
  }

  for (const item of items) {
    const isParcel = mode === 'parcel'
    const title = isParcel
      ? `Parcela: ${item.label} (${item.totalCount} registros, ${item.cells.length} casillas)`
      : `Casilla: ${item.label} (x=${item.x > 0 ? '+' : ''}${item.x}, y=${item.y > 0 ? '+' : ''}${item.y}) · ${item.count} registros`

    y = addSubtitle(doc, title, y)

    const names = (item.names || []).map((n) => `${n.name} (${n.count})`).join(', ')
    y = addParagraph(doc, `Nombres: ${names || '—'}`, y, { indent: 16 })

    // Sensaciones
    const recordIds = item.recordIds || []
    const sensations = []
    for (const rid of recordIds) {
      const list = sensationsByRecordId.get(rid)
      if (list?.length) sensations.push(...list)
    }
    const grouped = groupSensations(sensations)
    if (grouped.length === 0) {
      y = addParagraph(doc, 'Sensaciones corporales: sin datos.', y, { indent: 16, color: [90, 90, 90] })
    } else {
      y = addParagraph(doc, 'Sensaciones corporales:', y, { indent: 16 })
      for (const s of grouped) {
        y = addParagraph(doc, `- ${s.part}: ${s.sensation} (int. ${s.intensity})${s.count > 1 ? ` x${s.count}` : ''}`, y, { indent: 20 })
      }
    }

    // Descripciones
    const descriptions = item.descriptions || []
    if (descriptions.length === 0) {
      y = addParagraph(doc, 'Descripciones: sin descripción.', y, { indent: 16, color: [90, 90, 90] })
    } else {
      y = addParagraph(doc, 'Descripciones:', y, { indent: 16 })
      for (const d of descriptions) {
        y = addParagraph(doc, `- "${d.text}"${d.count > 1 ? ` (x${d.count})` : ''}`, y, { indent: 20 })
      }
    }

    y += 2
  }

  return y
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

export async function exportDashboardPdf({
  panel1Element,
  selectionLabel,
  range,
  invertSelection,
  filteredRecords,
  dissonances,
}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  let y = 18

  // 1. Cabecera
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text('Informe de registros emocionales', 14, y)
  y += 8

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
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
    y = addParagraph(doc, line, y, { size: 10, color: [50, 50, 50] })
  }
  y += 2

  // 2. Panel 1
  y = addTitle(doc, '1. Histograma del periodo (Panel 1)', y)
  if (panel1Element) {
    try {
      const img = await captureElementToImage(panel1Element)
      y = addImage(doc, img, y, pageWidth - 28)
    } catch (err) {
      console.error('Error capturando panel 1:', err)
      y = addParagraph(doc, 'No se pudo capturar el gráfico del Panel 1.', y, { color: [150, 60, 60] })
    }
  } else {
    y = addParagraph(doc, 'No hay panel 1 disponible para capturar.', y)
  }

  // Preparar datos de cuadrantes (resumen del periodo seleccionado)
  const { cells, maxCount } = buildQuadrantCells(filteredRecords || [])
  const parcels = buildParcels(cells, 3)
  const maxParcelCount = parcels.reduce((m, p) => Math.max(m, p.totalCount), 0)

  // Sensaciones para todas las celdas del periodo
  const allRecordIds = (filteredRecords || []).map((r) => r.id).filter(Boolean)
  let sensationsByRecordId = new Map()
  try {
    const sensations = await fetchBodySensationsByRecordIds(allRecordIds)
    sensationsByRecordId = buildSensationsIndex(sensations)
  } catch (err) {
    console.error('Error cargando sensaciones para PDF:', err)
  }

  // Enriquecer celdas con label cuadrante
  const cellItems = cells.map((c) => ({
    ...c,
    label: quadrantLabelFromValues(
      c.x > 0 ? 'agradable' : 'desagradable',
      c.y > 0 ? 'activa' : 'desactiva'
    ) + ` / casilla (${c.x > 0 ? '+' : ''}${c.x}, ${c.y > 0 ? '+' : ''}${c.y})`,
  }))

  // 3. Diagrama sin parcelas
  y = addTitle(doc, '2. Diagrama de cuadrantes (sin parcelas)', y)
  try {
    const img = await renderQuadrantToDataUrl({ cells, maxCount, parcels, maxParcelCount, parcelMode: false })
    y = addImage(doc, img, y, 170)
  } catch (err) {
    console.error('Error renderizando cuadrante sin parcelas:', err)
    y = addParagraph(doc, 'No se pudo renderizar el diagrama de cuadrantes.', y, { color: [150, 60, 60] })
  }

  y = addSubtitle(doc, 'Detalle por casilla (sin parcelas)', y)
  y = addCellOrParcelDetails(doc, cellItems, sensationsByRecordId, y, { mode: 'cell' })

  // 4. Diagrama con parcelas
  y = addTitle(doc, '3. Diagrama de cuadrantes (con parcelas)', y)
  try {
    const img = await renderQuadrantToDataUrl({ cells, maxCount, parcels, maxParcelCount, parcelMode: true })
    y = addImage(doc, img, y, 170)
  } catch (err) {
    console.error('Error renderizando cuadrante con parcelas:', err)
    y = addParagraph(doc, 'No se pudo renderizar el diagrama de parcelas.', y, { color: [150, 60, 60] })
  }

  y = addSubtitle(doc, 'Detalle por parcela', y)
  const parcelItems = parcels.map((p) => ({
    ...p,
    label: p.label,
  }))
  y = addCellOrParcelDetails(doc, parcelItems, sensationsByRecordId, y, { mode: 'parcel' })

  // 5. Disonancias confirmadas
  y = addTitle(doc, '4. Disonancias confirmadas (RULER)', y)
  const confirmed = Array.isArray(dissonances) ? dissonances : []
  if (confirmed.length === 0) {
    y = addParagraph(doc, 'No hay disonancias confirmadas.', y, { color: [90, 90, 90] })
  } else {
    for (const d of confirmed) {
      y = addPageIfNeeded(doc, y, 12)
      const line = `- "${d.feeling_word}" | Usuario: ${quadrantLabelFromValues(d.user_valence, d.user_activation)} | RULER esperado: ${quadrantLabelFromValues(d.expected_valence, d.expected_activation)} | Tipo: ${d.detection_type === 'missing_in_dictionary' ? 'no estaba en diccionario' : 'cuadrante distinto'} | ${formatDate(d.created_at)}`
      y = addParagraph(doc, line, y, { indent: 16 })
    }
  }

  // 6. Divisiones
  y = addTitle(doc, '5. Divisiones', y)
  const divisions = buildDivisions(filteredRecords || [])
  if (divisions.length === 0) {
    y = addParagraph(doc, 'No se han detectado divisiones.', y, { color: [90, 90, 90] })
  } else {
    for (const d of divisions) {
      y = addParagraph(doc, `- ${d.name} (${d.totalCount} registros, ${d.locationCount} ubicaciones)`, y, { indent: 16 })
      for (const loc of d.locations) {
        y = addParagraph(doc, `  · ${loc.quadrant} — valencia ${loc.valence} ${loc.valenceIntensity}, activación ${loc.activation} ${loc.activationIntensity} (${loc.count})`, y, { indent: 20 })
      }
    }
  }

  // 7. Solapamientos
  y = addTitle(doc, '6. Solapamientos', y)
  const overlaps = buildOverlaps(filteredRecords || [])
  if (overlaps.length === 0) {
    y = addParagraph(doc, 'No se han detectado solapamientos.', y, { color: [90, 90, 90] })
  } else {
    for (const o of overlaps) {
      y = addParagraph(doc, `- ${o.label} (${o.totalCount} registros, ${o.nameCount} nombres) — ${o.quadrant}`, y, { indent: 16 })
      y = addParagraph(doc, `  Nombres: ${o.names.map((n) => `${n.name} (${n.count})`).join(', ')}`, y, { indent: 20 })
    }
  }

  // Pie de página
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(120, 120, 120)
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - 14, doc.internal.pageSize.getHeight() - 8, { align: 'right' })
    doc.setTextColor(0, 0, 0)
  }

  const name = safeFileName(selectionLabel || 'informe')
  const datePart = new Date().toISOString().slice(0, 10)
  doc.save(`informe_emocional_${name}_${datePart}.pdf`)
}
