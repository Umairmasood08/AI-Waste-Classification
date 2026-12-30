import { useState } from 'react'
import { rows } from '../data/research'

export function ConfusionMatrix() {
  const [active, setActive] = useState([0, 2])
  const [relative, setRelative] = useState(false)
  const [r, c] = active
  const actual = rows[r]
  const hits = actual.predicted[c]
  const explanation = `${hits} of ${actual.test} ${actual.name.toLowerCase()} images (${(100 * hits / actual.test).toFixed(1)}%) were ${r === c ? 'correctly classified' : 'misclassified'} as ${rows[c].name.toLowerCase()}.`
  return (
    <div className="min-w-0">
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={relative} onChange={e => setRelative(e.target.checked)} className="size-4 accent-emerald-800" />
        Show share of each true class
      </label>
      <table className="w-full table-fixed border-separate border-spacing-0.5 text-xs sm:text-sm">
        <caption className="py-3 text-sm">Rows show true materials. Columns show predictions.</caption>
        <thead><tr><th scope="col" className="w-14 text-left sm:w-20">True</th>
          {rows.map(row => <th key={row.name} scope="col" className="h-20 align-bottom sm:h-auto">
            <span className="inline-block rotate-180 py-1 [writing-mode:vertical-rl] sm:rotate-0 sm:[writing-mode:horizontal-tb]">{row.name}</span>
          </th>)}
        </tr></thead>
        <tbody>{rows.map((row, i) => (
          <tr key={row.name}>
            <th scope="row" className="text-left">{row.name}</th>
            {row.predicted.map((count, j) => {
              const selected = i === r && j === c
              const label = `True ${row.name}, predicted ${rows[j].name}, ${count} of ${row.test}`
              const inspect = () => setActive([i, j])
              return (
                <td key={j}>
                  <button aria-label={label} aria-describedby={selected ? 'matrix-tip' : undefined}
                    onFocus={inspect} onMouseEnter={inspect} onClick={inspect}
                    className={`h-12 w-full cursor-pointer rounded-md text-[11px] tabular-nums sm:text-base
                      ${selected ? 'ring-2 ring-emerald-950 ring-offset-1' : ''}
                      ${i === j ? 'bg-emerald-900 text-white' : count ? 'bg-[#eed9b8] text-amber-950' : 'bg-stone-100 text-stone-600'}`}>
                    {relative ? (count / row.test * 100).toFixed(1) + '%' : count}
                  </button>
                </td>
              )
            })}
          </tr>
        ))}</tbody>
      </table>
      <div className="mt-4 rounded-xl bg-[#10392e] p-4 text-sm text-white" aria-live="polite">
        <span role="tooltip" id="matrix-tip">{explanation}</span>
      </div>
    </div>
  )
}
