import { createContext, useContext, useMemo, useState } from 'react'

const DashboardContext = createContext(null)

function normalizeSide(side) {
  if (!side || typeof side !== 'object') return { type: 'all' }
  if (side.type === 'user' && side.userId) return { type: 'user', userId: side.userId }
  if (side.type === 'group') {
    return { type: 'group', userIds: Array.from(new Set((side.userIds || []).filter(Boolean))) }
  }
  return { type: 'all' }
}

export function DashboardProvider({ children }) {
  // selection: {type:'all'} | {type:'user',userId} | {type:'group',userIds:[]} | {type:'compare',a,b}
  const [selection, setSelectionState] = useState({ type: 'all' })
  const [range, setRangeState] = useState(null)
  const [invertSelection, setInvertSelection] = useState(false)

  const resetRangeState = () => {
    setRangeState(null)
    setInvertSelection(false)
  }

  const setSelection = (nextSelection) => {
    setSelectionState(nextSelection)
    resetRangeState()
  }

  const selectAll = () => setSelection({ type: 'all' })
  const selectUser = (userId) => setSelection({ type: 'user', userId })
  const selectGroup = (userIds) => setSelection({ type: 'group', userIds: Array.from(new Set((userIds || []).filter(Boolean))) })
  const selectCompare = (a, b) => setSelection({ type: 'compare', a: normalizeSide(a), b: normalizeSide(b) })
  const updateCompareSide = (side, nextSide) => {
    setSelectionState((prev) => {
      const current = prev?.type === 'compare'
        ? prev
        : { type: 'compare', a: { type: 'all' }, b: { type: 'all' } }
      return {
        type: 'compare',
        a: side === 'a' ? normalizeSide(nextSide) : normalizeSide(current.a),
        b: side === 'b' ? normalizeSide(nextSide) : normalizeSide(current.b),
      }
    })
    resetRangeState()
  }

  // Compatibilidad: algunos componentes esperan selectedUserId.
  const selectedUserId = selection.type === 'user'
    ? selection.userId
    : selection.type === 'all'
      ? 'all'
      : selection.type === 'compare'
        ? 'compare'
        : 'group'
  const selectedGroupIds = selection.type === 'group' ? selection.userIds : []

  const setSelectedUserId = (userId) => {
    if (userId === 'all') selectAll()
    else selectUser(userId)
  }

  const setRange = (newRange) => {
    setRangeState(newRange)
  }

  const resetRange = () => {
    resetRangeState()
  }

  const toggleInvertSelection = () => {
    setInvertSelection((prev) => !prev)
  }

  const value = useMemo(
    () => ({
      selection,
      setSelection,
      selectAll,
      selectUser,
      selectGroup,
      selectCompare,
      updateCompareSide,
      isCompareMode: selection.type === 'compare',
      compareA: selection.type === 'compare' ? normalizeSide(selection.a) : null,
      compareB: selection.type === 'compare' ? normalizeSide(selection.b) : null,
      selectedUserId,
      selectedGroupIds,
      setSelectedUserId,
      range,
      setRange,
      invertSelection,
      toggleInvertSelection,
      resetRange,
    }),
    [selection, range, invertSelection]
  )

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>
}

export function useDashboard() {
  const ctx = useContext(DashboardContext)
  if (!ctx) throw new Error('useDashboard debe usarse dentro de DashboardProvider')
  return ctx
}

