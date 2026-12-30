import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { ImageInput } from '../components/ImageInput'
import { ClassificationResults } from '../components/ClassificationResults'
import { classify, endpoint } from '../services/classification'
import { validateImage } from '../services/image'
import { examples } from '../fixtures/classification'
import type { ResultState } from '../types/classification'

type Mode = 'live' | keyof typeof examples

export function Classification() {
  const [mode, setMode] = useState<Mode>(endpoint ? 'live' : 'clear')
  const [file, setFile] = useState<File | null>(null)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<ResultState>({ status: 'empty' })
  const operation = useRef<AbortController | null>(null)
  const browse = useRef<HTMLButtonElement>(null)
  const demo = mode !== 'live'
  const loading = result.status === 'loading'

  useEffect(() => () => operation.current?.abort(), [])

  function clearResult() {
    operation.current?.abort()
    setResult({ status: 'empty' })
    setChecking(false)
    setError('')
  }

  function reset() {
    clearResult()
    setFile(null)
    requestAnimationFrame(() => browse.current?.focus())
  }

  function changeMode(next: Mode) {
    clearResult()
    setMode(next)
  }

  async function choose(files: FileList) {
    clearResult()
    setFile(null)
    if (files.length !== 1) {
      setError('Choose one image at a time.')
      return
    }
    const next = files[0]
    const controller = new AbortController()
    operation.current = controller
    setChecking(true)
    try {
      await validateImage(next)
      if (!controller.signal.aborted) setFile(next)
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Invalid image.')
    } finally {
      if (!controller.signal.aborted) setChecking(false)
    }
  }

  async function run() {
    if (!file || loading) return
    const controller = new AbortController()
    operation.current = controller
    setResult({ status: 'loading' })
    try {
      if (demo) await new Promise(resolve => window.setTimeout(resolve, 550))
      const prediction = mode === 'live' ? await classify(file, controller.signal) : examples[mode]
      if (!controller.signal.aborted) setResult({ status: 'success', prediction, demo })
    } catch (cause) {
      if (controller.signal.aborted) return
      const message = cause instanceof Error && cause.constructor === Error
        ? cause.message : 'The service is unavailable or returned an unreadable response. Try again.'
      setResult({ status: 'error', message })
    }
  }

  return (
    <>
      <title>Waste Classification | EcoVision AI</title>
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-emerald-800">Image classification / MobileNetV2</p>
      <h1 className="editorial mt-4 text-[clamp(2.25rem,10vw,4.5rem)] leading-tight">Waste <em className="text-emerald-700">classification</em></h1>
      <p className="mt-4 max-w-xl leading-relaxed">Center one item in good light. MobileNetV2 assigns a single material category to the whole photograph.</p>
      <div className="my-7 flex flex-wrap items-center justify-between gap-4 border-y border-emerald-950/20 py-5">
        <div role="status" className="max-w-xl text-sm leading-relaxed">
          <strong>{demo ? 'Development demo' : 'Live classification'}</strong>
          <p>{demo ? 'Fixed examples only. Your image stays in this browser and no AI analysis runs.' : 'Running classification sends your photo to the configured service.'}</p>
        </div>
        <label className="flex w-full flex-wrap items-center gap-2 text-sm font-semibold sm:w-auto">
          Mode
          <select value={mode} disabled={checking} onChange={event => changeMode(event.target.value as Mode)}
            className="min-h-11 max-w-full rounded-lg border border-emerald-900/40 bg-white px-3">
            {endpoint && <option value="live">Live API</option>}
            <option value="clear">Demo · Standard example</option>
            <option value="uncertain">Demo · Low confidence</option>
          </select>
        </label>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="min-w-0 rounded-3xl border border-emerald-950/15 bg-white p-5 sm:p-9">
          <h2 className="editorial mb-6 text-3xl">Your photograph</h2>
          <ImageInput file={file} checking={checking} onFiles={choose} onRemove={reset} browseRef={browse} />
          {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
          <button disabled={!file || loading} onClick={run}
            className="mt-5 flex min-h-13 w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-[#10392e] font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-[#52675e]">
            {loading ? 'Processing…' : demo ? 'Run development demo' : 'Classify waste'} <ArrowRight size={18} />
          </button>
        </section>
        <section aria-label="Classification results" className="flex min-w-0 flex-col rounded-3xl bg-[#10392e] p-5 text-white sm:p-9">
          <h2 className="mb-6 font-serif text-3xl">{demo ? 'Demo results' : 'Classification results'}</h2>
          <ClassificationResults state={result} reset={reset} useDemo={() => changeMode('clear')} />
        </section>
      </div>
    </>
  )
}
