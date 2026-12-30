import { useState } from 'react'
import { LoaderCircle, RotateCcw, ScanLine } from 'lucide-react'
import { bestCategory, classes, type Scores, type ResultState } from '../types/classification'

const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 })
// UI guidance threshold, not a measured model performance target.
const warningThreshold = 0.6

function ProbabilityChart({ scores }: { scores: Scores }) {
  const [active, setActive] = useState(bestCategory(scores))
  return (
    <fieldset className="mt-6 min-w-0">
      <legend className="mb-2 text-sm text-emerald-100">Select a category to inspect its probability</legend>
      {classes.map(key => (
        <button key={key} aria-pressed={key === active} onClick={() => setActive(key)}
          className="grid min-h-11 w-full cursor-pointer grid-cols-[4rem_1fr_4rem] items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-white/10 aria-pressed:bg-white/15">
          <span className="capitalize">{key}</span>
          <span className="h-2 overflow-hidden rounded-full bg-white/20">
            <span className="block h-full rounded-full bg-emerald-200" style={{ width: scores[key] * 100 + '%' }} />
          </span>
          <span className="text-right tabular-nums">{percent.format(scores[key])}</span>
        </button>
      ))}
      <p aria-live="polite" className="mt-2 text-sm text-emerald-100">
        <span className="capitalize">{active}</span> · {(scores[active] * 100).toFixed(2)}% probability
      </p>
    </fieldset>
  )
}

export function ClassificationResults({ state, reset, useDemo }: {
  state: ResultState
  reset: () => void
  useDemo: () => void
}) {
  if (state.status === 'error') return (
    <div role="alert" className="my-auto py-10">
      <p>{state.message}</p>
      <button className="mt-4 min-h-11 cursor-pointer underline" onClick={useDemo}>Switch to development demo</button>
    </div>
  )
  if (state.status !== 'success') return (
    <div role="status" className="my-auto flex flex-col items-center gap-5 py-16 text-center text-emerald-100">
      {state.status === 'loading' ? <><LoaderCircle className="motion-safe:animate-spin" />Processing…</>
        : <><ScanLine size={48} strokeWidth={1.2} />Results will appear here after you run classification.</>}
    </div>
  )
  const { probabilities, durationMs } = state.prediction
  const category = bestCategory(probabilities)
  const confidence = probabilities[category]
  return (
    <>
      <div role="status">
        <p className="text-sm font-semibold text-emerald-200">{state.demo ? 'Simulated result · Unrelated to your image' : 'MobileNetV2 prediction'}</p>
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-serif text-5xl capitalize">{category}</h3>
          <span>{percent.format(confidence)} confidence</span>
        </div>
        <p className="mt-2 text-sm text-emerald-100">{state.demo ? 'Simulated inference' : 'Inference'} · {durationMs} ms</p>
        {confidence < warningThreshold && <p className="mt-4 rounded-lg bg-amber-100 p-3 text-sm text-amber-950">
          Low confidence (below 60%). {state.demo ? 'This example illustrates an uncertain result.' : 'Try a clearer photo with one item in focus.'}
        </p>}
      </div>
      <ProbabilityChart scores={probabilities} />
      <button className="mt-5 flex min-h-11 cursor-pointer items-center gap-2 font-semibold hover:underline" onClick={reset}>
        <RotateCcw size={16} />Classify another image
      </button>
    </>
  )
}
