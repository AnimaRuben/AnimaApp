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

const VALENCE_COLOR = '#2f6f9f'
const ACTIVATION_COLOR = '#d98324'

function weekTick(value) {
  try {
    return format(new Date(`${value}T00:00:00`), 'dd/MM')
  } catch {
    return value
  }
}

function formatValue(value) {
  if (value === null || value === undefined || value === '') return 'Sin datos'
  return `${Number(value).toFixed(2)} / ±5`
}

export default function WeeklyEvolutionChart({ data }) {
  if (!data || data.length === 0) {
    return <p className="muted">No hay semanas con intensidades para mostrar.</p>
  }

  return (
    <div className="histogram weekly-evolution">
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="weekStart" tickFormatter={weekTick} minTickGap={16} tick={{ fontSize: 11 }} />
          <YAxis domain={[-5, 5]} ticks={[-5, -2.5, 0, 2.5, 5]} tick={{ fontSize: 11 }} />
          <Tooltip
            formatter={(value, name) => [formatValue(value), name]}
            labelFormatter={(label) => `Semana del ${weekTick(label)}`}
          />
          <Legend verticalAlign="bottom" height={36} />
          <ReferenceLine y={0} stroke="#9aa8a3" strokeDasharray="4 4" />
          <Line
            type="monotone"
            dataKey="valence"
            name="Valencia"
            stroke={VALENCE_COLOR}
            strokeWidth={2}
            dot={{ r: 3 }}
            activeDot={{ r: 5 }}
            connectNulls={false}
          />
          <Line
            type="monotone"
            dataKey="activation"
            name="Activación"
            stroke={ACTIVATION_COLOR}
            strokeWidth={2}
            dot={{ r: 3 }}
            activeDot={{ r: 5 }}
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
      <p className="muted small histogram-note">
        Valencia: agradable + / desagradable −. Activación: activa + / desactiva −.
      </p>
    </div>
  )
}
