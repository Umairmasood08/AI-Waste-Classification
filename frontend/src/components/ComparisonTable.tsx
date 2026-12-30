import type { Comparison } from '../data/detectionResearch'

const count = (value: number) => value.toLocaleString('en')

export function ComparisonTable({ title, data, labels = ['Before', 'After'] }: {
  title: string
  data: readonly Comparison[]
  labels?: [string, string]
}) {
  return (
    <table className="w-full text-right text-sm tabular-nums sm:text-base">
      <caption className="mb-3 text-left font-serif text-2xl">{title}</caption>
      <thead><tr className="bg-[#e5ebdc]">
        <th className="p-2 text-left" scope="col">Metric</th>
        {labels.map(label => <th className="p-2" scope="col" key={label}>{label}</th>)}
      </tr></thead>
      <tbody>{data.map(([name, before, after, unit]) => (
        <tr key={name} className="border-b border-emerald-950/15">
          <th className="p-2 text-left font-normal" scope="row">{name}</th>
          {[before, after].map((value, index) => (
            <td key={labels[index]} className="p-2 last:font-semibold last:text-emerald-800">
              {unit === 'count' ? count(value) : value.toFixed(2) + '%'}
            </td>
          ))}
        </tr>
      ))}</tbody>
    </table>
  )
}
