import { useState } from 'react'
import { ArrowLeft, ArrowRight, Image, Scan, Crop, Network, Tags } from 'lucide-react'
import photo from '../assets/materials.jpg'
import { samples } from '../fixtures/detection'
import { colors } from '../types/detection'
import { classes } from '../types/classification'

const steps = [
  { title: 'Upload', icon: Image, heading: 'Start with the whole scene',
    text: 'One photo can contain several materials. Keep the complete frame so the detector can look for each item.' },
  { title: 'Detect', icon: Scan, heading: 'Find objects with YOLO11n',
    text: 'YOLO11n is a compact object detector. It proposes rectangles around objects. Its confidence score reflects how strongly it supports a detection for a particular object class.' },
  { title: 'Crop', icon: Crop, heading: 'Isolate each item',
    text: 'Use each rectangle to cut out a smaller image. Here we follow the glass bottle. A tight crop can exclude nearby objects, but a misplaced box can also cut away useful clues.' },
  { title: 'Classify', icon: Network, heading: 'Score the five materials',
    text: 'The crop-trained MobileNetV2 processes each crop separately. Its highest material score determines the label. This confidence concerns the material in the crop, not the accuracy of the box.' },
  { title: 'Combine', icon: Tags, heading: 'Return labels to the scene',
    text: 'Pair each material with its original rectangle. Keep detection and classification confidence separate. An item missed by the detector never reaches the classifier.' },
]

export function Scene({ stage }: { stage: number }) {
  const cropped = stage === 2 || stage === 3
  const { x, y, width, height } = samples.scene.detections[2].box
  return (
    <div className="relative aspect-3/2 overflow-hidden rounded-xl bg-[#e9e6d9]">
      {cropped ? (
        <div className="flex h-full items-center justify-evenly gap-2 p-3">
          <svg aria-hidden="true" className="h-full max-w-1/2" viewBox={`${x * 1536} ${y * 1024} ${width * 1536} ${height * 1024}`}>
            <image href={photo} width="1536" height="1024" />
          </svg>
          {stage === 3 && <ul className="space-y-1 text-sm capitalize text-emerald-950">
            {classes.map(name => <li key={name} className={name === 'glass' ? 'font-bold underline' : ''}>{name}</li>)}
          </ul>}
        </div>
      ) : (
        <>
          <img className="size-full" src={photo} alt="Two bottles, a crushed can, newspapers and a banana peel" />
          {stage > 0 && samples.scene.detections.map(({ category, box }) => (
            <span key={category} aria-hidden="true" className="absolute border-2 ring-1 ring-white"
              style={{ top: box.y * 100 + '%', left: box.x * 100 + '%', width: box.width * 100 + '%',
                height: box.height * 100 + '%', borderColor: stage === 4 ? colors[category] : '#10392e' }}>
              {stage === 4 && <span className="absolute top-0 left-0 px-0.5 text-[10px] text-white capitalize sm:text-xs"
                style={{ background: colors[category] }}>{category}</span>}
            </span>
          ))}
        </>
      )}
    </div>
  )
}

export function InferenceWalkthrough() {
  const [index, setIndex] = useState(0)
  const step = steps[index]
  return (
    <section className="rounded-3xl bg-[#10392e] p-4 text-white sm:p-10">
      <h2 className="font-serif text-3xl sm:text-5xl">Inside the hybrid pipeline</h2>
      <p className="mt-3 text-sm text-emerald-100">Illustration only. The boxes and labels are hand-authored. No AI runs here.</p>
      <ol className="my-7 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {steps.map(({ title, icon: Icon }, i) => (
          <li key={title}>
            <button aria-pressed={i === index} onClick={() => setIndex(i)}
              className="flex min-h-14 w-full cursor-pointer flex-wrap items-center justify-center gap-2 rounded-xl border border-white/30 p-2 text-sm hover:border-white aria-pressed:bg-emerald-100 aria-pressed:text-emerald-950">
              <Icon size={17} />{i + 1}. {title}
            </button>
          </li>
        ))}
      </ol>
      <div className="grid items-center gap-6 lg:grid-cols-2 lg:gap-12">
        <Scene stage={index} />
        <div>
          <div aria-live="polite" aria-atomic="true">
            <p className="font-mono text-xs uppercase tracking-widest text-emerald-200">Step {index + 1} of {steps.length}</p>
            <h3 className="mt-3 font-serif text-3xl">{step.heading}</h3>
            <p className="mt-4 leading-relaxed text-emerald-50">{step.text}</p>
          </div>
          <div className="mt-6 flex flex-wrap gap-4">
            <button disabled={!index} onClick={() => setIndex(index - 1)}
              className="flex min-h-11 cursor-pointer items-center gap-2 disabled:cursor-default disabled:opacity-50"><ArrowLeft size={16} />Back</button>
            <button onClick={() => setIndex((index + 1) % steps.length)}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-emerald-100 px-4 text-emerald-950 hover:bg-white">
              {index === steps.length - 1 ? 'Start over' : 'Next step'}<ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
