import { Recycle, Leaf, ArrowRight, ShieldCheck, BrainCircuit } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Categories } from '../components/Categories'

export function Home() {
  return (
    <>
        <title>EcoVision AI</title>
        {/* Hero Section */}
        <section id="dashboard" className="rounded-3xl bg-gradient-to-br from-emerald-950 to-emerald-700 text-white p-8 md:p-14">
          <div className="flex items-center gap-2 text-emerald-200 text-sm font-semibold">
            <Leaf size={18} />
            AI FOR A SUSTAINABLE FUTURE
          </div>

          <h1 className="text-4xl md:text-6xl font-bold mt-6 leading-tight">
            Smarter waste.<br />
            Greener future.
          </h1>

          <p className="text-emerald-100 mt-5 max-w-xl leading-relaxed">
            An intelligent waste classification system powered
            by deep learning and computer vision to support
            efficient waste sorting and sustainable recycling.
          </p>

          <Link to="/classification" className="inline-flex items-center gap-3 bg-white text-emerald-900 font-semibold px-6 py-3 rounded-xl mt-8 hover:bg-emerald-100 transition">
            Explore Waste Classification <ArrowRight size={19} />
          </Link>
        </section>

        {/* Model Statistics */}
        <section id="analytics" className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-8">
          {[
            { label: 'Test Accuracy', value: '93.53%', icon: ShieldCheck },
            { label: 'Waste Categories', value: '5', icon: Recycle },
            { label: 'Macro F1-Score', value: '93.86%', icon: BrainCircuit }
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <Icon className="text-emerald-700 mb-4" size={26} />
              <p className="text-sm text-slate-500">{label}</p>
              <h3 className="text-3xl font-bold text-emerald-900 mt-2">
                {value}
              </h3>
            </div>
          ))}
        </section>

        <p className="text-xs text-slate-500 mt-3">
          Metrics from the initial MobileNetV2 evaluation report.
        </p>
        <Link to="/research" className="mt-2 inline-block font-semibold text-emerald-700 hover:underline">View research and results →</Link>
        <Categories />
    </>
  )
}
