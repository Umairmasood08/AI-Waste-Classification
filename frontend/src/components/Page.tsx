import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

type PageProps = { title: string; intro: string; icon: LucideIcon; children: ReactNode }

export function Page({ title, intro, icon: Icon, children }: PageProps) {
  return (
    <>
      <title>{`${title} | EcoVision AI`}</title>
      <section className="rounded-3xl bg-gradient-to-br from-emerald-950 to-emerald-700 p-8 text-white md:p-14">
        <Icon size={36} className="text-emerald-200" />
        <h1 className="mt-5 text-3xl font-bold md:text-5xl">{title}</h1>
        <p className="mt-4 max-w-2xl leading-relaxed text-emerald-100">{intro}</p>
      </section>
      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 leading-relaxed shadow-sm md:p-8
        [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-bold [&_a]:font-semibold [&_a]:text-emerald-700 [&_a]:underline">
        {children}
      </div>
    </>
  )
}
