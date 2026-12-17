import { createContext, useContext, useMemo, useState } from 'react'

const DashboardContext = createContext(null)

export function DashboardProvider({ children }) {
  const [selectedUserId, setSelectedUserIdState] = useState('all')
  const [range, setRangeState] = useState(null)
  const [invertSelection, setInvertSelection] = useState(false)

  const setSelectedUserId = (userId) => {
    setSelectedUserIdState(userId)
    setRangeState(null)
    setInvertSelection(false)
  }

  const setRange = (newRange) => {
    setRangeState(newRange)
  }

  const resetRange = () => {
    setRangeState(null)
    setInvertSelection(false)
  }

  const toggleInvertSelection = () => {
    setInvertSelection((prev) => !prev)
  }

  const value = useMemo(
    () => ({
      selectedUserId,
      setSelectedUserId,
      range,
      setRange,
      invertSelection,
      toggleInvertSelection,
      resetRange,
    }),
    [selectedUserId, range, invertSelection]
  )

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>
}

export function useDashboard() {
  const ctx = useContext(DashboardContext)
  if (!ctx) throw new Error('useDashboard debe usarse dentro de DashboardProvider')
  return ctx
}
