export default function UserSelector({ profiles, selectedUserId, onChange }) {
  return (
    <label className="field dashboard-user-selector">
      <span className="field-label">Analizar datos de</span>
      <select
        className="input"
        value={selectedUserId}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="all">Todos los usuarios</option>
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.email || p.id}
          </option>
        ))}
      </select>
    </label>
  )
}
