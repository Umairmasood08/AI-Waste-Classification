import { lazy, Suspense } from 'react'
import { ArrowUpRight } from 'lucide-react'
import curves from '../assets/phase-3-curves.png'
import { ConfusionMatrix } from '../components/ConfusionMatrix'
import { collection, mistakes, outcomes, rows, stages, total, training } from '../data/research'

const Charts = lazy(() => import('../components/ResearchCharts'))
const heading = 'editorial mb-5 text-4xl leading-tight sm:text-5xl'
const section = 'border-t border-emerald-950/20 py-12 md:py-16'
const number = (n: number) => n.toLocaleString('en')
const pending = [
  ['YOLO11n detection', 'The CPU check used COCO-pretrained weights on a sample photo. Waste-specific bounding-box annotations and detection precision, recall and mean average precision (mAP) are pending.'],
  ['Initial hybrid evaluation', 'End-to-end results for detection, cropping and material classification are pending. Missed objects never reach the classifier. A poor crop can remove useful cues. The demo uses hand-drawn boxes.'],
  ['CPU vs. GPU inference', 'Comparable inference latency and throughput are pending. A fair test needs the same checkpoint, inputs, batch size and timing boundaries on both devices.'],
]

function ClassTable({ split = false }: { split?: boolean }) {
  const columns = split ? ['Train', 'Valid.', 'Test', 'Total'] : ['Precision', 'Recall', 'F1', 'Test']
  return (
    <table className="mt-5 w-full text-right text-[11px] tabular-nums sm:text-sm">
      <caption className="pb-3 text-left text-sm">{split ? 'Image counts by split' : 'Test scores and number of test images'}</caption>
      <thead><tr><th scope="col" className="text-left">Class</th>
        {columns.map(key => <th key={key} scope="col">{key}</th>)}</tr></thead>
      <tbody>{rows.map(row => (
        <tr key={row.name} className="border-t border-emerald-950/15">
          <th scope="row" className="py-3 text-left">{row.name}</th>
          {(split ? [row.train, row.validation, row.test, row.total].map(number)
            : [row.precision, row.recall, row.f1].map(n => n.toFixed(2) + '%').concat(String(row.test)))
            .map((value, i) => <td key={columns[i]}>{value}</td>)}
        </tr>
      ))}</tbody>
    </table>
  )
}

export function Research() {
  const top = mistakes[0]
  const errors = mistakes.reduce((sum, row) => sum + row.count, 0)
  return (
    <article className="leading-relaxed">
      <title>Research &amp; Results | EcoVision AI</title>
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-emerald-800">Phase 3 / MobileNetV2</p>
      <h1 className="editorial mt-5 text-5xl leading-tight sm:text-7xl">Research <em className="text-emerald-700">&amp; results</em></h1>
      <p className="mt-5 max-w-2xl text-lg">The fine-tuned classifier exceeded both proposal targets on {total('test')} held-out images. These results measure single-image classification only.</p>
      <div className="my-10 grid gap-8 rounded-3xl bg-[#10392e] p-7 text-white sm:grid-cols-2 md:p-12">
        {outcomes.map(({ name, achieved, target }) => (
          <div key={name}>
            <h2 className="text-emerald-100">{name}</h2>
            <p className="my-3 font-serif text-6xl tracking-tight lg:text-8xl">{achieved}%</p>
            <p className="text-sm">Target {target}% · +{(achieved - target).toFixed(2)} percentage points</p>
          </div>
        ))}
      </div>
      <section className={section}>
        <h2 className={heading}>From collection to test set</h2>
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <div className="min-w-0">
            <p>RealWaste supplied {number(collection.realWaste)} images and TrashNet supplied {number(collection.trashNet)}. Food organics and vegetation form one organic class. The team excluded cardboard, textiles and general trash.</p>
            <p className="mt-4">Cleaning removed {number(collection.excluded)} out-of-scope images, {collection.duplicate} same-label near-duplicate and {collection.conflicting} images with conflicting labels. Automated checks found no corrupt, undersized or near-solid images among the candidates.</p>
            <p className="mt-4">The remaining <strong>{number(total('total'))} images</strong> were split within each class using seed {collection.seed}.</p>
            <dl className="mt-6 flex flex-wrap gap-5">
              {([['Training', 'train', 70], ['Validation', 'validation', 15], ['Test', 'test', 15]] as const).map(([label, key, ratio]) => (
                <div key={key}><dt className="text-sm">{label} · {ratio}%</dt><dd className="editorial text-3xl">{number(total(key))}</dd></div>
              ))}
            </dl>
            <ClassTable split />
          </div>
          <div className="min-w-0">
            <h3 className="font-serif text-2xl">Class distribution</h3>
            <Suspense fallback="Loading distribution…"><Charts kind="distribution" /></Suspense>
            <p className="text-sm">All organic examples came from RealWaste. A new source would help test how well the model generalizes.</p>
          </div>
        </div>
      </section>
      <section className={section}>
        <h2 className={heading}>What changed after fine-tuning?</h2>
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="min-w-0">
            <p>Validation scores at each selected checkpoint. Select a metric to compare stages on the same scale.</p>
            <Suspense fallback="Loading comparison…"><Charts kind="comparison" /></Suspense>
          </div>
          <div>
            {stages.map(stage => (
              <div key={stage.name} className="mb-5 border-l-2 border-emerald-700 pl-5">
                <h3 className="font-serif text-2xl">{stage.name}</h3>
                <p>Selected epoch {stage.selected} of {stage.epochs}</p>
                <p>{stage.accuracy.toFixed(2)}% validation accuracy · {stage.macroF1.toFixed(2)}% macro F1</p>
              </div>
            ))}
            <p>Validation accuracy rose by {(stages[1].accuracy - stages[0].accuracy).toFixed(2)} percentage points. Selection prioritized macro F1 and used accuracy to break ties. Only the fine-tuned checkpoint was tested on the held-out set.</p>
          </div>
        </div>
      </section>
      <section className={section}>
        <h2 className={heading}>Performance by material</h2>
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div className="min-w-0"><Suspense fallback="Loading class metrics…"><Charts kind="performance" /></Suspense></div>
          <div className="min-w-0">
            <p>Precision asks how often a predicted label was right. Recall asks how many true examples the model found. F1 is their harmonic mean. Macro F1 weights all five classes equally.</p>
            <ClassTable />
          </div>
        </div>
      </section>
      <section className={`${section} grid items-start gap-8 lg:grid-cols-2`}>
        <div>
          <h2 className={heading}>Where the classifier struggled</h2>
          <p>Of {errors} mistakes, {top.count} were {top.actual.toLowerCase()} images classified as {top.predicted.toLowerCase()}. This was the most frequent error. The counts alone cannot explain its cause.</p>
          <h3 className="mt-7 font-serif text-2xl">Confusion matrix</h3>
          <p className="mt-2">Green cells show correct labels. Amber cells show mistakes. Hover, focus or tap a cell to inspect it.</p>
        </div>
        <ConfusionMatrix />
      </section>
      <section className={section}>
        <h2 className={heading}>Training record</h2>
        <div className="grid gap-8 lg:grid-cols-[1fr_1.5fr]">
          <div>
            <p>{training.framework} · NVIDIA {training.hardware} · Batch size {training.batch}</p>
            <p className="my-4">Training took about {training.duration}. The classifier head trained first with frozen ImageNet features. Fine-tuning then updated the last five feature blocks and the head at a lower learning rate.</p>
            <p>The FP32 GPU benchmark measured {training.headRate} images/s during head training and {training.fineRate} images/s during fine-tuning. These rates measure training only.</p>
          </div>
          <figure>
            <a href={curves} target="_blank" rel="noreferrer" className="block text-emerald-900">
              <img src={curves} loading="lazy" alt="Recorded training loss, validation accuracy and macro F1 across both stages. The dashed line marks the start of fine-tuning." />
              <span className="mt-3 inline-flex items-center gap-2 underline">Open original curves in a new tab <ArrowUpRight size={16} /></span>
            </a>
            <figcaption className="text-sm">Phase 3 figure · Raw epoch history pending in this checkout.</figcaption>
          </figure>
        </div>
      </section>
      <section className={section}>
        <h2 className={heading}>Evaluations still pending</h2>
        <div className="grid gap-7 lg:grid-cols-3">
          {pending.map(([name, text]) => <div key={name}><h3 className="mb-3 font-serif text-2xl">{name}</h3><p>{text}</p></div>)}
        </div>
      </section>
      <section className="rounded-2xl bg-[#e5ebdc] p-6 sm:p-10">
        <h2 className="editorial mb-4 text-3xl">Next experiments</h2>
        <p className="max-w-3xl">Visual review covered {collection.spotCheck} images. Review the plastic and glass errors for label issues, reflections and occlusion. Then collect independent examples and annotate mixed scenes with boxes and materials. Compare classification on manually cropped objects with classification on detector crops to isolate localization errors.</p>
      </section>
      <p className="mt-6 break-words text-sm text-stone-700">Sources · README.md, reports/phase-3.md and reports/phase-3-curves.png</p>
    </article>
  )
}
