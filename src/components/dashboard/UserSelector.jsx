import { useEffect, useMemo, useState } from 'react'

function getGroupLabel(selection, profiles) {
  if (selection?.type !== 'group') return ''
  const emails = (selection.userIds || [])
    .map((id) => profiles.find((p) => p.id === id)?.email || id)
    .filter(Boolean)
  return emails.length ? emails.join(', ') : 'Sin usuarios'
}

function SideSelector({ label, side, profiles, onChange }) {
  const [mode, setMode] = useState(side?.type || 'all')
  const [draftUserId, setDraftUserId] = useState(side?.type === 'user' ? (side.userId || '') : '')
  const [draftGroupIds, setDraftGroupIds] = useState(side?.type === 'group' ? (side.userIds || []) : [])

  useEffect(() => {
    const nextMode = side?.type || 'all'
    setMode(nextMode)
    setDraftUserId(side?.type === 'user' ? (side.userId || '') : '')
    setDraftGroupIds(side?.type === 'group' ? (side.userIds || []) : [])
  }, [side])

  function handleModeChange(nextMode) {
    setMode(nextMode)
    if (nextMode === 'all') onChange({ type: 'all' })
    if (nextMode === 'user') {
      const first = draftUserId || profiles[0]?.id || ''
      setDraftUserId(first)
      onChange({ type: 'user', userId: first })
    }
    if (nextMode === 'group') {
      setDraftGroupIds(side?.type === 'group' ? (side.userIds || []) : [])
    }
  }

  function toggleGroupId(id) {
    setDraftGroupIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  return (
    <div className="compare-side-selector">
      <p className="field-label" style={{ marginBottom: 8 }}>{label}</p>
      <label className="field" style={{ marginTop: 0 }}>
        <span className="field-label">Tipo</span>
        <select className="input" value={mode} onChange={(e) => handleModeChange(e.target.value)}>
          <option value="all">Todos los usuarios</option>
          <option value="user">Un usuario</option>
          <option value="group">Grupo</option>
        </select>
      </label>

      {mode === 'user' && (
        <label className="field">
          <span className="field-label">Usuario</span>
          <select
            className="input"
            value={draftUserId}
            onChange={(e) => {
              setDraftUserId(e.target.value)
              onChange({ type: 'user', userId: e.target.value })
            }}
          >
            <option value="" disabled>Selecciona un usuario</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>{p.email || p.id}</option>
            ))}
          </select>
        </label>
      )}

      {mode === 'group' && (
        <div className="group-selector" style={{ marginTop: 8 }}>
          <p className="field-label">Usuarios del grupo</p>
          <div className="group-selector-list">
            {profiles.map((p) => (
              <label key={p.id} className="group-selector-item">
                <input
                  type="checkbox"
                  checked={draftGroupIds.includes(p.id)}
                  onChange={() => toggleGroupId(p.id)}
                />
                <span>{p.email || p.id}</span>
              </label>
            ))}
            {profiles.length === 0 && <p className="muted small">No hay usuarios disponibles.</p>}
          </div>
          <div className="group-selector-actions">
            <button
              type="button"
              className="btn-secondary small"
              onClick={() => onChange({ type: 'group', userIds: draftGroupIds })}
              disabled={draftGroupIds.length === 0}
            >
              Aplicar grupo ({draftGroupIds.length})
            </button>
            {side?.type === 'group' && (
              <span className="muted small">Actual: {getGroupLabel(side, profiles)}</span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function UserSelector({
  profiles,
  selection,
  onSelectAll,
  onSelectUser,
  onSelectGroup,
  onSelectCompare,
  onUpdateCompareSide,
}) {
  const [mode, setMode] = useState('all') // all | user | group | compare
  const [draftUserId, setDraftUserId] = useState('')
  const [draftGroupIds, setDraftGroupIds] = useState([])

  useEffect(() => {
    if (selection?.type === 'compare') {
      setMode('compare')
    } else if (selection?.type === 'group') {
      setMode('group')
      setDraftGroupIds(selection.userIds || [])
    } else if (selection?.type === 'user') {
      setMode('user')
      setDraftUserId(selection.userId || '')
    } else {
      setMode('all')
    }
  }, [selection])

  const groupLabel = useMemo(() => getGroupLabel(selection, profiles), [selection, profiles])

  function handleModeChange(nextMode) {
    setMode(nextMode)
    if (nextMode === 'all') {
      onSelectAll()
    } else if (nextMode === 'user') {
      const first = draftUserId || profiles[0]?.id || ''
      setDraftUserId(first)
      if (first) onSelectUser(first)
    } else if (nextMode === 'group') {
      setDraftGroupIds(selection?.type === 'group' ? (selection.userIds || []) : [])
    } else if (nextMode === 'compare') {
      const a = selection?.type === 'compare' ? selection.a : (selection?.type ? selection : { type: 'all' })
      const b = selection?.type === 'compare' ? selection.b : { type: 'all' }
      onSelectCompare(a, b)
    }
  }

  function toggleGroupId(id) {
    setDraftGroupIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  function applyGroup() {
    onSelectGroup(draftGroupIds)
  }

  return (
    <div className="dashboard-user-selector">
      <label className="field" style={{ marginTop: 0 }}>
        <span className="field-label">Analizar datos de</span>
        <select className="input" value={mode} onChange={(e) => handleModeChange(e.target.value)}>
          <option value="all">Todos los usuarios</option>
          <option value="user">Un usuario</option>
          <option value="group">
            {selection?.type === 'group' ? `Grupo: ${groupLabel}` : 'Seleccionar grupo'}
          </option>
          <option value="compare">Comparar</option>
        </select>
      </label>

      {mode === 'user' && (
        <label className="field">
          <span className="field-label">Usuario</span>
          <select
            className="input"
            value={draftUserId}
            onChange={(e) => {
              setDraftUserId(e.target.value)
              onSelectUser(e.target.value)
            }}
          >
            <option value="" disabled>Selecciona un usuario</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>{p.email || p.id}</option>
            ))}
          </select>
        </label>
      )}

      {mode === 'group' && (
        <div className="group-selector">
          <p className="field-label">Usuarios del grupo</p>
          <div className="group-selector-list">
            {profiles.map((p) => (
              <label key={p.id} className="group-selector-item">
                <input
                  type="checkbox"
                  checked={draftGroupIds.includes(p.id)}
                  onChange={() => toggleGroupId(p.id)}
                />
                <span>{p.email || p.id}</span>
              </label>
            ))}
            {profiles.length === 0 && <p className="muted small">No hay usuarios disponibles.</p>}
          </div>
          <div className="group-selector-actions">
            <button type="button" className="btn-secondary small" onClick={applyGroup} disabled={draftGroupIds.length === 0}>
              Aplicar grupo ({draftGroupIds.length})
            </button>
            {selection?.type === 'group' && (
              <span className="muted small">Grupo actual: {groupLabel}</span>
            )}
          </div>
        </div>
      )}

      {mode === 'compare' && (
        <div className="compare-selectors">
          <SideSelector
            label="A"
            side={selection?.type === 'compare' ? selection.a : { type: 'all' }}
            profiles={profiles}
            onChange={(next) => onUpdateCompareSide('a', next)}
          />
          <SideSelector
            label="B"
            side={selection?.type === 'compare' ? selection.b : { type: 'all' }}
            profiles={profiles}
            onChange={(next) => onUpdateCompareSide('b', next)}
          />
        </div>
      )}

      {selection?.type === 'group' && mode !== 'group' && mode !== 'compare' && (
        <p className="muted small" style={{ marginTop: 8 }}>
          Grupo seleccionado: {groupLabel}
        </p>
      )}
    </div>
  )
}
