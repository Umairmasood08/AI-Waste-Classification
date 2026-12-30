import { useState } from 'react'
import photo from '../assets/materials.jpg'
import textures from '../assets/textures.jpg'

// Hand-placed regions in the 1536 by 1024 photograph, independent of inference.
const materials = [
  { name: 'Plastic', example: 'Water bottle', box: [115, 54, 305, 472] },
  { name: 'Metal', example: 'Aluminum can', box: [615, 139, 275, 355] },
  { name: 'Glass', example: 'Green bottle', box: [1095, 35, 298, 502] },
  { name: 'Paper', example: 'Newspapers', box: [172, 610, 475, 345] },
  { name: 'Organic', example: 'Banana peel', box: [771, 575, 595, 397] },
] as const

export function VisionDemo() {
  const [visible, setVisible] = useState(true)
  const [selected, select] = useState(2)
  return (
    <figure className="min-w-0">
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
        <strong className="font-mono uppercase tracking-widest">Illustrative detection</strong>
        <span>Hand-placed boxes · No AI predictions</span>
      </figcaption>
      <div className="relative overflow-hidden rounded-t-2xl bg-stone-200">
        <img src={photo} width="1536" height="1024" fetchPriority="high"
          alt="A plastic bottle, crushed can, green glass bottle, newspapers and banana peel on a tabletop." />
        {visible && materials.map(({ name, example, box: [x, y, w, h] }, index) => (
          <button key={name} type="button" aria-label={example + ', ' + name}
            aria-pressed={selected === index} onClick={() => select(index)}
            style={{ left: x / 15.36 + '%', top: y / 10.24 + '%', width: w / 15.36 + '%', height: h / 10.24 + '%' }}
            className="absolute cursor-pointer border border-emerald-950/80 text-emerald-950 hover:bg-white/20 aria-pressed:border-2 aria-pressed:border-emerald-950 aria-pressed:ring-2 aria-pressed:ring-emerald-200">
            <span className={`absolute left-0 top-0 px-1.5 py-0.5 font-mono text-xs ${selected === index ? 'bg-emerald-200' : 'bg-emerald-950 text-white'}`}>
              0{index + 1}
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-2 rounded-b-2xl bg-[#10392e] px-4 py-2 text-sm text-white sm:px-6">
        <span aria-live="polite">{visible ? materials[selected].example + ' · ' + materials[selected].name : 'Original illustration'}</span>
        <button type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}
          className="flex min-h-11 cursor-pointer items-center gap-2 hover:underline">
          <span aria-hidden className={`flex w-9 rounded-full p-1 ${visible ? 'bg-emerald-200' : 'bg-stone-300'}`}>
            <span className={`size-3 rounded-full bg-emerald-950 motion-safe:transition-transform ${visible ? 'translate-x-4' : ''}`} />
          </span>
          Show boxes
        </button>
      </div>
    </figure>
  )
}

export function MaterialGallery() {
  return (
    <section className="reveal py-16 md:py-24">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h2 className="editorial text-4xl md:text-6xl">The material index</h2>
        <p className="max-w-sm leading-relaxed text-[#46554c]">Five categories drawn from the RealWaste and TrashNet image collections.</p>
      </div>
      <ul className="mt-9 grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-5">
        {materials.map(({ name }, index) => (
          <li key={name} className="group last:col-span-2 md:last:col-span-1">
            <div className="overflow-hidden rounded-lg">
              <svg viewBox={`${index * 307 + 4} 0 298 430`} aria-hidden="true"
                className="block max-h-96 w-full motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-105"
                preserveAspectRatio="xMidYMid slice">
                <image href={textures} width="1536" height="1024" />
              </svg>
            </div>
            <h3 className="editorial mt-4 flex items-baseline gap-3 text-2xl md:text-3xl">
              <span aria-hidden className="font-mono text-xs text-emerald-800">0{index + 1}</span>{name}
            </h3>
          </li>
        ))}
      </ul>
    </section>
  )
}
