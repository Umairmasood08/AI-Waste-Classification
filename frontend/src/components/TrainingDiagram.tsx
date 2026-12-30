import { useState } from 'react'
import { LockKeyhole, SlidersHorizontal } from 'lucide-react'

const groups = [
  ['Early features', 'Blocks 0–13'],
  ['Final features', 'Blocks 14–18'],
  ['Classifier head', 'Five outputs'],
]

export function TrainingDiagram() {
  const [fine, setFine] = useState(false)
  return (
    <section className="my-16 grid gap-8 lg:grid-cols-[2fr_3fr] lg:items-center">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-emerald-800">Transfer learning</p>
        <h2 className="editorial my-4 text-4xl sm:text-5xl">What changes during training?</h2>
        <p>MobileNetV2 started with weights learned from ImageNet, a large collection of labeled photos. Its backbone extracts visual patterns such as edges and textures.</p>
        <p className="mt-4">The project reused those features and replaced the final layer with a new five-material classifier. Reusing knowledge from an earlier task is called transfer learning.</p>
      </div>
      <figure className="min-w-0 rounded-3xl border border-emerald-950/15 bg-white p-5 sm:p-8">
        <figcaption className="mb-5 text-sm font-semibold">MobileNetV2 · Simplified network diagram</figcaption>
        <div className="flex flex-wrap gap-2">
          {['1. Train head', '2. Fine-tune'].map((label, i) => (
            <button key={label} aria-pressed={fine === Boolean(i)} onClick={() => setFine(Boolean(i))}
              className="min-h-11 flex-1 cursor-pointer rounded-full border border-emerald-900 px-3 text-sm font-semibold aria-pressed:bg-[#10392e] aria-pressed:text-white">
              {label}
            </button>
          ))}
        </div>
        <div aria-live="polite" aria-atomic="true">
          <ol className="my-6 grid gap-3 sm:grid-cols-3">
            {groups.map(([name, detail], i) => {
              const trainable = i === 2 || (fine && i === 1)
              const Icon = trainable ? SlidersHorizontal : LockKeyhole
              return (
                <li key={name} className={`rounded-xl p-3 text-sm motion-safe:transition-colors ${trainable ? 'bg-emerald-100 text-emerald-950' : 'bg-stone-100 text-stone-700'}`}>
                  <strong>{name}</strong>
                  <p className="text-xs">{detail}</p>
                  <svg viewBox="0 0 120 64" aria-hidden="true" className="my-3 h-14 w-full">
                    {[12,32,52].map(y => [8,24,40,56].map(end =>
                      <line key={end} x1="20" x2="100" y1={y} y2={end} stroke="currentColor" opacity=".35" />))}
                    {[12,32,52].map(y => <circle key={y} cx="20" cy={y} r="5" fill="currentColor" />)}
                    {[8,24,40,56].map(y => <circle key={y} cx="100" cy={y} r="5" fill="currentColor" />)}
                  </svg>
                  <span className="flex items-center gap-2 font-semibold"><Icon size={16} />{trainable ? 'Trainable' : 'Frozen'}</span>
                </li>
              )
            })}
          </ol>
          <p>{fine
            ? 'Six more epochs. The last five feature blocks and head adapt together at a lower learning rate. Earlier blocks stay fixed.'
            : 'Four epochs. Only the new head learns. The frozen backbone still processes each photo, but its weights stay fixed.'}</p>
        </div>
        <p className="mt-3 text-sm text-stone-600">One epoch is one pass through the training set. Nodes represent groups of operations, not exact neuron counts.</p>
      </figure>
    </section>
  )
}
