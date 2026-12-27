import { useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Menu, Recycle, X } from 'lucide-react'
import { pages } from '../routes'

export function Navbar() {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)

  return (
    <header className="border-b border-slate-200 bg-white">
      <nav aria-label="Main" className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6"
        onKeyDown={event => {
          if (event.key === 'Escape' && open) {
            setOpen(false)
            toggle.current?.focus()
          }
        }}>
        <Link to="/" className="flex items-center gap-3" onClick={() => setOpen(false)}>
          <span className="rounded-xl bg-emerald-700 p-3 text-white"><Recycle size={26} /></span>
          <span className="text-xl font-bold text-emerald-900">EcoVision AI
            <span className="hidden text-xs font-normal text-slate-500 sm:block">Intelligent Waste Classification</span>
          </span>
        </Link>
        <button ref={toggle} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}
          aria-controls="navigation" className="rounded-xl bg-emerald-50 p-3 text-emerald-800 xl:hidden"
          onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
        <div id="navigation" className={`${open ? 'flex' : 'hidden'} w-full flex-col gap-1 xl:flex xl:w-auto xl:flex-row`}>
          {pages.map(({ path, label }) => (
            <NavLink key={path} to={path} end onClick={() => setOpen(false)}
              className={({ isActive }) => `rounded-xl px-3 py-3 text-sm font-semibold ${isActive
                ? 'bg-emerald-100 text-emerald-900 underline underline-offset-4'
                : 'hover:bg-emerald-50 hover:text-emerald-700'}`}>
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
    </header>
  )
}
