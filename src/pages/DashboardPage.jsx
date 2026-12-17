import { useCallback, useEffect, useMemo, useState } from 'react'
import Layout from '../components/Layout'
import DashboardEmptyState from '../components/dashboard/DashboardEmptyState'
import PanelRecordsTimeline from '../components/dashboard/PanelRecordsTimeline'
import PanelQuadrants from '../components/dashboard/PanelQuadrants'
import TimeBar from '../components/dashboard/TimeBar'
import UserSelector from '../components/dashboard/UserSelector'
import { useDashboard } from '../components/dashboard/DashboardProvider'
import { fetchDashboardProfiles, fetchDashboardRecords } from '../lib/dashboardQueries'
import {
  buildDailySeries,
  buildHourStats,
  buildWeeklySeries,
  filterRecordsBySelection,
  getFullRange,
  normalizeRecords,
} from '../lib/dashboardData'

export default function DashboardPage() {
  const { selectedUserId, setSelectedUserId, range, setRange, invertSelection } = useDashboard()

  const [profiles, setProfiles] = useState([])
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [profilesData, recordsData] = await Promise.all([
        fetchDashboardProfiles(),
        fetchDashboardRecords(selectedUserId),
      ])
      setProfiles(profilesData)
      setRecords(recordsData)
    } catch (err) {
      console.error(err)
      setError(err?.message || 'No se pudieron cargar los datos del panel.')
    } finally {
      setLoading(false)
    }
  }, [selectedUserId, reloadKey])

  useEffect(() => {
    load()
  }, [load])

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
  const hourStats = useMemo(() => buildHourStats(filteredRecords), [filteredRecords])

  return (
    <Layout title="Panel de control">
      <p className="muted intro-text">
        Analiza los registros por usuario y selecciona un rango en la barra de tiempo.
      </p>

      <section className="card dashboard-controls">
        <UserSelector profiles={profiles} selectedUserId={selectedUserId} onChange={setSelectedUserId} />
      </section>

      {error ? (
        <DashboardEmptyState
          error={error}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      ) : loading ? (
        <DashboardEmptyState loading={true} />
      ) : records.length === 0 ? (
        <DashboardEmptyState message="Este usuario todavía no tiene registros." />
      ) : (
        <>
          <section className="card dashboard-timebar-card">
            <TimeBar dailySeries={fullDailySeries} loading={false} />
          </section>

          <PanelRecordsTimeline
            dailySeries={filteredDailySeries}
            weeklySeries={weeklySeries}
            hourStats={hourStats}
            recordCount={filteredRecords.length}
          />

          <PanelQuadrants records={filteredRecords} />
        </>
      )}
    </Layout>
  )
}
