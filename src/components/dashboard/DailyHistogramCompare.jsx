import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { format } from 'date-fns'
import { mergeSeriesByKey } from '../../lib/comparisonData'

function dateTick(value) {
  try {
    return format(new Date(`${value}T00:00:00`), 'dd/MM')
  } catch {
    return value
  }
}

export default function DailyHistogramCompare({ dataA, dataB, labelA, labelB }) {
  const data = mergeSeriesByKey(
    dataA,
    dataB,
    'date',
    { countA: 'count' },
    { countB: 'count' }
  ).map((d) => ({ ...d, countA: d.countA ?? 0, countB: d.countB ?? 0 }))

  if (data.length === 0) return <p className="muted">No hay días para mostrar.</p>

  return (
    <div className="histogram daily-histogram">
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" tickFormatter={dateTick} minTickGap={24} tick={{ fontSize: 11 }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
          <Tooltip
            formatter={(value, name) => [`${value} registros`, name]}
            labelFormatter={(label) => dateTick(label)}
          />
          <Legend />
          <Bar dataKey="countA" name={`A: ${labelA}`} fill="#4f7c6a" radius={[3, 3, 0, 0]} />
          <Bar dataKey="countB" name={`B: ${labelB}`} fill="#c07a45" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
