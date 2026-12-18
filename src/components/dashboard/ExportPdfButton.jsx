import { useState } from 'react'
import { exportDashboardPdf } from '../../lib/pdfExport'

export default function ExportPdfButton({
  disabled,
  selectionLabel,
  range,
  invertSelection,
  filteredRecords,
  dissonances,
  panel1Ref,
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleExport() {
    setError('')
    setBusy(true)
    try {
      await exportDashboardPdf({
        panel1Element: panel1Ref?.current || null,
        selectionLabel,
        range,
        invertSelection,
        filteredRecords,
        dissonances,
      })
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
