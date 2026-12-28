import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Navbar } from './Navbar'
import { Footer } from './Footer'

export function Layout() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  return (
    <div className={`flex min-h-screen flex-col ${['/', '/classification', '/detection', '/how-it-works', '/research', '/documentation', '/about'].includes(pathname) ? 'bg-[#faf7ef] text-[#192c26]' : 'bg-slate-50 text-slate-900'}`}>
      <a href="#content" className="sr-only focus:not-sr-only focus:p-4">Skip to content</a>
      <Navbar key={pathname} />
      <main id="content" tabIndex={-1} className={pathname === '/' ? 'flex-1' : 'mx-auto w-full max-w-7xl flex-1 px-6 py-10'}>
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
