import { useState } from 'react'
import { exportDashboardComparisonPdf, exportDashboardPdf } from '../../lib/pdfExport'

export default function ExportPdfButton({
  disabled,
  selectionLabel,
  range,
  invertSelection,
  filteredRecords,
  filteredDailySeries,
  weeklySeries,
  weeklyEvolution,
  hourStats,
  dissonances,
  compareMode = false,
  comparePayload = null,
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleExport() {
    setError('')
    setBusy(true)
    try {
      if (compareMode && comparePayload) {
        await exportDashboardComparisonPdf({
          range,
          invertSelection,
          ...comparePayload,
        })
      } else {
        await exportDashboardPdf({
          selectionLabel,
          range,
          invertSelection,
          filteredRecords,
          filteredDailySeries,
          weeklySeries,
          weeklyEvolution,
          hourStats,
          dissonances,
        })
      }
    } catch (err) {
      console.error(err)
      setError(err?.message || 'No se pudo generar el PDF.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="export-pdf">
      <button type="button" className="btn-secondary" onClick={handleExport} disabled={disabled || busy}>
        {busy ? 'Generando PDF...' : 'Exportar PDF'}
      </button>
      {error && <p className="error-text small" style={{ marginTop: 8 }}>{error}</p>}
    </div>
  )
}
