import LikertScale from '../LikertScale'

export default function StepValence({ valence, intensity, onChangeValence, onChangeIntensity }) {
  return (
    <section className="card">
      <p className="eyebrow">Pregunta 2 de 5</p>
      <h2 className="card-title">¿Cómo se siente en general?</h2>
      <p className="muted">Elige si lo que sientes es agradable o desagradable, y su intensidad.</p>

      <div className="field">
        <span className="field-label">Valencia</span>
        <div className="choice-group" role="radiogroup" aria-label="Valencia">
          <label className={`choice ${valence === 'agradable' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="valence"
              value="agradable"
              checked={valence === 'agradable'}
              onChange={() => onChangeValence('agradable')}
            />
            <span>Agradable</span>
          </label>
          <label className={`choice ${valence === 'desagradable' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="valence"
              value="desagradable"
              checked={valence === 'desagradable'}
              onChange={() => onChangeValence('desagradable')}
            />
            <span>Desagradable</span>
          </label>
        </div>
      </div>

      <div className="field">
        <span className="field-label">Intensidad</span>
        <LikertScale
          name="valence-intensity"
          value={intensity}
          onChange={onChangeIntensity}
          leftLabel="Muy poca"
          rightLabel="Muy intensa"
        />
      </div>
    </section>
  )
}
