export default function StepFeelingWord({ value, onChange }) {
  return (
    <section className="card">
      <p className="eyebrow">Pregunta 4 de 5</p>
      <h2 className="card-title">Una palabra</h2>
      <p className="muted">Con una palabra, describe cómo te sientes.</p>
      <label className="field">
        <span className="field-label">Palabra</span>
        <input
          type="text"
          className="input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Ej. calma, inquietud, alegría..."
          maxLength={40}
          autoComplete="off"
        />
      </label>
      <p className="muted small field-hint">Escribe una sola palabra (sin espacios).</p>
    </section>
  )
}
