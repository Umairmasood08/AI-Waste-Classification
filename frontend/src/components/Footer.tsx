import { Link } from 'react-router-dom'
import { ArrowUpRight, Recycle } from 'lucide-react'

export function Footer() {
  return (
    <footer className="mt-8 bg-[#0b3027] text-[#faf7ed]">
      <div className="mx-auto max-w-7xl px-6 py-14">
        <div className="flex flex-wrap items-center justify-between gap-8">
          <Link to="/" className="flex items-center gap-3 font-serif text-4xl tracking-tight">
            <Recycle size={32} /> EcoVision <em className="text-emerald-200">AI</em>
          </Link>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-3 text-sm">
            <Link to="/how-it-works" className="hover:underline">How It Works</Link>
            <Link to="/research" className="hover:underline">Research &amp; Results</Link>
            <Link to="/documentation" className="hover:underline">Documentation</Link>
            <Link to="/about" className="flex gap-1 hover:underline">About the Project <ArrowUpRight size={16} /></Link>
          </nav>
        </div>
        <p className="mt-9 border-t border-white/20 pt-6 text-sm text-emerald-100">Computer vision for waste classification and detection</p>
      </div>
    </footer>
  )
}
