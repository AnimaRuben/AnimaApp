import { downloadZip } from 'client-zip'
import { fetchBodySensationsByRecordIds } from './dashboardQueries'

const RECORD_COLUMNS = [
  'id',
  'user_id',
  'created_at',
  'valence',
  'valence_intensity',
  'activation',
  'activation_intensity',
  'feeling_word',
  'description',
]

const SENSATION_COLUMNS = ['id', 'record_id', 'body_part', 'sensation', 'intensity']

function pad2(value) {
  return String(value).padStart(2, '0')
}

function todayKey() {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

function safeFileName(text) {
  return String(text || 'export')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 60) || 'export'
}

function baseName(selectionLabel) {
  const label = String(selectionLabel || '').trim()
  if (!label) return 'registros'
  if (label.toLowerCase() === 'todos los usuarios') return 'registros_todos_los_usuarios'
  if (label.toLowerCase().startsWith('grupo:')) return `registros_grupo_${safeFileName(label.slice(6))}`
  return `registros_${safeFileName(label)}`
}

function buildFileName(selectionLabel, suffix, extension) {
  return `${baseName(selectionLabel)}_${todayKey()}_${suffix}.${extension}`
}

function escapeCsvValue(value) {
  if (value === null || value === undefined) return ''
  const stringValue = Array.isArray(value) || (value && typeof value === 'object')
    ? JSON.stringify(value)
    : String(value)
  if (/[",\n\r]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`
  }
  return stringValue
}

function toCsv(rows, columns) {
  const header = columns.join(',')
  const lines = (rows || []).map((row) => columns.map((col) => escapeCsvValue(row?.[col])).join(','))
  // BOM UTF-8 para acentos + directiva `sep=,` como primera línea: obliga a Excel
  // a usar coma como separador aunque la configuración regional de Windows use ;.
  return `\uFEFFsep=,\r\n${[header, ...lines].join('\r\n')}`
}

function downloadBlob(content, mimeType, filename) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  // Revocar después de un margen para no cortar la descarga en curso.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

function pickColumns(rows, columns) {
  return (rows || []).map((row) => {
    const out = {}
    for (const col of columns) out[col] = row?.[col] ?? ''
    return out
  })
}

function formatRange(range, invertSelection) {
  return {
    startDateKey: range?.startDateKey || null,
    endDateKey: range?.endDateKey || null,
    inverted: Boolean(invertSelection),
  }
}

function getGroupUserIds(selection) {
  if (selection?.type === 'group' && Array.isArray(selection.userIds)) return selection.userIds
  return []
}

function flattenAlerts(panelLabel, alerts) {
  return (Array.isArray(alerts) ? alerts : []).map((alert) => ({
    panel: panelLabel,
    title: alert?.title || '',
    description: alert?.description || '',
    insufficient_data: Boolean(alert?.insufficientData),
  }))
}

function mapDissonances(dissonances) {
  return (Array.isArray(dissonances) ? dissonances : []).map((d) => ({
    record_id: d?.record_id || '',
    user_id: d?.user_id || '',
    feeling_word: d?.feeling_word || '',
    user_valence: d?.user_valence || '',
    user_activation: d?.user_activation || '',
    expected_valence: d?.expected_valence || '',
    expected_activation: d?.expected_activation || '',
    detection_type: d?.detection_type || '',
    created_at: d?.created_at || '',
  }))
}

function mapDivisions(divisions) {
  return (Array.isArray(divisions) ? divisions : []).map((d) => ({
    name: d?.name || '',
    total_count: d?.totalCount ?? 0,
    location_count: d?.locationCount ?? 0,
    locations: (d?.locations || []).map((loc) => ({
      quadrant: loc?.quadrant || '',
      valence: loc?.valence || '',
      activation: loc?.activation || '',
      valence_intensity: loc?.valenceIntensity ?? '',
      activation_intensity: loc?.activationIntensity ?? '',
      count: loc?.count ?? 0,
    })),
  }))
}

function mapOverlaps(overlaps) {
  return (Array.isArray(overlaps) ? overlaps : []).map((o) => ({
    cell_label: o?.label || '',
    quadrant: o?.quadrant || '',
    x: o?.x ?? '',
    y: o?.y ?? '',
    total_count: o?.totalCount ?? 0,
    name_count: o?.nameCount ?? 0,
    names: (o?.names || []).map((n) => ({ name: n?.name || '', count: n?.count ?? 0 })),
  }))
}

async function buildExportData({
  selectionLabel,
  selection,
  profiles,
  range,
  invertSelection,
  filteredRecords,
  panel1Alerts,
  panel2Alerts,
  panel3Alerts,
  panel3Stats,
}) {
  const records = pickColumns(filteredRecords, RECORD_COLUMNS)
  const recordIds = records.map((r) => r.id).filter(Boolean)
  const bodySensationsRaw = await fetchBodySensationsByRecordIds(recordIds)
  const bodySensations = pickColumns(bodySensationsRaw, SENSATION_COLUMNS)

  const alerts = [
    ...flattenAlerts('Panel 1 - Línea de registros', panel1Alerts),
    ...flattenAlerts('Panel 2 - Diagrama de cuadrantes', panel2Alerts),
    ...flattenAlerts('Panel 3 - Disonancias, divisiones y solapamientos', panel3Alerts),
  ]

  const dissonances = mapDissonances(panel3Stats?.confirmedInRange)
  const divisions = mapDivisions(panel3Stats?.divisions)
  const overlaps = mapOverlaps(panel3Stats?.overlaps)

  const profileMap = new Map((profiles || []).map((p) => [p.id, p.email || p.id]))
  const userIds = [...new Set(records.map((r) => r.user_id).filter(Boolean))]

  return {
    exported_at: new Date().toISOString(),
    selection: {
      label: selectionLabel || 'Todos los usuarios',
      type: selection?.type || 'all',
      user_ids: selection?.type === 'user' && selection?.userId
        ? [selection.userId]
        : selection?.type === 'group'
          ? getGroupUserIds(selection)
          : userIds,
      users: userIds.map((id) => ({ id, email: profileMap.get(id) || '' })),
    },
    range: formatRange(range, invertSelection),
    records,
    body_sensations: bodySensations,
    alerts,
    dissonances,
    divisions,
    overlaps,
  }
}

export async function exportDashboardJson(params) {
  const data = await buildExportData(params)
  const json = JSON.stringify(data, null, 2)
  downloadBlob(json, 'application/json;charset=utf-8', buildFileName(params.selectionLabel, 'datos', 'json'))
}

export async function exportDashboardCsv(params) {
  const data = await buildExportData(params)

  const files = [
    {
      suffix: 'registros',
      columns: RECORD_COLUMNS,
      rows: data.records,
    },
    {
      suffix: 'sensaciones_corporales',
      columns: SENSATION_COLUMNS,
      rows: data.body_sensations,
    },
    {
      suffix: 'alertas',
      columns: ['panel', 'title', 'description', 'insufficient_data'],
      rows: data.alerts,
    },
    {
      suffix: 'disonancias_confirmadas',
      columns: [
        'record_id',
        'user_id',
        'feeling_word',
        'user_valence',
        'user_activation',
        'expected_valence',
        'expected_activation',
        'detection_type',
        'created_at',
      ],
      rows: data.dissonances,
    },
    {
      suffix: 'divisiones',
      columns: ['name', 'total_count', 'location_count', 'locations'],
      rows: data.divisions.map((d) => ({ ...d, locations: JSON.stringify(d.locations) })),
    },
    {
      suffix: 'solapamientos',
      columns: ['cell_label', 'quadrant', 'x', 'y', 'total_count', 'name_count', 'names'],
      rows: data.overlaps.map((o) => ({ ...o, names: JSON.stringify(o.names) })),
    },
  ]

  // Un único ZIP evita el bloqueo de descargas múltiples (p. ej. Brave).
  const zipBlob = await downloadZip(
    files.map((file) => ({
      name: buildFileName(params.selectionLabel, file.suffix, 'csv'),
      input: toCsv(file.rows, file.columns),
    }))
  ).blob()

  downloadBlob(zipBlob, 'application/zip', buildFileName(params.selectionLabel, 'datos', 'zip'))
}


function withSide(side, sideLabel, rows) {
  return (rows || []).map((row) => ({ comparison_side: side, comparison_label: sideLabel, ...row }))
}

export async function exportDashboardComparisonJson({ range, invertSelection, profiles, labelA, labelB, sideA, sideB }) {
  const [a, b] = await Promise.all([
    buildExportData({
      selectionLabel: sideA.selectionLabel,
      selection: sideA.selection,
      profiles,
      range,
      invertSelection,
      filteredRecords: sideA.filteredRecords,
      panel1Alerts: sideA.panel1Alerts,
      panel2Alerts: sideA.panel2Alerts,
      panel3Alerts: sideA.panel3Alerts,
      panel3Stats: sideA.panel3Stats,
    }),
    buildExportData({
      selectionLabel: sideB.selectionLabel,
      selection: sideB.selection,
      profiles,
      range,
      invertSelection,
      filteredRecords: sideB.filteredRecords,
      panel1Alerts: sideB.panel1Alerts,
      panel2Alerts: sideB.panel2Alerts,
      panel3Alerts: sideB.panel3Alerts,
      panel3Stats: sideB.panel3Stats,
    }),
  ])

  const data = {
    exported_at: new Date().toISOString(),
    mode: 'comparison',
    range: formatRange(range, invertSelection),
    a: { label: labelA, ...a },
    b: { label: labelB, ...b },
  }
  const json = JSON.stringify(data, null, 2)
  downloadBlob(json, 'application/json;charset=utf-8', buildFileName(`comparacion_${labelA}_vs_${labelB}`, 'datos', 'json'))
}

export async function exportDashboardComparisonCsv({ range, invertSelection, profiles, labelA, labelB, sideA, sideB }) {
  const [a, b] = await Promise.all([
    buildExportData({
      selectionLabel: sideA.selectionLabel,
      selection: sideA.selection,
      profiles,
      range,
      invertSelection,
      filteredRecords: sideA.filteredRecords,
      panel1Alerts: sideA.panel1Alerts,
      panel2Alerts: sideA.panel2Alerts,
      panel3Alerts: sideA.panel3Alerts,
      panel3Stats: sideA.panel3Stats,
    }),
    buildExportData({
      selectionLabel: sideB.selectionLabel,
      selection: sideB.selection,
      profiles,
      range,
      invertSelection,
      filteredRecords: sideB.filteredRecords,
      panel1Alerts: sideB.panel1Alerts,
      panel2Alerts: sideB.panel2Alerts,
      panel3Alerts: sideB.panel3Alerts,
      panel3Stats: sideB.panel3Stats,
    }),
  ])

  const files = [
    {
      suffix: 'registros',
      columns: ['comparison_side', 'comparison_label', ...RECORD_COLUMNS],
      rows: [...withSide('A', labelA, a.records), ...withSide('B', labelB, b.records)],
    },
    {
      suffix: 'sensaciones_corporales',
      columns: ['comparison_side', 'comparison_label', ...SENSATION_COLUMNS],
      rows: [...withSide('A', labelA, a.body_sensations), ...withSide('B', labelB, b.body_sensations)],
    },
    {
      suffix: 'alertas',
      columns: ['comparison_side', 'comparison_label', 'panel', 'title', 'description', 'insufficient_data'],
      rows: [...withSide('A', labelA, a.alerts), ...withSide('B', labelB, b.alerts)],
    },
    {
      suffix: 'disonancias_confirmadas',
      columns: ['comparison_side', 'comparison_label', 'record_id', 'user_id', 'feeling_word', 'user_valence', 'user_activation', 'expected_valence', 'expected_activation', 'detection_type', 'created_at'],
      rows: [...withSide('A', labelA, a.dissonances), ...withSide('B', labelB, b.dissonances)],
    },
    {
      suffix: 'divisiones',
      columns: ['comparison_side', 'comparison_label', 'name', 'total_count', 'location_count', 'locations'],
      rows: [
        ...withSide('A', labelA, a.divisions.map((d) => ({ ...d, locations: JSON.stringify(d.locations) }))),
        ...withSide('B', labelB, b.divisions.map((d) => ({ ...d, locations: JSON.stringify(d.locations) }))),
      ],
    },
    {
      suffix: 'solapamientos',
      columns: ['comparison_side', 'comparison_label', 'cell_label', 'quadrant', 'x', 'y', 'total_count', 'name_count', 'names'],
      rows: [
        ...withSide('A', labelA, a.overlaps.map((o) => ({ ...o, names: JSON.stringify(o.names) }))),
        ...withSide('B', labelB, b.overlaps.map((o) => ({ ...o, names: JSON.stringify(o.names) }))),
      ],
    },
  ]

  const zipBlob = await downloadZip(
    files.map((file) => ({
      name: buildFileName(`comparacion_${labelA}_vs_${labelB}`, file.suffix, 'csv'),
      input: toCsv(file.rows, file.columns),
    }))
  ).blob()

  downloadBlob(zipBlob, 'application/zip', buildFileName(`comparacion_${labelA}_vs_${labelB}`, 'datos', 'zip'))
}
