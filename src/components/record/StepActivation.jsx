import LikertScale from '../LikertScale'

export default function StepActivation({ activation, intensity, onChangeActivation, onChangeIntensity }) {
  return (
    <section className="card">
      <p className="eyebrow">Pregunta 3 de 5</p>
      <h2 className="card-title">¿Te activa o te desactiva?</h2>
      <p className="muted">Elige si lo que sientes te activa o te desactiva, y su intensidad.</p>

      <div className="field">
        <span className="field-label">Activación</span>
        <div className="choice-group" role="radiogroup" aria-label="Activación">
          <label className={`choice ${activation === 'activa' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="activation"
              value="activa"
              checked={activation === 'activa'}
              onChange={() => onChangeActivation('activa')}
            />
            <span>Me activa</span>
          </label>
          <label className={`choice ${activation === 'desactiva' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="activation"
              value="desactiva"
              checked={activation === 'desactiva'}
              onChange={() => onChangeActivation('desactiva')}
            />
            <span>Me desactiva</span>
          </label>
        </div>
      </div>

      <div className="field">
        <span className="field-label">Intensidad</span>
        <LikertScale
          name="activation-intensity"
          value={intensity}
          onChange={onChangeIntensity}
          leftLabel="Muy poca"
          rightLabel="Muy intensa"
        />
      </div>
    </section>
  )
}
