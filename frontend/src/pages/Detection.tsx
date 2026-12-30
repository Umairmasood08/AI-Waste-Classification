import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Scan } from 'lucide-react'
import photo from '../assets/materials.jpg'
import { ImageInput } from '../components/ImageInput'
import { DetectionResults, ObjectBoxes } from '../components/DetectionResults'
import { samples } from '../fixtures/detection'
import { detect, detectionEndpoint } from '../services/detection'
import { validateImage } from '../services/image'
import type { DetectionState } from '../types/detection'

type Mode = 'live' | keyof typeof samples

export function Detection() {
  const [mode, setMode] = useState<Mode>(detectionEndpoint ? 'live' : 'scene')
  const [upload, setUpload] = useState<File | null>(null)
  const [sample, setSample] = useState<File | null>(null)
  const [state, setState] = useState<DetectionState>({ status: 'empty' })
  const [selected, select] = useState(0)
  const [visible, show] = useState(true)
  const operation = useRef<AbortController | null>(null)
  const browse = useRef<HTMLButtonElement>(null)
  const file = sample ?? upload
  const demo = mode !== 'live'
  const busy = state.status === 'loading' || state.status === 'checking'
  const objects = state.status === 'success' ? state.report.detections : []

  useEffect(() => () => operation.current?.abort(), [])

  function clear() {
    operation.current?.abort()
    setSample(null)
    setState({ status: 'empty' })
    select(0)
    show(true)
  }

  function remove() {
    clear()
    setUpload(null)
    requestAnimationFrame(() => browse.current?.focus())
  }

  async function choose(files: FileList) {
    clear()
    setUpload(null)
    if (files.length !== 1) {
      setState({ status: 'error', message: 'Choose one scene at a time.' })
      return
    }
    const next = files[0]
    const controller = new AbortController()
    operation.current = controller
    setState({ status: 'checking' })
    try {
      await validateImage(next)
      if (controller.signal.aborted) return
      setUpload(next)
      setState({ status: 'empty' })
    } catch (error) {
      if (!controller.signal.aborted) setState({ status: 'error', message: error instanceof Error ? error.message : 'Invalid image.' })
    }
  }

  async function run() {
    if (busy || (!demo && !upload)) return
    clear()
    const controller = new AbortController()
    operation.current = controller
    const { signal } = controller
    setState({ status: 'loading' })
    try {
      if (mode !== 'live') {
        const response = await fetch(photo, { signal })
        if (!response.ok) throw new Error('Sample unavailable')
        const scene = new File([await response.blob()], 'demo-scene.jpg', { type: 'image/jpeg' })
        await validateImage(scene)
        await new Promise(resolve => window.setTimeout(resolve, 400))
        if (signal.aborted) return
        setSample(scene)
        setState({ status: 'success', report: samples[mode], demo: true })
      } else if (upload) {
        const report = await detect(upload, signal)
        if (!signal.aborted) setState({ status: 'success', report, demo: false })
      }
    } catch {
      if (!signal.aborted) setState({ status: 'error', message: demo
        ? 'Unable to load the sample scene. Please retry.'
        : 'Detection failed or returned invalid results. Retry or choose a development demo.' })
    }
  }

  return (
    <>
      <title>Multi-Object Detection | EcoVision AI</title>
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-emerald-800">YOLO11n / MobileNetV2</p>
      <h1 className="editorial mt-4 text-[clamp(2.25rem,10vw,4.5rem)] leading-tight">Multi-object <em className="text-emerald-700">detection</em></h1>
      <p className="mt-4 max-w-xl leading-relaxed">The trained pipeline pairs waste detection with crop classification. Select a box or an object in the list to examine its crop and compare both confidence scores.</p>
      <div className="my-7 flex flex-wrap items-center justify-between gap-4 border-y border-emerald-950/20 py-5">
        <div role="status" className="max-w-xl text-sm leading-relaxed">
          <strong>{demo ? 'Development demo · Simulated detections' : 'Live detection'}</strong>
          <p>{demo ? 'Uploads are previewed locally. The demo uses a separate sample photo with hand-placed boxes. No AI runs.' : 'Detecting objects sends your image to the configured service.'}</p>
        </div>
        <label className="flex w-full flex-wrap items-center gap-2 text-sm font-semibold sm:w-auto">
          Mode
          <select value={mode} onChange={event => { clear(); setMode(event.target.value as Mode) }}
            className="min-h-11 max-w-full rounded-lg border border-emerald-900/40 bg-white px-3">
            {detectionEndpoint && <option value="live">Live API</option>}
            <option value="scene">Demo · Sample scene</option>
            <option value="none">Demo · No detections</option>
          </select>
        </label>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[1.25fr_1fr]">
        <section className="min-w-0 rounded-3xl border border-emerald-950/15 bg-white p-4 sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="editorial text-3xl">{sample ? 'Simulated scene' : 'Your photograph'}</h2>
            {objects.length > 0 && <button aria-pressed={visible} onClick={() => show(!visible)}
              className="min-h-11 cursor-pointer rounded-full border border-emerald-900 px-4 text-sm font-semibold aria-pressed:bg-emerald-100">
              Show boxes · {visible ? 'On' : 'Off'}
            </button>}
          </div>
          <ImageInput file={file} checking={state.status === 'checking'} onFiles={choose}
            previewAlt={sample ? 'Demo scene with plastic and glass bottles, a can, newspapers and a banana peel' : undefined}
            onRemove={sample && upload ? clear : remove} browseRef={browse}
            overlay={visible && objects.length > 0 ? <ObjectBoxes objects={objects} selected={selected} select={select} /> : null} />
          {sample && upload ?
            <button className="min-h-11 cursor-pointer underline" onClick={clear}>Return to my upload</button> :
            <button disabled={busy || (!demo && !upload)} onClick={run}
              className="mt-5 flex min-h-13 w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-[#10392e] px-3 font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-[#52675e]">
              <Scan size={18} />{busy ? 'Processing…' : demo ? 'Run sample demo' : 'Detect objects'}
            </button>}
        </section>
        <section aria-label="Detection results" className="flex min-h-96 min-w-0 flex-col rounded-3xl bg-[#10392e] p-5 text-white sm:p-8">
          <h2 className="font-serif text-3xl">{demo ? 'Demo results' : 'Detection results'}</h2>
          <DetectionResults state={state} file={file} selected={selected} select={select} />
        </section>
      </div>
      <section className="mt-12 grid gap-5 border-t border-emerald-950/20 pt-8 md:grid-cols-[1fr_2fr]">
        <h2 className="editorial text-3xl">Experimental hybrid detection</h2>
        <p className="leading-relaxed">YOLO11n may miss small or overlapping items. MobileNetV2 assigns each crop one of five materials, even for unfamiliar objects. A strong detection score does not guarantee the correct material. The <Link to="/research" className="font-semibold underline">published results</Link> compare both stages and show how tuning overlap suppression changed validation precision and recall.</p>
      </section>
    </>
  )
}
