const MAX_DESCRIPTION = 140

export default function StepDescription({ value, onChange }) {
  return (
    <section className="card">
      <p className="eyebrow">Pregunta 5 de 5</p>
      <h2 className="card-title">Descripción (opcional)</h2>
      <p className="muted">Añade una descripción más completa si lo necesitas.</p>
      <label className="field">
        <span className="field-label">Descripción</span>
        <textarea
          className="input textarea"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="¿Qué está pasando? ¿Qué notas?"
          maxLength={MAX_DESCRIPTION}
          rows={4}
        />
        <span className={`char-counter ${value.length >= MAX_DESCRIPTION ? 'limit' : ''}`}>
          {value.length}/{MAX_DESCRIPTION}
        </span>
      </label>
    </section>
  )
}
