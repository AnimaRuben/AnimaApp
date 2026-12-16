export default function LikertScale({ name, value, onChange, min = 1, max = 5, leftLabel, rightLabel }) {
  const options = []
  for (let i = min; i <= max; i += 1) options.push(i)

  return (
    <div className="likert">
      <div className="likert-scale" role="radiogroup" aria-label={name}>
        {options.map((n) => (
          <label key={n} className={`likert-option ${value === n ? 'selected' : ''}`}>
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              className="likert-input"
            />
            <span className="likert-number">{n}</span>
          </label>
        ))}
      </div>
      {(leftLabel || rightLabel) && (
        <div className="likert-labels" aria-hidden="true">
          <span>{leftLabel || ''}</span>
          <span>{rightLabel || ''}</span>
        </div>
      )}
    </div>
  )
}
