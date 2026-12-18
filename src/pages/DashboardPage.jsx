import { useCallback, useEffect, useMemo, useState } from 'react'
import Layout from '../components/Layout'
import DashboardEmptyState from '../components/dashboard/DashboardEmptyState'
import PanelRecordsTimeline from '../components/dashboard/PanelRecordsTimeline'
import PanelQuadrants from '../components/dashboard/PanelQuadrants'
import PanelDissonances from '../components/dashboard/PanelDissonances'
import ExportPdfButton from '../components/dashboard/ExportPdfButton'
import ExportDataButtons from '../components/dashboard/ExportDataButtons'
import TimeBar from '../components/dashboard/TimeBar'
import UserSelector from '../components/dashboard/UserSelector'
import AlertsSection from '../components/dashboard/AlertsSection'
import { useDashboard } from '../components/dashboard/DashboardProvider'
import { useAuth } from '../context/AuthContext'
import {
  fetchDashboardProfiles,
  fetchDashboardRecords,
  fetchRulerDissonances,
  fetchRulerDictionaryAdditions,
} from '../lib/dashboardQueries'
import {
  buildDailySeries,
  buildHourStats,
  buildWeeklyEvolutionSeries,
  buildWeeklySeries,
  filterRecordsBySelection,
  getFullRange,
  normalizeRecords,
} from '../lib/dashboardData'
import { buildQuadrantCells, buildParcels } from '../lib/quadrantData'
import { buildDivisions, buildOverlaps, detectDissonances } from '../lib/panel3Data'
import { buildPanel1Alerts, buildPanel2Alerts, buildPanel3Alerts } from '../lib/alertsData'

function getSelectionLabel(selection, profiles) {
  if (!selection || selection.type === 'all') return 'Todos los usuarios'
  if (selection.type === 'user') {
    const p = profiles.find((x) => x.id === selection.userId)
    return p?.email || selection.userId || 'Usuario'
  }
  if (selection.type === 'group') {
    const emails = (selection.userIds || []).map((id) => profiles.find((p) => p.id === id)?.email || id)
    return emails.length ? `Grupo: ${emails.join(', ')}` : 'Grupo (sin usuarios)'
  }
  return 'Selección'
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { selection, selectAll, selectUser, selectGroup, range, setRange, invertSelection } = useDashboard()

  const [profiles, setProfiles] = useState([])
  const [records, setRecords] = useState([])
  const [dissonances, setDissonances] = useState([])
  const [dictionaryAdditions, setDictionaryAdditions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [dissonancesError, setDissonancesError] = useState('')
  const [dictionaryError, setDictionaryError] = useState('')
  const [openAlerts, setOpenAlerts] = useState({ panel1: false, panel2: false, panel3: false })
  const [alertsVersion, setAlertsVersion] = useState(0)

  const toggleAlerts = useCallback((panelId) => {
    setOpenAlerts((prev) => ({ ...prev, [panelId]: !prev[panelId] }))
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    setDissonancesError('')
    try {
      const [profilesData, recordsData] = await Promise.all([
        fetchDashboardProfiles(),
        fetchDashboardRecords(selection),
      ])
      setProfiles(profilesData)
      setRecords(recordsData)

      try {
        const diss = await fetchRulerDissonances(selection)
        setDissonances(diss)
      } catch (dissErr) {
        console.error(dissErr)
        // No bloquea el panel si falta la tabla SQL; se muestra aviso en Panel 3.
        setDissonances([])
        setDissonancesError(dissErr?.message || 'No se pudieron cargar las disonancias confirmadas.')
      }
    } catch (err) {
      console.error(err)
      setError(err?.message || 'No se pudieron cargar los datos del panel.')
    } finally {
      setLoading(false)
    }
  }, [selection, reloadKey])

  useEffect(() => {
    load()
  }, [load])

  const reloadDissonances = useCallback(async () => {
    try {
      setDissonancesError('')
      const diss = await fetchRulerDissonances(selection)
      setDissonances(diss)
    } catch (err) {
      console.error(err)
      setDissonancesError(err?.message || 'No se pudieron cargar las disonancias confirmadas.')
    }
  }, [selection])

  const reloadDictionary = useCallback(async () => {
    try {
      setDictionaryError('')
      const rows = await fetchRulerDictionaryAdditions()
      setDictionaryAdditions(rows)
    } catch (err) {
      console.error(err)
      setDictionaryError(err?.message || 'No se pudieron cargar las palabras añadidas al diccionario.')
    }
  }, [])

  useEffect(() => {
    reloadDictionary()
  }, [reloadDictionary])

  const profilesById = useMemo(() => {
    const map = new Map()
    for (const p of profiles) map.set(p.id, p)
    return map
  }, [profiles])

  const normalizedRecords = useMemo(
    () => normalizeRecords(records, profilesById),
    [records, profilesById]
  )

  const fullDailySeries = useMemo(() => buildDailySeries(normalizedRecords), [normalizedRecords])

  useEffect(() => {
    if (!loading && !error && fullDailySeries.length > 0 && !range) {
      setRange(getFullRange(fullDailySeries))
    }
  }, [loading, error, fullDailySeries, range, setRange])

  const filteredRecords = useMemo(
    () => filterRecordsBySelection(normalizedRecords, range, invertSelection),
    [normalizedRecords, range, invertSelection]
  )

  const filteredDailySeries = useMemo(() => buildDailySeries(filteredRecords), [filteredRecords])
  const weeklySeries = useMemo(() => buildWeeklySeries(filteredRecords), [filteredRecords])
  const weeklyEvolution = useMemo(
    () => buildWeeklyEvolutionSeries(filteredRecords),
    [filteredRecords]
  )
  const hourStats = useMemo(() => buildHourStats(filteredRecords), [filteredRecords])

  const panel2Summary = useMemo(() => {
    const { cells } = buildQuadrantCells(filteredRecords)
    const parcels = buildParcels(cells, 3)
    return { cells, parcels }
  }, [filteredRecords])

  const panel3Stats = useMemo(() => ({
    ...detectDissonances(filteredRecords, dissonances, dictionaryAdditions),
    divisions: buildDivisions(filteredRecords),
    overlaps: buildOverlaps(filteredRecords),
    records: filteredRecords,
  }), [filteredRecords, dissonances, dictionaryAdditions])

  const panel1Alerts = useMemo(
    () => buildPanel1Alerts({
      records: filteredRecords,
      dailySeries: filteredDailySeries,
      weeklySeries,
      hourStats,
    }),
    [filteredRecords, filteredDailySeries, weeklySeries, hourStats, alertsVersion]
  )

  const panel2Alerts = useMemo(
    () => buildPanel2Alerts({ records: filteredRecords, summary: panel2Summary }),
    [filteredRecords, panel2Summary, alertsVersion]
  )

  const panel3Alerts = useMemo(
    () => buildPanel3Alerts(panel3Stats),
    [panel3Stats, alertsVersion]
  )

  const selectionLabel = useMemo(() => getSelectionLabel(selection, profiles), [selection, profiles])
  const isGroupEmpty = selection?.type === 'group' && (!selection.userIds || selection.userIds.length === 0)

  return (
    <Layout title="Panel de control">
      <p className="muted intro-text">
        Analiza los registros por usuario o grupo y selecciona un rango en la barra de tiempo.
      </p>

      <section className="card dashboard-controls">
        <div className="dashboard-controls-top">
          <UserSelector
            profiles={profiles}
            selection={selection}
            onSelectAll={selectAll}
            onSelectUser={selectUser}
            onSelectGroup={selectGroup}
          />
          <div className="dashboard-actions">
            <ExportPdfButton
              disabled={loading || !!error || filteredRecords.length === 0}
              selectionLabel={selectionLabel}
              selection={selection}
              profiles={profiles}
              range={range}
              invertSelection={invertSelection}
              filteredRecords={filteredRecords}
              filteredDailySeries={filteredDailySeries}
              weeklySeries={weeklySeries}
              weeklyEvolution={weeklyEvolution}
              hourStats={hourStats}
              dissonances={dissonances}
            />
            <ExportDataButtons
              disabled={loading || !!error || filteredRecords.length === 0}
              selectionLabel={selectionLabel}
              selection={selection}
              profiles={profiles}
              range={range}
              invertSelection={invertSelection}
              filteredRecords={filteredRecords}
              panel1Alerts={panel1Alerts}
              panel2Alerts={panel2Alerts}
              panel3Alerts={panel3Alerts}
              panel3Stats={panel3Stats}
            />
          </div>
        </div>
      </section>

      {error ? (
        <DashboardEmptyState
          error={error}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : loading ? (
        <DashboardEmptyState loading={true} />
      ) : isGroupEmpty ? (
        <DashboardEmptyState message="Selecciona al menos un usuario en el grupo y pulsa “Aplicar grupo”." />
      ) : records.length === 0 ? (
        <DashboardEmptyState message="No hay registros para la selección actual." />
      ) : (
        <>
          <section className="card dashboard-timebar-card">
            <TimeBar dailySeries={fullDailySeries} loading={false} />
            <div className="alerts-recalculate-row">
              <button
                type="button"
                className="btn-secondary small"
                onClick={() => setAlertsVersion((version) => version + 1)}
              >
                Recalcular
              </button>
            </div>
          </section>

          <PanelRecordsTimeline
            dailySeries={filteredDailySeries}
            weeklySeries={weeklySeries}
            weeklyEvolution={weeklyEvolution}
            hourStats={hourStats}
            recordCount={filteredRecords.length}
          />
          <AlertsSection
            id="panel1"
            alerts={panel1Alerts}
            open={openAlerts.panel1}
            onToggle={() => toggleAlerts('panel1')}
          />

          <PanelQuadrants records={filteredRecords} />
          <AlertsSection
            id="panel2"
            alerts={panel2Alerts}
            open={openAlerts.panel2}
            onToggle={() => toggleAlerts('panel2')}
          />

          <PanelDissonances
            stats={panel3Stats}
            selection={selection}
            dissonances={dissonances}
            dissonancesError={dissonancesError}
            dictionaryAdditions={dictionaryAdditions}
            dictionaryError={dictionaryError}
            adminUserId={user?.id || null}
            onDissonanceConfirmed={reloadDissonances}
            onDictionaryAdded={reloadDictionary}
          />
          <AlertsSection
            id="panel3"
            alerts={panel3Alerts}
            open={openAlerts.panel3}
            onToggle={() => toggleAlerts('panel3')}
          />
        </>
      )}
    </Layout>
  )
}
