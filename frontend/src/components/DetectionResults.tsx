import { useEffect, useRef } from 'react'
import { Scan, LoaderCircle } from 'lucide-react'
import { classes } from '../types/classification'
import { colors, type Box, type Detection, type DetectionState } from '../types/detection'

type Selection = { selected: number; select: (index: number) => void }
const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 })

export function ObjectBoxes({ objects, selected, select }: Selection & { objects: Detection[] }) {
  return objects.map(({ box, category }, index) => (
    <button key={index} type="button" aria-label={`Select object ${index + 1}, ${category}`}
      aria-pressed={selected === index} onClick={() => select(index)}
      className="absolute cursor-pointer border-2 shadow-[0_0_0_1px_white] hover:bg-white/20 aria-pressed:z-10 aria-pressed:ring-2 aria-pressed:ring-white focus-visible:z-20"
      style={{
        left: box.x * 100 + '%', top: box.y * 100 + '%',
        width: box.width * 100 + '%', height: box.height * 100 + '%',
        borderColor: colors[category],
      }}>
      <span className="absolute top-0 left-0 max-w-full truncate px-1 text-xs font-semibold text-white capitalize"
        style={{ backgroundColor: colors[category] }}>
        {index + 1}<span className="hidden sm:inline"> {category}</span>
      </span>
    </button>
  ))
}

function ObjectCrop({ file, box }: { file: File; box: Box }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      const target = canvas.current
      if (!target) return
      const w = image.naturalWidth
      const h = image.naturalHeight
      const width = box.width * w
      const height = box.height * h
      const scale = Math.min(320 / width, 320 / height)
      target.width = Math.max(1, Math.round(width * scale))
      target.height = Math.max(1, Math.round(height * scale))
      target.getContext('2d')?.drawImage(image, box.x * w, box.y * h, width, height, 0, 0, target.width, target.height)
    }
    image.src = url
    return () => {
      image.onload = null
      URL.revokeObjectURL(url)
    }
  }, [file, box])
  return <canvas ref={canvas} role="img" aria-label="Selected object crop" className="size-24 rounded-xl bg-[#f4f2eb] object-contain" />
}

export function DetectionResults({ state, file, selected, select }: Selection & {
  state: DetectionState; file: File | null
}) {
  if (state.status === 'error') return <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-red-900">{state.message}</p>
  if (state.status !== 'success' || !file) {
    const busy = state.status === 'loading' || state.status === 'checking'
    return (
      <div role="status" className="my-auto flex flex-col items-center gap-4 py-14 text-center text-emerald-100">
        {busy ? <LoaderCircle className="motion-safe:animate-spin" /> : <Scan size={44} strokeWidth={1.4} />}
        {busy ? (state.status === 'checking' ? 'Checking image…' : 'Processing scene…') : 'Object counts, crops and confidence scores will appear here.'}
      </div>
    )
  }
  const { detections, durationMs } = state.report
  const current = detections[selected]
  return (
    <>
      <div role="status" className="mt-5">
        {state.demo && <p className="mb-3 font-semibold text-emerald-200">Simulation · All scores, boxes and times are examples.</p>}
        <p className="flex flex-wrap items-center justify-between gap-2">
          <strong>{detections.length} {detections.length === 1 ? 'detection' : 'detections'}</strong>
          <span className="text-sm">Processing · {durationMs} ms</span>
        </p>
        {!current && <p className="mt-6">No objects detected. Try better lighting or separate overlapping items.</p>}
      </div>
      {current && <>
        <h3 className="mt-6 text-sm text-emerald-100">Category distribution</h3>
        <ul className="mt-2 flex flex-wrap gap-2">
          {classes.map(category => (
            <li key={category} className="flex items-center gap-2 rounded-md bg-[#faf7ef] px-2 py-1 text-xs font-semibold text-stone-900 capitalize">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: colors[category] }} />
              {category} {detections.filter(item => item.category === category).length}
            </li>
          ))}
        </ul>
        <div aria-live="polite" className="my-6 flex flex-wrap items-center gap-4 border-y border-white/20 py-5">
          <ObjectCrop key={selected} file={file} box={current.box} />
          <div className="min-w-0 flex-1 basis-48">
            <h3 className="mb-3 font-serif text-2xl capitalize">{selected + 1}. {current.category}</h3>
            <p className="flex flex-wrap justify-between gap-1 text-sm">YOLO11n detection <strong>{percent.format(current.detectionConfidence)}</strong></p>
            <p className="mt-2 flex flex-wrap justify-between gap-1 text-sm">MobileNetV2 classification <strong>{percent.format(current.classificationConfidence)}</strong></p>
          </div>
        </div>
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm text-emerald-100">Inspect an object</legend>
          <div className="flex max-h-48 flex-wrap gap-2 overflow-auto p-1">
            {detections.map(({ category }, index) => (
              <button key={index} onClick={() => select(index)} aria-pressed={selected === index}
                className="min-h-11 cursor-pointer rounded-lg border border-white/40 px-3 text-sm capitalize hover:border-white aria-pressed:bg-emerald-100 aria-pressed:text-emerald-950">
                {index + 1}. {category}
              </button>
            ))}
          </div>
        </fieldset>
      </>}
    </>
  )
}
