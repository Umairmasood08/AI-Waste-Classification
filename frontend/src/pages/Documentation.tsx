import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUpRight, ChevronDown, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ComparisonTable } from '../components/ComparisonTable'
import curves from '../assets/phase-3-curves.png'
import { collection, outcomes, rows, stages, total, training } from '../data/research'
import { audit, crops, detector, figures, hybrid, revision, validation } from '../data/detectionResearch'

const repo = 'https://github.com/Umairmasood08/AI-Waste-Classification'
const snapshot = repo + '/tree/' + revision
const sources = [
  ['RealWaste', 'https://doi.org/10.24432/C5SS4G'],
  ['TrashNet', 'https://huggingface.co/datasets/garythung/trashnet'],
  ['Material Identification v2', 'https://www.kaggle.com/datasets/viswaprakash1990/garbage-detection'],
  ['Post-Event Waste', 'https://www.kaggle.com/datasets/sumn2u/posteventwaste'],
] as const

function Flow({ title, steps }: { title: string; steps: string[] }) {
  return (
    <figure className="rounded-2xl bg-[#10392e] p-5 text-white sm:p-7">
      <figcaption className="mb-5 font-mono text-xs uppercase tracking-widest text-emerald-200">{title}</figcaption>
      <ol className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
        {steps.map((step, i) => (
          <li key={step} className="flex flex-1 flex-col items-center gap-2 text-center text-sm sm:flex-row">
            {i > 0 && <ArrowDown aria-hidden="true" size={16} className="shrink-0 text-emerald-300 sm:-rotate-90" />}
            <span className="w-full rounded-xl border border-white/25 bg-white/5 px-2 py-4">{step}</span>
          </li>
        ))}
      </ol>
    </figure>
  )
}

function Snippet({ children }: { children: string }) {
  return <pre tabIndex={0} className="overflow-auto rounded-xl bg-[#102c25] p-5 text-sm leading-7 text-emerald-100"><code>{children}</code></pre>
}

const sections: { id: string; title: string; content: ReactNode }[] = [
  { id: 'overview', title: 'Project overview', content: <>
    <p>A photo of a mixed waste pile can contain several materials. A single image label cannot tell a sorter which item is glass or where the plastic is. EcoVision studies both questions on still photographs.</p>
    <p>The standalone objective was {outcomes[0].target}% test accuracy and {outcomes[1].target}% macro F1. The hybrid experiment measures how many objects the system can both locate and label correctly.</p>
    <p>The scope covers {rows.map(row => row.name.toLowerCase()).join(', ')}. Local recycling rules, safe handling and automated sorting decisions fall outside the project.</p>
    <div className="flex flex-wrap gap-3"><Link to="/classification">Classification demo</Link><Link to="/detection">Detection demo</Link><Link to="/how-it-works">Visual walkthrough</Link></div>
  </> },
  { id: 'datasets', title: 'Datasets & preparation', content: <>
    <p>RealWaste supplied {collection.realWaste} images and TrashNet supplied {collection.trashNet}. Food organics and vegetation share the organic label. Cleaning excluded {collection.excluded} out-of-scope images, {collection.duplicate} same-label duplicate and {collection.conflicting} conflicting images. The team split each class separately with seed {collection.seed}.</p>
    <table className="w-full text-right text-sm tabular-nums">
      <caption>Standalone image splits</caption>
      <thead><tr>{['Material', 'Train', 'Validation', 'Test'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{rows.map(row => <tr key={row.name}><th scope="row">{row.name}</th><td>{row.train}</td><td>{row.validation}</td><td>{row.test}</td></tr>)}</tbody>
      <tfoot><tr><th scope="row">Total</th><td>{total('train')}</td><td>{total('validation')}</td><td>{total('test')}</td></tr></tfoot>
    </table>
    <details><summary>Image preprocessing</summary><p>Training uses random resized crops and horizontal flips. Evaluation resizes and center-crops consistently. Both paths normalize RGB channels and produce 3 × 224 × 224 tensors.</p></details>
    <p>Detection uses Material Identification v2 and Post-Event Waste. Preparation groups related originals and near duplicates, removes classifier overlaps and keeps Post-Event Waste in training. All retained boxes share one waste class. Source material labels remain available for crop training and evaluation.</p>
    <details><summary>Split audit and resampling</summary><p>Phase 7B checked {audit.train} training, {audit.validation} validation and {audit.test} test scenes. It found no invalid boxes or cross-split duplicates. Phase 7D.1 repeated {audit.repeats} training entries containing paper without organic waste. The exposure ratio fell from {audit.ratio[0].toFixed(2)}:1 to {audit.ratio[1]}:1. The team left source labels unchanged. Resampling has no verified performance result yet.</p></details>
  </> },
  { id: 'classifier', title: 'MobileNetV2 & transfer learning', content: <>
    <Flow title="Whole-image classification" steps={['RGB crop', 'MobileNetV2 features', 'Global pooling', 'Five material scores']} />
    <p>MobileNetV2 uses inverted residual blocks. A narrow feature map expands into more channels, a depthwise filter looks for spatial patterns per channel, and a linear projection compresses the result. Compatible blocks add a shortcut from the input.</p>
    <p>Transfer learning starts from ImageNet features. The new classification head learns the five labels while the backbone is frozen. Fine-tuning then updates the last five feature blocks and head at a lower learning rate.</p>
  </> },
  { id: 'hybrid', title: 'YOLO11n & hybrid inference', content: <>
    <Flow title="Multi-object inference" steps={['416 px scene', 'YOLO11n boxes', 'Overlap filtering', 'Padded crops', 'Material per box']} />
    <p>YOLO11n predicts waste locations and confidence across the scene. Non-maximum suppression (NMS) keeps stronger boxes when predictions overlap. Each surviving box gains 5% padding before a crop-trained MobileNetV2 assigns a material.</p>
    <p>Detection confidence concerns the object location. Classification confidence concerns the crop. An object missed at the first stage cannot receive a material label.</p>
  </> },
  { id: 'training', title: 'Training configuration', content: <>
    <p>The standalone run used {training.framework} on an NVIDIA {training.hardware}, batch size {training.batch}, for {training.duration}. Validation macro F1 selected each checkpoint, with accuracy breaking ties.</p>
    <ul>{stages.map(stage => <li key={stage.name}><strong>{stage.name}</strong> · epoch {stage.selected} of {stage.epochs} selected with {stage.macroF1.toFixed(2)}% validation macro F1.</li>)}</ul>
    <p>Phase 6A trained YOLO11n in FP32 with batches of eight at 416 pixels for 50 epochs. Epoch 45 supplied the best validation checkpoint. Phase 6B used annotated crops from training and validation scenes. A later fine-tuning attempt scored lower on validation, so the pipeline retained both Phase 6 checkpoints.</p>
  </> },
  { id: 'results', title: 'Evaluation & results', content: <>
    <p>On {total('test')} standalone test images, MobileNetV2 achieved {outcomes[0].achieved}% accuracy and {outcomes[1].achieved}% macro F1. Macro F1 weights each material equally.</p>
    <p>The fixed test reuses {audit.test} scenes with {audit.testBoxes} boxes. Before pairs the original detector and whole-image classifier. After pairs the extended detector and crop classifier at 0.25 confidence, 5% padding and NMS 0.70.</p>
    <ComparisonTable title="Fixed test · YOLO11n" data={detector} />
    <p>Mean average precision (mAP) measures detection across confidence thresholds. mAP50 uses intersection over union (IoU) of at least 0.50. mAP50–95 averages over increasingly strict overlap thresholds.</p>
    <ComparisonTable title="Fixed test · Matched boxes only" data={[crops]} />
    <p>Crop accuracy excludes misses and extra predictions. End-to-end scoring requires a one-to-one match at IoU ≥ 0.50 and the correct material. Misses reduce recall and extra predictions reduce precision.</p>
    <ComparisonTable title="Fixed test · End to end" data={hybrid} />
    <ComparisonTable title="Validation only · Phase 7C" data={validation} labels={['NMS 0.70', 'NMS 0.50']} />
    <p>Of nine settings tested on {audit.validation} validation scenes with {audit.validationBoxes} boxes, NMS 0.50 improved F1 by trading a little recall for higher precision. No test result is available for that setting.</p>
    <Link to="/research">Explore Research &amp; Results →</Link>
  </> },
  { id: 'limits', title: 'Limitations & next steps', content: <>
    <p>Small or overlapping objects can disappear during detection. A partial crop can hide material cues, and unfamiliar objects still receive one of five labels. Reviewers also found inconsistent whole-item and part annotations.</p>
    <p>Next experiments could compare the revised sampling strategy on validation, review part-level labels and evaluate a locked configuration on the {audit.reserved} reserved images. CPU versus GPU inference benchmarks remain pending. Training throughput cannot answer that question.</p>
  </> },
  { id: 'setup', title: 'Technology & installation', content: <>
    <p>The browser app uses React, TypeScript, React Router, Tailwind CSS, Lucide and Recharts. Vite serves the app and builds static assets. Python, PyTorch and Ultralytics power the separate research workflow.</p>
    <h3>Start the frontend</h3>
    <p>Install Node.js with npm. From a checkout containing the frontend directory, run these commands and open the local URL printed by Vite. The demos work without Python or model weights.</p>
    <Snippet>{`cd frontend
npm ci
npm run dev`}</Snippet>
    <details><summary>Verify and preview a production build</summary>
      <Snippet>{`npm run typecheck
npm run lint
npm run validate:research
npm run build
npm run preview`}</Snippet>
    </details>
    <details><summary>Prepare the Python research environment on Windows</summary>
      <p>Use a separate checkout of the <a href={snapshot}>research snapshot</a>. From its root, create the Python 3.12 environment in PowerShell.</p>
      <Snippet>{String.raw`py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt`}</Snippet>
      <p>Follow the <a href={snapshot + '#readme'}>README archive instructions</a> for both classification ZIPs in data/raw and both detection ZIPs in data/detection_sources. Prepare the classifier manifest before detection so overlaps can be removed.</p>
      <Snippet>{String.raw`.\.venv\Scripts\python.exe -m scripts.prepare_dataset
.\.venv\Scripts\python.exe -m scripts.prepare_detection`}</Snippet>
      <p>The recorded classifier training requires CUDA. With the Phase 6A and 6B checkpoints in place, replace the example path to run hybrid inference locally.</p>
      <Snippet>{String.raw`.\.venv\Scripts\python.exe -m scripts.predict_improved path\to\image.jpg`}</Snippet>
    </details>
  </> },
  { id: 'integration', title: 'API integration', content: <>
    <p className="rounded-xl bg-[#eee8da] p-5"><strong>FastAPI is pending.</strong> Leave both URLs empty for local demos. Classification uses fixed examples and detection uses a sample scene with hand-placed boxes. Neither demo sends uploads to a server.</p>
    <p>To connect a compatible service, create <code>frontend/.env.local</code>. Set either variable to the full URL supplied by the service operator. Vite exposes these values to the browser, so keep secrets out of them.</p>
    <Snippet>{`VITE_CLASSIFICATION_URL=
VITE_DETECTION_URL=`}</Snippet>
    <p>Restart Vite or rebuild for deployment. Each configured page defaults to Live API. Running live inference sends the selected image to that service. Choose a demo in the mode selector to stay local.</p>
    <details><summary>What the existing frontend checks</summary>
      <p>The client in <code>src/services/api.ts</code> sends a multipart POST with the image in the <code>file</code> field, uses a 30-second timeout and reads JSON. Both parsers check for a nonnegative durationMs.</p>
      <p><code>parsePrediction</code> checks probabilities for all five classes that sum to one within tolerance. <code>parseDetection</code> checks the detections array, material labels, both confidence scores and normalized boxes within the image. These checks describe the current client. Server routes remain unspecified.</p>
    </details>
  </> },
  { id: 'references', title: 'References & figures', content: <>
    <p><a href={repo}>GitHub repository ↗</a> · <a href={snapshot + '/reports'}>Research reports at {revision} ↗</a></p>
    <ul>{sources.map(([label, url]) => <li key={url}><a href={url}>{label}</a></li>)}</ul>
    <p>See Phase 3 for standalone classification, Phases 4–6 for detection and crop training, cycle-evaluation.md for the fixed test and Phases 7A–7D.1 for diagnostics, validation and sampling.</p>
    <div className="grid gap-4 sm:grid-cols-2">
      {Object.entries({ [curves]: 'Phase 3 · Classifier training', ...figures }).map(([file, label]) => {
        const url = file === curves ? curves : '/reports/' + file
        return <a key={url} href={url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-xl border border-emerald-950/15 bg-white">
          <img loading="lazy" src={url} alt="" className="aspect-video w-full object-contain" />
          <span className="flex items-center justify-between gap-2 bg-[#e5ebdc] p-3 text-sm">{label}<ArrowUpRight size={16} aria-hidden="true" /></span>
        </a>
      })}
    </div>
  </> },
]

function SectionIndex() {
  const toggle = useRef<HTMLButtonElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('overview')
  const [index, setIndex] = useState<string[]>([])

  useEffect(() => {
    const elements = sections.map(({ id }) => document.getElementById(id)!)
    function track() {
      const current = elements.filter(element => element.getBoundingClientRect().top <= 130).pop()
      setActive(current?.id ?? 'overview')
    }
    const frame = requestAnimationFrame(() => {
      const target = elements.find(element => '#' + element.id === location.hash)
      target?.scrollIntoView({ behavior: 'instant' })
      track()
    })
    window.addEventListener('scroll', track, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', track)
    }
  }, [])

  const terms = query.toLowerCase().trim().split(/\s+/)
  const matches = sections.map(({ id, title }, i) => ({ id, title, i }))
    .filter(({ i }) => terms.every(term => (index[i] ?? '').includes(term)))
  return (
    <nav aria-label="Documentation sections" className="sticky top-2 z-10 self-start rounded-2xl border border-emerald-950/15 bg-[#faf7ef] p-4 shadow-sm lg:top-6"
      onKeyDown={event => {
        if (event.key === 'Escape' && open && toggle.current?.offsetWidth) {
          setOpen(false)
          toggle.current.focus()
        }
      }}>
      <button ref={toggle} className="flex w-full items-center justify-between font-semibold lg:hidden" aria-expanded={open} aria-controls="doc-index" onClick={() => setOpen(!open)}>
        Browse sections <ChevronDown size={18} className={open ? 'rotate-180' : ''} />
      </button>
      <div id="doc-index" className={`${open ? 'block' : 'hidden'} mt-4 max-h-[65dvh] overflow-auto p-1 lg:mt-0 lg:block lg:max-h-[88dvh]`}>
        <label className="flex items-center gap-2 rounded-xl bg-[#e5ebdc] px-3 py-3 focus-within:ring-2 focus-within:ring-emerald-800">
          <Search size={17} aria-hidden="true" />
          <input type="search" aria-label="Search documentation" placeholder="Search documentation" className="min-w-0 flex-1 text-base focus-visible:outline-none" value={query}
            onChange={event => {
              if (!index.length) setIndex(sections.map(({ id }) => document.getElementById(id)!.textContent.toLowerCase()))
              setQuery(event.target.value)
            }} />
        </label>
        <p role="status" className="my-3 px-2 font-mono text-xs uppercase tracking-widest text-emerald-800">{matches.length ? matches.length + ' sections' : 'No matching sections'}</p>
        {matches.map(({ id, title, i }) => <a key={id} href={'#' + id} aria-current={active === id ? 'location' : undefined} onClick={() => setOpen(false)}
          className="flex items-baseline gap-3 rounded-lg px-2 py-3 text-sm hover:bg-[#e5ebdc] aria-current:bg-[#10392e] aria-current:text-white">
          <span className="font-mono text-xs">{String(i + 1).padStart(2, '0')}</span>{title}
        </a>)}
      </div>
    </nav>
  )
}

export function Documentation() {
  return (
    <>
      <title>Project Documentation | EcoVision AI</title>
      <header className="mb-10 border-b border-emerald-950/20 pb-9">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-emerald-800">EcoVision AI / Research snapshot {revision}</p>
        <h1 className="editorial my-5 text-[clamp(2.15rem,6vw,5.5rem)] leading-none">Project <em className="text-emerald-700">Documentation</em></h1>
        <p className="max-w-2xl text-lg">Follow a waste image from dataset preparation to a material prediction, review the evidence or set up the demos locally.</p>
      </header>
      <div className="grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-16">
        <SectionIndex />
        <article className="min-w-0 leading-relaxed [overflow-wrap:anywhere] [&_a]:font-medium [&_a]:text-emerald-800 [&_a]:underline [&_a]:underline-offset-4 [&_summary]:cursor-pointer [&_summary]:font-semibold [&_details]:space-y-4 [&_details]:rounded-xl [&_details]:bg-[#e5ebdc] [&_details]:p-5 [&_h3]:font-serif [&_h3]:text-2xl [&_ul]:list-disc [&_ul]:pl-6 [&_tr]:border-b [&_tr]:border-emerald-950/15 [&_th]:py-3 [&_th:first-child]:text-left [&_caption]:text-left [&_caption]:font-serif [&_caption]:text-2xl">
          {sections.map(({ id, title, content }, i) => (
            <section key={id} id={id} tabIndex={-1} aria-labelledby={id + '-heading'} className="mb-10 scroll-mt-24 space-y-5 border-b border-emerald-950/20 pb-10 lg:scroll-mt-8">
              <p className="font-mono text-xs tracking-widest text-emerald-800">/ {String(i + 1).padStart(2, '0')}</p>
              <h2 id={id + '-heading'} className="editorial text-4xl sm:text-5xl">{title}</h2>
              {content}
            </section>
          ))}
        </article>
      </div>
    </>
  )
}
