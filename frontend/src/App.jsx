
import {
  Recycle, LayoutDashboard, ScanLine, BarChart3,
  Leaf, ArrowRight, ShieldCheck, BrainCircuit
} from 'lucide-react'

function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">

      {/* Navigation */}
      <header className="bg-white border-b border-slate-200">
        <nav className="max-w-7xl mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-700 text-white p-3 rounded-xl">
              <Recycle size={26} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-emerald-900">
                EcoVision AI
              </h1>
              <p className="text-xs text-slate-500">
                Intelligent Waste Classification
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-sm font-medium">
            <a href="#dashboard" className="flex items-center gap-2 text-emerald-700">
              <LayoutDashboard size={18} /> Dashboard
            </a>
            <a href="#scanner" className="flex items-center gap-2 hover:text-emerald-700">
              <ScanLine size={18} /> Scanner
            </a>
            <a href="#analytics" className="flex items-center gap-2 hover:text-emerald-700">
              <BarChart3 size={18} /> Analytics
            </a>
          </div>
        </nav>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-10">

        {/* Hero Section */}
        <section id="dashboard" className="rounded-3xl bg-gradient-to-br from-emerald-950 to-emerald-700 text-white p-8 md:p-14">
          <div className="flex items-center gap-2 text-emerald-200 text-sm font-semibold">
            <Leaf size={18} />
            AI FOR A SUSTAINABLE FUTURE
          </div>

          <h2 className="text-4xl md:text-6xl font-bold mt-6 leading-tight">
            Smarter waste.<br />
            Greener future.
          </h2>

          <p className="text-emerald-100 mt-5 max-w-xl leading-relaxed">
            An intelligent waste classification system powered
            by deep learning and computer vision to support
            efficient waste sorting and sustainable recycling.
          </p>

          <a href="#scanner" className="inline-flex items-center gap-3 bg-white text-emerald-900 font-semibold px-6 py-3 rounded-xl mt-8 hover:bg-emerald-100 transition">
            Explore Waste Scanner <ArrowRight size={19} />
          </a>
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

        {/* Scanner Section */}
        <section id="scanner" className="mt-10 bg-white border border-slate-200 rounded-2xl p-8">
          <h2 className="text-2xl font-bold">AI Waste Scanner</h2>
          <p className="text-slate-500 mt-2">
            Identify waste categories using artificial intelligence.
          </p>

          <div className="mt-6 border-2 border-dashed border-emerald-200 bg-emerald-50 rounded-2xl p-12 text-center">
            <ScanLine size={48} className="mx-auto text-emerald-700" />
            <h3 className="font-semibold text-lg mt-4">
              Image Classification
            </h3>
            <p className="text-sm text-slate-500 mt-2">
              Image upload functionality is coming in the next development module.
            </p>
          </div>
        </section>

        {/* Waste Categories */}
        <section className="mt-10">
          <h2 className="text-2xl font-bold">Supported Waste Categories</h2>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mt-5">
            {['Paper', 'Organic', 'Metal', 'Plastic', 'Glass'].map(category => (
              <div key={category} className="bg-white border border-slate-200 rounded-xl p-6 text-center">
                <Recycle className="mx-auto text-emerald-600 mb-3" />
                <p className="font-medium">{category}</p>
              </div>
            ))}
          </div>
        </section>

      </main>

      <footer className="border-t border-slate-200 text-center text-sm text-slate-500 py-6 mt-8">
        EcoVision AI | AI Waste Classification System
      </footer>
    </div>
  )
}

export default App