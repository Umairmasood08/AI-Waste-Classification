import { ArrowUpRight } from 'lucide-react'
import { audit, crops, detector, figures, hybrid, revision, validation, type Comparison } from '../data/detectionResearch'

const section = 'border-t border-emerald-950/20 py-10 space-y-5'
const heading = 'editorial text-4xl leading-tight sm:text-5xl'
const count = (value: number) => value.toLocaleString('en')

function ComparisonTable({ title, data, labels = ['Before', 'After'] }: {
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

export function DetectionResearch() {
  return (
    <>
      <section id="detection-test" className={section}>
        <p className="font-mono text-xs uppercase tracking-widest text-emerald-800">Fixed test · Phases 4–6</p>
        <h2 className={heading}>Finding waste and identifying materials</h2>
        <p>Both pipelines ran on the same {audit.test} previously evaluated scenes with {count(audit.testBoxes)} annotated boxes. The original paired Phase 4 YOLO11n with the standalone classifier. The improved pipeline paired Phase 6A YOLO11n with the Phase 6B crop classifier and added 5% crop padding. A later training attempt did not improve validation scores, so the team kept these checkpoints.</p>
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <div className="space-y-4">
            <ComparisonTable title="YOLO11n · Object detection" data={detector} />
            <p>Detection scores treat all waste as one class. Mean average precision measures box quality at 50% intersection over union (IoU) and across thresholds from 50% to 95%.</p>
            <ComparisonTable title="MobileNetV2 · Matched boxes only" data={[crops]} />
            <p>Crop accuracy excludes missed objects and extra predictions. The standalone test uses a separate collection of whole images.</p>
          </div>
          <div className="space-y-4">
            <ComparisonTable title="Hybrid · End to end" data={hybrid} />
            <p>A correct prediction needs a one-to-one box match at IoU ≥ 0.50 and the right material. Missed objects reduce recall. Extra predictions reduce precision.</p>
          </div>
        </div>
      </section>
      <section className={section}>
        <p className="font-mono text-xs uppercase tracking-widest text-emerald-800">Validation only · Phase 7C</p>
        <h2 className={heading}>Fewer duplicate detections</h2>
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <div className="space-y-4">
            <p>The team compared nine settings on {audit.validation} validation scenes with {count(audit.validationBoxes)} boxes. Lowering the overlap threshold for non-maximum suppression (NMS) removed more overlapping predictions. Precision and F1 rose while recall fell slightly.</p>
            <p>The selected pipeline keeps 416 px input, 0.25 confidence and 5% padding. The fixed test above used NMS 0.70. No test score is available for the new 0.50 setting.</p>
          </div>
          <ComparisonTable title="Hybrid validation" labels={['NMS 0.70', 'NMS 0.50']} data={validation} />
        </div>
      </section>
      <section className="space-y-4 rounded-2xl bg-[#10392e] p-6 text-white sm:p-10">
        <h2 className="editorial text-3xl">Detection dataset audit</h2>
        <p>Phase 7B checked {count(audit.train)} training, {audit.validation} validation and {audit.test} test images. It found no missing or empty labels, invalid boxes, source count mismatches or exact or near duplicates across splits. Lighting varied widely, with {audit.bright} very bright and {audit.dark} very dark images.</p>
        <p>Reviewers found inconsistent labeling of whole items and parts but verified no corrections. Phase 7D.1 added {audit.repeats} repeated training entries for images containing paper without organic waste. The training exposure ratio fell from {audit.ratio[0].toFixed(2)}:1 to {audit.ratio[1]}:1. Model performance after resampling remains unverified. The {audit.reserved}-image holdout remains unused.</p>
      </section>
      <section className={section}>
        <h2 className={heading}>Research figures</h2>
        <p>Open any original figure at full size. In the fixed-test examples, green marks annotations and red marks predictions.</p>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(figures).map(([file, label]) => (
            <a key={file} href={`/reports/${file}`} target="_blank" rel="noreferrer"
              className="overflow-hidden rounded-2xl border border-emerald-950/20 bg-white hover:border-emerald-700">
              <img className="aspect-video w-full object-contain" loading="lazy" src={`/reports/${file}`} alt="" />
              <span className="flex items-center justify-between gap-2 bg-[#e5ebdc] p-4 text-sm font-semibold">{label}<ArrowUpRight size={17} className="shrink-0" /></span>
            </a>
          ))}
        </div>
        <p className="text-sm">Source · <a className="underline" href={`https://github.com/Umairmasood08/AI-Waste-Classification/tree/${revision}/reports`}>Research reports at {revision}</a> · Phases 3–7D.1 and cycle-evaluation.md</p>
      </section>
    </>
  )
}
