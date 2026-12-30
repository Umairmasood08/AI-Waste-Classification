import { ArrowRight, ArrowUpRight, Leaf } from 'lucide-react'
import { Link } from 'react-router-dom'
import forest from '../assets/forest-river.jpg'
import materials from '../assets/materials.jpg'
import { outcomes, total } from '../data/research'
import { audit, detector, hybrid, validation } from '../data/detectionResearch'

const eyebrow = 'font-mono text-xs uppercase tracking-[0.16em] text-emerald-800'
const heading = 'editorial text-4xl leading-[1.05] sm:text-5xl'
const action = 'inline-flex min-h-11 items-center gap-2 font-semibold text-emerald-900 underline-offset-4 hover:underline'
const team = [
  ['Fareen Naz', 'Frontend Developer', 'Web interface and user experience.'],
  ['Umair Masood', 'AI Model Developer', 'Model training, hybrid inference pipeline and quality assurance.'],
  ['Asma Awan', 'Backend & AI Integration Developer', 'FastAPI development, model integration and API testing.'],
] as const

const results = [
  ['Standalone accuracy', outcomes[0].achieved, `${total('test')} whole images from the classifier test set.`],
  ['YOLO11n mAP50', detector[2][2], 'Waste localization at a box overlap threshold of 0.50.'],
  ['Hybrid F1', hybrid[2][2], `Up from ${hybrid[2][1]}% with the original pipeline. Both the box and material must match.`],
] as const

export function About() {
  return (
    <article className="leading-relaxed">
      <title>About the Project | EcoVision AI</title>
      <header className="grid items-center gap-9 pb-14 lg:grid-cols-2 lg:gap-16 lg:py-10">
        <div>
          <p className={eyebrow}>University project · Artificial Intelligence</p>
          <h1 className="editorial my-6 text-[clamp(3.4rem,7vw,6.5rem)] leading-[0.98]">
            About the<br /><em className="text-emerald-700">project.</em>
          </h1>
          <p className="max-w-lg text-lg text-[#405047] sm:text-xl">EcoVision AI began with a question for our university Artificial Intelligence course. Can a computer identify recyclable materials when several items share the same photo?</p>
          <a className={`${action} mt-5`} href="#people">Meet the team <ArrowRight size={18} aria-hidden="true" /></a>
        </div>
        <div className="relative">
          <img className="aspect-[5/4] w-full rounded-3xl rounded-tr-[38%] object-cover" src={forest} alt="" />
          <span className="absolute bottom-4 left-4 grid size-16 place-items-center rounded-full bg-[#faf7ef] text-emerald-900 sm:size-20" aria-hidden="true"><Leaf size={32} strokeWidth={1.3} /></span>
        </div>
      </header>

      <section className="grid gap-7 border-y border-emerald-950/20 py-12 lg:grid-cols-[2fr_3fr] lg:gap-16">
        <div>
          <p className={eyebrow}>The motivation</p>
          <h2 className={`${heading} mt-4`}>One photo can mean <em>several bins.</em></h2>
        </div>
        <div className="space-y-4">
          <p>A banana peel mixed into a pile of paper can contaminate material intended for recycling. A single label for the whole scene leaves a sorter guessing which item belongs where.</p>
          <p>Our goals were to classify individual items, locate waste in mixed scenes and measure how often both steps succeed together. We study five materials — plastic, paper, glass, metal and organic waste. Local collection rules still determine what goes in each bin.</p>
          <p>Cleaning and deduplicating RealWaste and TrashNet left {total('total').toLocaleString('en')} images for standalone classification. Organic waste includes food and vegetation. Cardboard, textiles and general trash fall outside the five labels.</p>
        </div>
      </section>

      <section className="grid items-center gap-8 py-14 lg:grid-cols-2 lg:gap-16">
        <img src={materials} loading="lazy" className="aspect-[3/2] w-full rounded-2xl object-cover" alt="A plastic bottle, crushed can, glass bottle, newspapers and banana peel together on a table." />
        <div>
          <h2 className={heading}>Two models, <em>one scene.</em></h2>
          <dl className="mt-6 space-y-4 [&_dt]:font-semibold [&_dt]:text-emerald-900">
            <div><dt>MobileNetV2</dt><dd>Transfer learning adapts an image classifier to recognize one of the five materials in a photograph.</dd></div>
            <div><dt>YOLO11n</dt><dd>The detector draws boxes around likely waste items. It treats all materials as one waste class.</dd></div>
            <div><dt>Hybrid inference</dt><dd>The pipeline filters overlapping boxes and adds padding around each crop. A crop-trained MobileNetV2 then assigns a material to each detection.</dd></div>
          </dl>
          <Link className={`${action} mt-4`} to="/how-it-works">Explore how it works <ArrowRight aria-hidden="true" size={17} /></Link>
        </div>
      </section>

      <section className="rounded-3xl bg-[#10392e] p-6 text-white sm:p-10 lg:p-14">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-emerald-200">Research · Test results</p>
        <h2 className="mt-4 font-serif text-4xl tracking-tight sm:text-5xl">What the models achieved</h2>
        <dl className="my-8 grid gap-7 md:grid-cols-3">
          {results.map(([label, value, detail]) => (
            <div key={label} className="border-t border-white/25 pt-5">
              <dt className="font-medium">{label}</dt>
              <dd><span className="my-2 block font-serif text-5xl tracking-tight text-emerald-100 lg:text-6xl">{value.toFixed(2)}%</span>{detail}</dd>
            </div>
          ))}
        </dl>
        <p className="border-t border-white/25 pt-5 text-sm text-emerald-50">Detection and hybrid tests used {audit.test} scenes with {audit.testBoxes.toLocaleString('en')} annotated boxes. Later overlap tuning reached {validation[2][2]}% hybrid F1 on validation only. The tuned setting has no verified test score yet.</p>
        <Link to="/research" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#faf7ef] px-5 font-semibold text-[#10392e] hover:bg-emerald-100">Research &amp; Results <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </section>

      <section id="people" tabIndex={-1} className="scroll-mt-6 py-14">
        <p className={eyebrow}>People &amp; contributions</p>
        <h2 className={`${heading} mt-4`}>The project team</h2>
        <ul className="mt-8 grid gap-6 md:grid-cols-3">
          {team.map(([name, role, work]) => (
            <li key={name} className="border-t border-emerald-950/25 py-5">
              <h3 className="font-serif text-3xl text-[#10392e]">{name}</h3>
              <p className="mt-3 font-semibold text-emerald-800">{role}</p>
              <p className="mt-1">{work}</p>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid gap-5 rounded-2xl bg-[#e5ebdc] p-6 sm:p-8 md:grid-cols-3">
          <h3 className="font-serif text-3xl">Technology stack</h3>
          <p><strong className="block">Frontend</strong>React, TypeScript, React Router, Tailwind CSS, Vite and Recharts</p>
          <p><strong className="block">Backend &amp; AI</strong>FastAPI, Uvicorn, Python, PyTorch, torchvision, Ultralytics, YOLO11n and MobileNetV2</p>
        </div>
      </section>

      <section className="grid gap-6 border-t border-emerald-950/20 py-10 lg:grid-cols-[2fr_3fr]">
        <h2 className={heading}>Where we go <em>next.</em></h2>
        <div className="space-y-4">
          <p>Small or overlapping objects can escape detection. An unfamiliar item can still receive a confident label. The web application sends uploaded images to FastAPI for inference.</p>
          <p>Testing on new scenes and reviewing ambiguous annotations could help assess whether the system is ready for classroom sorting exercises or human-reviewed campus waste audits.</p>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Link className={action} to="/documentation">Project Documentation <ArrowRight size={17} aria-hidden="true" /></Link>
            <a className={action} href="https://github.com/Umairmasood08/AI-Waste-Classification">GitHub repository <ArrowUpRight size={17} aria-hidden="true" /></a>
          </div>
        </div>
      </section>
    </article>
  )
}
