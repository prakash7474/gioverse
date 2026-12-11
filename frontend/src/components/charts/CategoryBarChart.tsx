import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { chartColors, tooltipStyle } from './theme'

interface CategoryBarChartProps {
  data: { name: string; value: number }[]
  height?: number
  color?: string
  valueSuffix?: string
}

export function CategoryBarChart({
  data,
  height = 220,
  color,
  valueSuffix = '',
}: CategoryBarChartProps) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: 'var(--text-subtle)' }}
            axisLine={{ stroke: 'var(--border)' }}
            tickLine={false}
            interval={0}
            angle={data.length > 5 ? -20 : 0}
            height={data.length > 5 ? 46 : 26}
            textAnchor={data.length > 5 ? 'end' : 'middle'}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--text-subtle)' }}
            axisLine={false}
            tickLine={false}
            width={44}
          />
          <Tooltip
            cursor={{ fill: 'var(--surface-3)' }}
            contentStyle={tooltipStyle}
            formatter={(value) => [`${value}${valueSuffix}`, 'Value']}
          />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={34}>
            {data.map((_, index) => (
              <Cell
                key={index}
                fill={color ?? chartColors[index % chartColors.length]}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
