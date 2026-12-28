import { outcomes, total } from '../data/research'
import { ArrowRight, ArrowUpRight, Boxes, ScanLine } from 'lucide-react'
import { Link } from 'react-router-dom'
import { MaterialGallery, VisionDemo } from '../components/MaterialStudy'
import photo from '../assets/materials.jpg'

const action = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold motion-safe:transition-colors sm:px-6'

function Research() {
  return (
    <section className="grid grid-cols-2 items-center gap-6 border-y border-emerald-950/20 py-9 md:grid-cols-[1.4fr_1fr_1fr]">
      <div className="col-span-2 md:col-span-1">
        <h2 className="editorial text-3xl">Standalone classification</h2>
        <p className="my-2 text-sm">Evaluated on {total('test')} held-out images</p>
        <Link className="inline-flex items-center gap-2 font-semibold text-emerald-800 hover:underline" to="/research">
          Research &amp; Results <ArrowUpRight size={17} />
        </Link>
      </div>
      {outcomes.map(({ achieved: value, name: label }) => (
        <div key={label} className="md:border-l md:border-emerald-950/20 md:pl-8">
          <p className="editorial text-[clamp(2.25rem,6vw,5rem)] leading-none">{value}<span className="text-[0.65em] text-emerald-700">%</span></p>
          <p className="mt-2 text-sm">{label}</p>
        </div>
      ))}
    </section>
  )
}

function ModelGuide() {
  return (
    <section className="reveal grid gap-4 pb-12 md:grid-cols-5">
      <h2 className="editorial mb-5 text-4xl md:col-span-5 md:text-6xl">How the models see</h2>
      {[
        { title: 'Classification', model: 'MobileNetV2', path: '/classification', crop: '1010 0 500 550',
          description: 'MobileNetV2 extracts visual features from one photo and selects a single material category for the whole image.' },
        { title: 'Multi-object detection', model: 'YOLO11n', path: '/detection', crop: '0 0 1536 1024',
          description: 'YOLO11n trained on waste scenes locates objects for a crop-aware MobileNetV2 classifier. Explore a simulated example.' },
      ].map(({ title, model, path, crop, description }, index) => (
        <Link key={model} to={path} className={`group rounded-2xl p-6 sm:p-9 ${index ? 'bg-[#e5ebdc] md:col-span-3' : 'bg-[#10392e] text-white md:col-span-2'}`}>
          <div aria-hidden className="mb-9 flex items-center gap-4">
            <svg viewBox={crop} className="h-20 w-auto rounded-lg" >
              <image href={photo} width="1536" height="1024" />
            </svg>
            <span className="h-px flex-1 bg-current opacity-40" />
            {index ? <Boxes size={36} /> : <ScanLine size={36} />}
          </div>
          <p className="font-mono text-sm">{model}</p>
          <h3 className="mt-2 flex items-center justify-between gap-2 font-serif text-3xl">
            {title}<ArrowUpRight className="shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
          </h3>
          <p className="mt-4 leading-relaxed">{description}</p>
        </Link>
      ))}
      <div className="grid items-center gap-5 rounded-2xl bg-[#eee8da] p-6 sm:p-9 md:col-span-5 lg:grid-cols-[1fr_2fr_auto]">
        <h3 className="editorial text-3xl">Hybrid evaluation</h3>
        <p className="leading-relaxed">The optimized pipeline uses padded crops and filters overlapping boxes. See how detection and material recognition performed together.</p>
        <Link className="flex items-center gap-2 font-semibold text-emerald-900 hover:underline" to="/research">View research <ArrowRight size={18} /></Link>
      </div>
    </section>
  )
}

export function Home() {
  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-6">
      <title>EcoVision AI | Intelligent Waste Classification</title>
      <section className="grid items-center gap-9 py-10 motion-safe:animate-[arrive_550ms_ease-out] md:py-14 lg:grid-cols-[0.86fr_1.14fr] lg:gap-12 xl:py-20">
        <div>
          <p className="flex items-center gap-3 font-mono text-xs uppercase tracking-[0.15em] text-emerald-800">
            <span className="h-px w-8 bg-current" /> Environmental AI
          </p>
          <h1 className="editorial mt-6 text-[clamp(3rem,11vw,5.5rem)] leading-[0.98] lg:text-[clamp(4rem,6.5vw,5.5rem)]">
            A closer look<br />at <em className="text-emerald-700">waste.</em>
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-[#405047] sm:text-lg">
            Explore how computer vision can distinguish five waste materials and locate individual items in a mixed scene.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/classification" className={`${action} bg-[#10392e] text-white hover:bg-emerald-800`}>
              Classify Waste <ArrowUpRight size={16} />
            </Link>
            <Link to="/detection" className={`${action} border border-emerald-900 text-emerald-950 hover:bg-emerald-100`}>
              Detect Objects <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
        <VisionDemo />
      </section>
      <Research />
      <MaterialGallery />
      <ModelGuide />
    </div>
  )
}
