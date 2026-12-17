import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { format } from 'date-fns'

function dateTick(value) {
  try {
    return format(new Date(`${value}T00:00:00`), 'dd/MM')
  } catch {
    return value
  }
}

export default function DailyHistogram({ data }) {
  if (!data || data.length === 0) {
    return <p className="muted">No hay días para mostrar.</p>
  }

  return (
    <div className="histogram daily-histogram">
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={dateTick}
            minTickGap={24}
            tick={{ fontSize: 11 }}
          />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
          <Tooltip
            formatter={(value) => [`${value} registros`, 'Cantidad']}
            labelFormatter={(label) => dateTick(label)}
          />
          <Bar dataKey="count" name="Registros" radius={[3, 3, 0, 0]}>
            {data.map((entry) => (
              <Cell
                key={`cell-${entry.date}`}
                fill={entry.isInactive ? '#d9a2a2' : '#4f7c6a'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <p className="muted small histogram-note">
        <span className="legend-dot inactive" /> Días en rojo: sin registros (inactividad).
      </p>
    </div>
  )
}
