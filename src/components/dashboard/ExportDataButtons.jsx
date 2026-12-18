import { useState } from 'react'
import {
  exportDashboardComparisonCsv,
  exportDashboardComparisonJson,
  exportDashboardCsv,
  exportDashboardJson,
} from '../../lib/dataExport'

export default function ExportDataButtons({
  disabled,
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
  compareMode = false,
  comparePayload = null,
}) {
  const [busyCsv, setBusyCsv] = useState(false)
  const [busyJson, setBusyJson] = useState(false)
  const [errorCsv, setErrorCsv] = useState('')
  const [errorJson, setErrorJson] = useState('')

  const exportParams = {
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
  }

  async function handleCsv() {
    setErrorCsv('')
    setBusyCsv(true)
    try {
      if (compareMode && comparePayload) {
        await exportDashboardComparisonCsv({ range, invertSelection, profiles, ...comparePayload })
      } else {
        await exportDashboardCsv(exportParams)
      }
    } catch (err) {
      console.error(err)
      setErrorCsv(err?.message || 'No se pudo generar el CSV.')
    } finally {
      setBusyCsv(false)
    }
  }

  async function handleJson() {
    setErrorJson('')
    setBusyJson(true)
    try {
      if (compareMode && comparePayload) {
        await exportDashboardComparisonJson({ range, invertSelection, profiles, ...comparePayload })
      } else {
        await exportDashboardJson(exportParams)
      }
    } catch (err) {
      console.error(err)
      setErrorJson(err?.message || 'No se pudo generar el JSON.')
    } finally {
      setBusyJson(false)
    }
  }

  return (
    <div className="export-data-buttons">
      <div className="export-data-item">
        <button type="button" className="btn-secondary" onClick={handleCsv} disabled={disabled || busyCsv}>
          {busyCsv ? 'Generando CSV...' : 'Exportar CSV'}
        </button>
        {errorCsv && <p className="error-text small" style={{ marginTop: 8 }}>{errorCsv}</p>}
      </div>
      <div className="export-data-item">
        <button type="button" className="btn-secondary" onClick={handleJson} disabled={disabled || busyJson}>
          {busyJson ? 'Generando JSON...' : 'Exportar JSON'}
        </button>
        {errorJson && <p className="error-text small" style={{ marginTop: 8 }}>{errorJson}</p>}
      </div>
    </div>
  )
}
