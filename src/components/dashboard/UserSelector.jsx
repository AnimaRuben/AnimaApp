import { useEffect, useMemo, useState } from 'react'

export default function UserSelector({ profiles, selection, onSelectAll, onSelectUser, onSelectGroup }) {
  const [mode, setMode] = useState('all') // all | user | group
  const [draftUserId, setDraftUserId] = useState('')
  const [draftGroupIds, setDraftGroupIds] = useState([])

  useEffect(() => {
    if (selection?.type === 'group') {
      setMode('group')
      setDraftGroupIds(selection.userIds || [])
    } else if (selection?.type === 'user') {
      setMode('user')
      setDraftUserId(selection.userId || '')
    } else {
      setMode('all')
    }
  }, [selection])

  const groupLabel = useMemo(() => {
    if (selection?.type !== 'group') return ''
    const emails = (selection.userIds || [])
      .map((id) => profiles.find((p) => p.id === id)?.email || id)
      .filter(Boolean)
    return emails.length ? emails.join(', ') : 'Sin usuarios'
  }, [selection, profiles])

  function handleModeChange(nextMode) {
    setMode(nextMode)
    if (nextMode === 'all') {
      onSelectAll()
    } else if (nextMode === 'user') {
      const first = draftUserId || profiles[0]?.id || ''
      setDraftUserId(first)
      if (first) onSelectUser(first)
    } else if (nextMode === 'group') {
      // no aplicar hasta confirmar; mantener borrador
      setDraftGroupIds(selection?.type === 'group' ? (selection.userIds || []) : [])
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
              <option key={p.id} value={p.id}>
                {p.email || p.id}
              </option>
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

      {selection?.type === 'group' && mode !== 'group' && (
        <p className="muted small" style={{ marginTop: 8 }}>
          Grupo seleccionado: {groupLabel}
        </p>
      )}
    </div>
  )
}

