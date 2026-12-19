import { useCallback, useEffect, useMemo, useState } from 'react'
import Layout from '../components/Layout'
import DashboardEmptyState from '../components/dashboard/DashboardEmptyState'
import PanelRecordsTimeline from '../components/dashboard/PanelRecordsTimeline'
import PanelRecordsTimelineCompare from '../components/dashboard/PanelRecordsTimelineCompare'
import PanelQuadrants from '../components/dashboard/PanelQuadrants'
import PanelDissonances from '../components/dashboard/PanelDissonances'
import ExportPdfButton from '../components/dashboard/ExportPdfButton'
import ExportDataButtons from '../components/dashboard/ExportDataButtons'
import TimeBar from '../components/dashboard/TimeBar'
import UserSelector from '../components/dashboard/UserSelector'
import AlertsSection from '../components/dashboard/AlertsSection'
import ComparisonMetrics from '../components/dashboard/ComparisonMetrics'
import { useDashboard } from '../components/dashboard/DashboardProvider'
import { useAuth } from '../context/AuthContext'
import { useOfflineSync } from '../context/OfflineSyncContext'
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
import { buildComparisonMetrics, getSelectionLabel, isGroupSelectionEmpty } from '../lib/comparisonData'
import { isNetworkLikeError } from '../lib/networkErrors'

function usePanelStats(records, dissonances, dictionaryAdditions) {
  const filteredDailySeries = useMemo(() => buildDailySeries(records), [records])
  const weeklySeries = useMemo(() => buildWeeklySeries(records), [records])
  const weeklyEvolution = useMemo(() => buildWeeklyEvolutionSeries(records), [records])
  const hourStats = useMemo(() => buildHourStats(records), [records])
  const panel2Summary = useMemo(() => {
    const { cells } = buildQuadrantCells(records)
    const parcels = buildParcels(cells, 3)
    return { cells, parcels }
  }, [records])
  const panel3Stats = useMemo(() => ({
    ...detectDissonances(records, dissonances, dictionaryAdditions),
    divisions: buildDivisions(records),
    overlaps: buildOverlaps(records),
    records,
  }), [records, dissonances, dictionaryAdditions])

  return { filteredDailySeries, weeklySeries, weeklyEvolution, hourStats, panel2Summary, panel3Stats }
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { isOnline } = useOfflineSync()
  const { selection, selectAll, selectUser, selectGroup, selectCompare, updateCompareSide, range, setRange, invertSelection } = useDashboard()

  const [profiles, setProfiles] = useState([])
  const [records, setRecords] = useState([])
  const [dissonances, setDissonances] = useState([])
  const [compareRecordsA, setCompareRecordsA] = useState([])
  const [compareRecordsB, setCompareRecordsB] = useState([])
  const [compareDissonancesA, setCompareDissonancesA] = useState([])
  const [compareDissonancesB, setCompareDissonancesB] = useState([])
  const [dictionaryAdditions, setDictionaryAdditions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [dissonancesError, setDissonancesError] = useState('')
  const [dictionaryError, setDictionaryError] = useState('')
  const [offlineMode, setOfflineMode] = useState(false)
  const [openAlerts, setOpenAlerts] = useState({
    panel1: false, panel2: false, panel3: false,
    panel1A: false, panel1B: false, panel2A: false, panel2B: false, panel3A: false, panel3B: false,
  })
  const [alertsVersion, setAlertsVersion] = useState(0)

  const isCompare = selection?.type === 'compare'
  const sideA = isCompare ? (selection.a || { type: 'all' }) : null
  const sideB = isCompare ? (selection.b || { type: 'all' }) : null

  const toggleAlerts = useCallback((panelId) => {
    setOpenAlerts((prev) => ({ ...prev, [panelId]: !prev[panelId] }))
  }, [])

  const load = useCallback(async () => {
    setError('')
    setDissonancesError('')
    if (!isOnline) {
      setOfflineMode(true)
      setLoading(false)
      return
    }
    setLoading(true)
    setOfflineMode(false)
    try {
      const profilesData = await fetchDashboardProfiles()
      setProfiles(profilesData)

      if (selection?.type === 'compare') {
        const a = selection.a || { type: 'all' }
        const b = selection.b || { type: 'all' }
        const [recordsA, recordsB, dissA, dissB] = await Promise.all([
          fetchDashboardRecords(a),
          fetchDashboardRecords(b),
          fetchRulerDissonances(a).catch((e) => ({ __error: e })),
          fetchRulerDissonances(b).catch((e) => ({ __error: e })),
        ])
        setCompareRecordsA(recordsA)
        setCompareRecordsB(recordsB)
        const dissErrors = []
        if (dissA?.__error) {
          setCompareDissonancesA([])
          if (!isNetworkLikeError(dissA.__error)) dissErrors.push(dissA.__error?.message)
        } else setCompareDissonancesA(dissA)
        if (dissB?.__error) {
          setCompareDissonancesB([])
          if (!isNetworkLikeError(dissB.__error)) dissErrors.push(dissB.__error?.message)
        } else setCompareDissonancesB(dissB)
        if (dissErrors.length) setDissonancesError(dissErrors.filter(Boolean).join(' | '))
        // mantener modo normal vacío para evitar confusiones
        setRecords([])
        setDissonances([])
      } else {
        const [recordsData, diss] = await Promise.all([
          fetchDashboardRecords(selection),
          fetchRulerDissonances(selection).catch((e) => ({ __error: e })),
        ])
        setRecords(recordsData)
        if (diss?.__error) {
          console.error(diss.__error)
          setDissonances([])
          if (!isNetworkLikeError(diss.__error)) {
            setDissonancesError(diss.__error?.message || 'No se pudieron cargar las disonancias confirmadas.')
          }
        } else {
          setDissonances(diss)
        }
      }
    } catch (err) {
      console.error(err)
      if (isNetworkLikeError(err) || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
        setOfflineMode(true)
        setError('')
      } else {
        setError(err?.message || 'No se pudieron cargar los datos del panel.')
      }
    } finally {
      setLoading(false)
    }
  }, [selection, reloadKey, isOnline])

  useEffect(() => {
    load()
  }, [load])

  const reloadDissonances = useCallback(async () => {
    try {
      setDissonancesError('')
      if (selection?.type === 'compare') {
        const a = selection.a || { type: 'all' }
        const b = selection.b || { type: 'all' }
        const [dissA, dissB] = await Promise.all([
          fetchRulerDissonances(a),
          fetchRulerDissonances(b),
        ])
        setCompareDissonancesA(dissA)
        setCompareDissonancesB(dissB)
      } else {
        const diss = await fetchRulerDissonances(selection)
        setDissonances(diss)
      }
    } catch (err) {
      console.error(err)
      if (!isNetworkLikeError(err) && !(typeof navigator !== 'undefined' && navigator.onLine === false)) {
        setDissonancesError(err?.message || 'No se pudieron cargar las disonancias confirmadas.')
      }
    }
  }, [selection])

  const reloadDictionary = useCallback(async () => {
    try {
      setDictionaryError('')
      const rows = await fetchRulerDictionaryAdditions()
      setDictionaryAdditions(rows)
    } catch (err) {
      console.error(err)
      if (!isNetworkLikeError(err) && !(typeof navigator !== 'undefined' && navigator.onLine === false)) {
        setDictionaryError(err?.message || 'No se pudieron cargar las palabras añadidas al diccionario.')
      }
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

  // ---- Modo normal ----
  const normalizedRecords = useMemo(
    () => normalizeRecords(records, profilesById),
    [records, profilesById]
  )
  const fullDailySeries = useMemo(() => buildDailySeries(normalizedRecords), [normalizedRecords])

  // ---- Modo comparación ----
  const normalizedA = useMemo(() => normalizeRecords(compareRecordsA, profilesById), [compareRecordsA, profilesById])
  const normalizedB = useMemo(() => normalizeRecords(compareRecordsB, profilesById), [compareRecordsB, profilesById])
  const fullDailyCompare = useMemo(
    () => buildDailySeries([...normalizedA, ...normalizedB]),
    [normalizedA, normalizedB]
  )

  const activeFullDaily = isCompare ? fullDailyCompare : fullDailySeries

  useEffect(() => {
    if (!loading && !error && activeFullDaily.length > 0 && !range) {
      setRange(getFullRange(activeFullDaily))
    }
  }, [loading, error, activeFullDaily, range, setRange])

  const filteredRecords = useMemo(
    () => filterRecordsBySelection(normalizedRecords, range, invertSelection),
    [normalizedRecords, range, invertSelection]
  )
  const filteredA = useMemo(
    () => filterRecordsBySelection(normalizedA, range, invertSelection),
    [normalizedA, range, invertSelection]
  )
  const filteredB = useMemo(
    () => filterRecordsBySelection(normalizedB, range, invertSelection),
    [normalizedB, range, invertSelection]
  )

  const normalStats = usePanelStats(filteredRecords, dissonances, dictionaryAdditions)
  const statsA = usePanelStats(filteredA, compareDissonancesA, dictionaryAdditions)
  const statsB = usePanelStats(filteredB, compareDissonancesB, dictionaryAdditions)

  const panel1Alerts = useMemo(
    () => buildPanel1Alerts({
      records: filteredRecords,
      dailySeries: normalStats.filteredDailySeries,
      weeklySeries: normalStats.weeklySeries,
      hourStats: normalStats.hourStats,
    }),
    [filteredRecords, normalStats.filteredDailySeries, normalStats.weeklySeries, normalStats.hourStats, alertsVersion]
  )
  const panel2Alerts = useMemo(
    () => buildPanel2Alerts({ records: filteredRecords, summary: normalStats.panel2Summary }),
    [filteredRecords, normalStats.panel2Summary, alertsVersion]
  )
  const panel3Alerts = useMemo(() => buildPanel3Alerts(normalStats.panel3Stats), [normalStats.panel3Stats, alertsVersion])

  const panel1AlertsA = useMemo(
    () => buildPanel1Alerts({ records: filteredA, dailySeries: statsA.filteredDailySeries, weeklySeries: statsA.weeklySeries, hourStats: statsA.hourStats }),
    [filteredA, statsA.filteredDailySeries, statsA.weeklySeries, statsA.hourStats, alertsVersion]
  )
  const panel1AlertsB = useMemo(
    () => buildPanel1Alerts({ records: filteredB, dailySeries: statsB.filteredDailySeries, weeklySeries: statsB.weeklySeries, hourStats: statsB.hourStats }),
    [filteredB, statsB.filteredDailySeries, statsB.weeklySeries, statsB.hourStats, alertsVersion]
  )
  const panel2AlertsA = useMemo(() => buildPanel2Alerts({ records: filteredA, summary: statsA.panel2Summary }), [filteredA, statsA.panel2Summary, alertsVersion])
  const panel2AlertsB = useMemo(() => buildPanel2Alerts({ records: filteredB, summary: statsB.panel2Summary }), [filteredB, statsB.panel2Summary, alertsVersion])
  const panel3AlertsA = useMemo(() => buildPanel3Alerts(statsA.panel3Stats), [statsA.panel3Stats, alertsVersion])
  const panel3AlertsB = useMemo(() => buildPanel3Alerts(statsB.panel3Stats), [statsB.panel3Stats, alertsVersion])

  const selectionLabel = useMemo(() => getSelectionLabel(selection, profiles), [selection, profiles])
  const labelA = useMemo(() => getSelectionLabel(sideA, profiles), [sideA, profiles])
  const labelB = useMemo(() => getSelectionLabel(sideB, profiles), [sideB, profiles])
  const isGroupEmpty = isGroupSelectionEmpty(selection)
  const isCompareGroupEmpty = isCompare && (isGroupSelectionEmpty(sideA) || isGroupSelectionEmpty(sideB))
  const hasAnyCompareRecords = filteredA.length > 0 || filteredB.length > 0

  const metricsA = useMemo(() => buildComparisonMetrics({ records: filteredA, panel2Summary: statsA.panel2Summary, panel3Stats: statsA.panel3Stats }), [filteredA, statsA.panel2Summary, statsA.panel3Stats])
  const metricsB = useMemo(() => buildComparisonMetrics({ records: filteredB, panel2Summary: statsB.panel2Summary, panel3Stats: statsB.panel3Stats }), [filteredB, statsB.panel2Summary, statsB.panel3Stats])

  const compareExportPayload = isCompare ? {
    labelA,
    labelB,
    sideA: {
      selection: sideA,
      selectionLabel: labelA,
      filteredRecords: filteredA,
      filteredDailySeries: statsA.filteredDailySeries,
      weeklySeries: statsA.weeklySeries,
      weeklyEvolution: statsA.weeklyEvolution,
      hourStats: statsA.hourStats,
      dissonances: compareDissonancesA,
      panel3Stats: statsA.panel3Stats,
      panel1Alerts: panel1AlertsA,
      panel2Alerts: panel2AlertsA,
      panel3Alerts: panel3AlertsA,
    },
    sideB: {
      selection: sideB,
      selectionLabel: labelB,
      filteredRecords: filteredB,
      filteredDailySeries: statsB.filteredDailySeries,
      weeklySeries: statsB.weeklySeries,
      weeklyEvolution: statsB.weeklyEvolution,
      hourStats: statsB.hourStats,
      dissonances: compareDissonancesB,
      panel3Stats: statsB.panel3Stats,
      panel1Alerts: panel1AlertsB,
      panel2Alerts: panel2AlertsB,
      panel3Alerts: panel3AlertsB,
    },
  } : null

  return (
    <Layout title="Panel de control">
      <p className="muted intro-text">
        Analiza los registros por usuario, grupo o comparación, y selecciona un rango en la barra de tiempo.
      </p>

      <section className="card dashboard-controls">
        <div className="dashboard-controls-top">
          <UserSelector
            profiles={profiles}
            selection={selection}
            onSelectAll={selectAll}
            onSelectUser={selectUser}
            onSelectGroup={selectGroup}
            onSelectCompare={selectCompare}
            onUpdateCompareSide={updateCompareSide}
          />
          <div className="dashboard-actions">
            <ExportPdfButton
              disabled={loading || !!error || (isCompare ? !hasAnyCompareRecords : filteredRecords.length === 0)}
              selectionLabel={selectionLabel}
              range={range}
              invertSelection={invertSelection}
              filteredRecords={filteredRecords}
              filteredDailySeries={normalStats.filteredDailySeries}
              weeklySeries={normalStats.weeklySeries}
              weeklyEvolution={normalStats.weeklyEvolution}
              hourStats={normalStats.hourStats}
              dissonances={dissonances}
              compareMode={isCompare}
              comparePayload={compareExportPayload}
            />
            <ExportDataButtons
              disabled={loading || !!error || (isCompare ? !hasAnyCompareRecords : filteredRecords.length === 0)}
              selectionLabel={selectionLabel}
              selection={selection}
              profiles={profiles}
              range={range}
              invertSelection={invertSelection}
              filteredRecords={filteredRecords}
              panel1Alerts={panel1Alerts}
              panel2Alerts={panel2Alerts}
              panel3Alerts={panel3Alerts}
              panel3Stats={normalStats.panel3Stats}
              compareMode={isCompare}
              comparePayload={compareExportPayload}
            />
          </div>
        </div>
      </section>

      {offlineMode ? (
        <DashboardEmptyState
          message="Sin conexión. Conéctate para cargar los datos del panel."
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : error ? (
        <DashboardEmptyState error={error} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : loading ? (
        <DashboardEmptyState loading={true} />
      ) : isCompare ? (
        isCompareGroupEmpty ? (
          <DashboardEmptyState message="En comparación, cada lado tipo grupo debe tener al menos un usuario (pulsa “Aplicar grupo”)." />
        ) : !hasAnyCompareRecords ? (
          <DashboardEmptyState message="No hay registros para la comparación actual." />
        ) : (
          <>
            <section className="card dashboard-timebar-card">
              <TimeBar dailySeries={activeFullDaily} loading={false} />
              <div className="alerts-recalculate-row">
                <button type="button" className="btn-secondary small" onClick={() => setAlertsVersion((v) => v + 1)}>
                  Recalcular
                </button>
              </div>
            </section>

            <ComparisonMetrics labelA={labelA} labelB={labelB} metricsA={metricsA} metricsB={metricsB} />

            <PanelRecordsTimelineCompare
              labelA={labelA}
              labelB={labelB}
              dailyA={statsA.filteredDailySeries}
              dailyB={statsB.filteredDailySeries}
              weeklyA={statsA.weeklySeries}
              weeklyB={statsB.weeklySeries}
              evolutionA={statsA.weeklyEvolution}
              evolutionB={statsB.weeklyEvolution}
              hourStatsA={statsA.hourStats}
              hourStatsB={statsB.hourStats}
              countA={filteredA.length}
              countB={filteredB.length}
            />
            <div className="compare-grid">
              <AlertsSection id="panel1-a" alerts={panel1AlertsA} open={openAlerts.panel1A} onToggle={() => toggleAlerts('panel1A')} />
              <AlertsSection id="panel1-b" alerts={panel1AlertsB} open={openAlerts.panel1B} onToggle={() => toggleAlerts('panel1B')} />
            </div>

            <div className="compare-grid compare-grid-panels">
              <div className="compare-side">
                <p className="compare-side-label compare-side-a">A · {labelA}</p>
                <PanelQuadrants records={filteredA} eyebrow="Panel 2 · A" title="Diagrama de cuadrantes y parcelas" />
              </div>
              <div className="compare-side">
                <p className="compare-side-label compare-side-b">B · {labelB}</p>
                <PanelQuadrants records={filteredB} eyebrow="Panel 2 · B" title="Diagrama de cuadrantes y parcelas" />
              </div>
            </div>
            <div className="compare-grid">
              <AlertsSection id="panel2-a" alerts={panel2AlertsA} open={openAlerts.panel2A} onToggle={() => toggleAlerts('panel2A')} />
              <AlertsSection id="panel2-b" alerts={panel2AlertsB} open={openAlerts.panel2B} onToggle={() => toggleAlerts('panel2B')} />
            </div>

            <div className="compare-grid compare-grid-panels">
              <div className="compare-side">
                <p className="compare-side-label compare-side-a">A · {labelA}</p>
                <PanelDissonances
                  stats={statsA.panel3Stats}
                  selection={sideA}
                  dissonancesError={dissonancesError}
                  dictionaryError={dictionaryError}
                  adminUserId={user?.id || null}
                  onDissonanceConfirmed={reloadDissonances}
                  onDictionaryAdded={reloadDictionary}
                  eyebrow="Panel 3 · A"
                  title="Disonancias, divisiones y solapamientos"
                />
              </div>
              <div className="compare-side">
                <p className="compare-side-label compare-side-b">B · {labelB}</p>
                <PanelDissonances
                  stats={statsB.panel3Stats}
                  selection={sideB}
                  dissonancesError={dissonancesError}
                  dictionaryError={dictionaryError}
                  adminUserId={user?.id || null}
                  onDissonanceConfirmed={reloadDissonances}
                  onDictionaryAdded={reloadDictionary}
                  eyebrow="Panel 3 · B"
                  title="Disonancias, divisiones y solapamientos"
                />
              </div>
            </div>
            <div className="compare-grid">
              <AlertsSection id="panel3-a" alerts={panel3AlertsA} open={openAlerts.panel3A} onToggle={() => toggleAlerts('panel3A')} />
              <AlertsSection id="panel3-b" alerts={panel3AlertsB} open={openAlerts.panel3B} onToggle={() => toggleAlerts('panel3B')} />
            </div>
          </>
        )
      ) : isGroupEmpty ? (
        <DashboardEmptyState message="Selecciona al menos un usuario en el grupo y pulsa “Aplicar grupo”." />
      ) : records.length === 0 ? (
        <DashboardEmptyState message="No hay registros para la selección actual." />
      ) : (
        <>
          <section className="card dashboard-timebar-card">
            <TimeBar dailySeries={fullDailySeries} loading={false} />
            <div className="alerts-recalculate-row">
              <button type="button" className="btn-secondary small" onClick={() => setAlertsVersion((v) => v + 1)}>
                Recalcular
              </button>
            </div>
          </section>

          <PanelRecordsTimeline
            dailySeries={normalStats.filteredDailySeries}
            weeklySeries={normalStats.weeklySeries}
            weeklyEvolution={normalStats.weeklyEvolution}
            hourStats={normalStats.hourStats}
            recordCount={filteredRecords.length}
          />
          <AlertsSection id="panel1" alerts={panel1Alerts} open={openAlerts.panel1} onToggle={() => toggleAlerts('panel1')} />

          <PanelQuadrants records={filteredRecords} />
          <AlertsSection id="panel2" alerts={panel2Alerts} open={openAlerts.panel2} onToggle={() => toggleAlerts('panel2')} />

          <PanelDissonances
            stats={normalStats.panel3Stats}
            selection={selection}
            dissonancesError={dissonancesError}
            dictionaryError={dictionaryError}
            adminUserId={user?.id || null}
            onDissonanceConfirmed={reloadDissonances}
            onDictionaryAdded={reloadDictionary}
          />
          <AlertsSection id="panel3" alerts={panel3Alerts} open={openAlerts.panel3} onToggle={() => toggleAlerts('panel3')} />
        </>
      )}
    </Layout>
  )
}
