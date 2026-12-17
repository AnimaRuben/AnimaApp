import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { format } from 'date-fns'

function weekTick(value) {
  try {
    return format(new Date(`${value}T00:00:00`), 'dd/MM')
  } catch {
    return value
  }
}

export default function WeeklyHistogram({ data }) {
  if (!data || data.length === 0) {
    return <p className="muted">No hay semanas para mostrar.</p>
  }

  return (
    <div className="histogram weekly-histogram">
      <ResponsiveContainer width="100%" height={260}>
        <ComposedChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="weekStart" tickFormatter={weekTick} tick={{ fontSize: 11 }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
          <Tooltip
            formatter={(value, name) => [
              name === 'count' ? `${value} registros` : `${Number(value).toFixed(1)} registros`,
              name === 'count' ? 'Semana' : 'Media semanal',
            ]}
            labelFormatter={(label) => `Semana del ${weekTick(label)}`}
          />
          <Bar dataKey="count" name="count" radius={[3, 3, 0, 0]}>
            {data.map((entry) => (
              <Cell
                key={`cell-${entry.weekStart}`}
                fill={entry.isHyperactive ? '#b7793b' : '#7aa69a'}
              />
            ))}
          </Bar>
          <Line type="monotone" dataKey="average" name="average" stroke="#405b52" strokeDasharray="5 4" dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
      <p className="muted small histogram-note">
        <span className="legend-dot hyper" /> Semanas en naranja: por encima de la media semanal (hiperactividad).
      </p>
    </div>
  )
}
