import BodySensationList from '../BodySensationList'

export default function StepBodySensations({ rows, onChange }) {
  return (
    <section className="card">
      <p className="eyebrow">Pregunta 1 de 5</p>
      <h2 className="card-title">Sensaciones corporales</h2>
      <p className="muted">
        ¿En qué parte del cuerpo notas sensaciones? ¿Qué sensaciones son y qué intensidad tienen?
        Puedes añadir varias o dejarlo vacío si ahora mismo no notas nada.
      </p>
      <BodySensationList rows={rows} onChange={onChange} />
    </section>
  )
}
