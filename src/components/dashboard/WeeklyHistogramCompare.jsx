import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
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

export default function WeeklyHistogramCompare({ dataA, dataB, labelA, labelB }) {
  const data = mergeSeriesByKey(
    dataA,
    dataB,
    'weekStart',
    { countA: 'count', averageA: 'average' },
    { countB: 'count', averageB: 'average' }
  ).map((d) => ({ ...d, countA: d.countA ?? 0, countB: d.countB ?? 0 }))

  if (data.length === 0) return <p className="muted">No hay semanas para mostrar.</p>

  return (
    <div className="histogram weekly-histogram">
      <ResponsiveContainer width="100%" height={280}>
        <ComposedChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="weekStart" tickFormatter={weekTick} tick={{ fontSize: 11 }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
          <Tooltip
            formatter={(value, name) => [`${Number(value).toFixed(name.includes('Media') ? 1 : 0)}${name.includes('Media') ? '' : ' registros'}`, name]}
            labelFormatter={(label) => `Semana del ${weekTick(label)}`}
          />
          <Legend />
          <Bar dataKey="countA" name={`A: ${labelA}`} fill="#4f7c6a" radius={[3, 3, 0, 0]} />
          <Bar dataKey="countB" name={`B: ${labelB}`} fill="#c07a45" radius={[3, 3, 0, 0]} />
          <Line type="monotone" dataKey="averageA" name="Media A" stroke="#2f5f50" strokeDasharray="5 4" dot={false} connectNulls />
          <Line type="monotone" dataKey="averageB" name="Media B" stroke="#9a5a2a" strokeDasharray="5 4" dot={false} connectNulls />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
