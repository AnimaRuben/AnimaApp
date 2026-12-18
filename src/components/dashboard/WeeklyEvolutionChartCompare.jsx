import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { format } from 'date-fns'
import { mergeSeriesByKey } from '../../lib/comparisonData'

function weekTick(value) {
  try {
    return format(new Date(`${value}T00:00:00`), 'dd/MM')
  } catch {
    return value
  }
}

function fmt(value) {
  if (value === null || value === undefined || value === '') return 'Sin datos'
  return `${Number(value).toFixed(2)} / ±5`
}

export default function WeeklyEvolutionChartCompare({ dataA, dataB, labelA, labelB }) {
  const data = mergeSeriesByKey(
    dataA,
    dataB,
    'weekStart',
    { valenceA: 'valence', activationA: 'activation' },
    { valenceB: 'valence', activationB: 'activation' }
  )

  if (data.length === 0) return <p className="muted">No hay semanas con intensidades para mostrar.</p>

  return (
    <div className="histogram weekly-evolution">
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="weekStart" tickFormatter={weekTick} minTickGap={16} tick={{ fontSize: 11 }} />
          <YAxis domain={[-5, 5]} ticks={[-5, -2.5, 0, 2.5, 5]} tick={{ fontSize: 11 }} />
          <Tooltip
            formatter={(value, name) => [fmt(value), name]}
            labelFormatter={(label) => `Semana del ${weekTick(label)}`}
          />
          <Legend verticalAlign="bottom" height={48} />
          <ReferenceLine y={0} stroke="#9aa8a3" strokeDasharray="4 4" />
          <Line type="monotone" dataKey="valenceA" name={`Valencia A (${labelA})`} stroke="#2f6f9f" strokeWidth={2} dot={{ r: 2 }} connectNulls={false} />
          <Line type="monotone" dataKey="activationA" name={`Activación A (${labelA})`} stroke="#6aa7d6" strokeWidth={2} dot={{ r: 2 }} strokeDasharray="5 3" connectNulls={false} />
          <Line type="monotone" dataKey="valenceB" name={`Valencia B (${labelB})`} stroke="#c45a1f" strokeWidth={2} dot={{ r: 2 }} connectNulls={false} />
          <Line type="monotone" dataKey="activationB" name={`Activación B (${labelB})`} stroke="#e2a06b" strokeWidth={2} dot={{ r: 2 }} strokeDasharray="5 3" connectNulls={false} />
        </LineChart>
      </ResponsiveContainer>
      <p className="muted small histogram-note">
        Valencia: agradable + / desagradable −. Activación: activa + / desactiva −. Línea continua = valencia, discontinua = activación.
      </p>
    </div>
  )
}
