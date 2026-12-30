import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { rows, stages } from '../data/research'

const series = {
  distribution: [['train', 'Training'], ['validation', 'Validation'], ['test', 'Test']],
  performance: [['precision', 'Precision'], ['recall', 'Recall'], ['f1', 'F1-score']],
  comparison: [['accuracy', 'Accuracy'], ['macroF1', 'Macro F1']],
} as const
const colors = ['#10392e', '#008460', '#a46128']

export default function ResearchCharts({ kind }: { kind: keyof typeof series }) {
  const [focus, setFocus] = useState('all')
  const comparison = kind === 'comparison'
  const counts = kind === 'distribution'
  const data = comparison ? stages : rows
  const metrics = series[kind]
  return (
    <div className="mt-6 min-w-0">
      <div role="group" aria-label="Choose chart series" className="mb-3 flex flex-wrap gap-2">
        {([['all', 'All'], ...metrics] as const).map(([key, label], i) => (
          <button key={key} aria-pressed={focus === key} onClick={() => setFocus(key)}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-stone-300 px-3 text-sm hover:border-emerald-800 aria-pressed:border-emerald-900 aria-pressed:bg-emerald-50 aria-pressed:font-semibold">
            {i > 0 && <span className="size-2.5 rounded-full" style={{ background: colors[i - 1] }} />}{label}
          </button>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={comparison ? 200 : counts ? 265 : 350}>
        <BarChart<(typeof data)[number]> data={data} layout="vertical" margin={{ right: 22, left: 0 }}>
          <CartesianGrid horizontal={false} stroke="#dce4dc" />
          <XAxis type="number" domain={[0, counts ? 'auto' : 100]} unit={counts ? '' : '%'}
            tick={{ fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={12} />
          <YAxis type="category" dataKey="name" width={comparison ? 83 : 64}
            tick={{ fontSize: 12, fill: '#10392e' }} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: '#e7eee5' }} wrapperStyle={{ fontSize: 12, maxWidth: '100%' }} />
          {metrics.map(([key, label], i) => (focus === 'all' || focus === key) &&
            <Bar key={key} dataKey={key} name={label} unit={counts ? '' : '%'} fill={colors[i]}
              stackId={counts ? 'split' : undefined} maxBarSize={23} isAnimationActive={false} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
