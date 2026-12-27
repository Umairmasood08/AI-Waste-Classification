import { useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Menu, Recycle, X } from 'lucide-react'
import { pages } from '../routes'

export function Navbar() {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)

  return (
    <header className="border-b border-emerald-950/10 bg-[#faf7ef] text-[#192c26]">
      <nav aria-label="Main" className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6"
        onKeyDown={event => {
          if (event.key === 'Escape' && open) {
            setOpen(false)
            toggle.current?.focus()
          }
        }}>
        <Link to="/" className="flex items-center gap-3" onClick={() => setOpen(false)}>
          <span className="text-emerald-800"><Recycle size={34} /></span>
          <span className="font-serif text-3xl tracking-tight text-emerald-900">EcoVision <span className="font-serif font-normal italic">AI</span>
          </span>
        </Link>
        <button ref={toggle} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}
          aria-controls="navigation" className="rounded-xl bg-emerald-50 p-3 text-emerald-800 lg:hidden"
          onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
        <div id="navigation" className={`${open ? 'flex' : 'hidden'} w-full flex-col gap-1 lg:flex lg:w-auto lg:flex-row`}>
          {pages.map(({ path, label }) => (
            <NavLink key={path} to={path} end onClick={() => setOpen(false)}
              className={({ isActive }) => `rounded-full px-2.5 py-3 text-sm font-medium xl:px-4 motion-safe:transition-colors ${isActive
                ? 'text-emerald-800 underline decoration-emerald-600 underline-offset-8'
                : 'hover:bg-emerald-100/60 hover:text-emerald-700'}`}>
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
    </header>
  )
}
