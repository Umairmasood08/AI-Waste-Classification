import { ChartColumn } from 'lucide-react'
import { Page } from '../components/Page'

// Held-out test results from reports/phase-3.md
const results = [
  ['Plastic', '0.8954', 210],
  ['Paper', '0.9908', 164],
  ['Glass', '0.8858', 138],
  ['Metal', '0.9330', 180],
  ['Organic', '0.9881', 127],
] as const

export function Research() {
  return (
      <Page icon={ChartColumn} title="Research & Results"
        intro="The Phase 3 MobileNetV2 classifier achieved 93.53% accuracy and 0.9386 macro F1 on 819 held-out images.">
        <h2>Test performance by category</h2>
        <table className="my-5 w-full text-left tabular-nums">
          <thead><tr><th>Category</th><th>F1 score</th><th>Images</th></tr></thead>
          <tbody>
            {results.map(([name, f1, count]) => (
              <tr key={name} className="border-t border-slate-200">
                <th scope="row" className="py-3 text-emerald-800">{name}</th><td>{f1}</td><td>{count}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>The most frequent error was predicting glass for plastic, accounting for 19 of the 210 plastic images.</p>
        <p className="mt-4 text-sm text-slate-600">Source: reports/phase-3.md · MobileNetV2 test confusion matrix and class metrics</p>
      </Page>
  )
}
