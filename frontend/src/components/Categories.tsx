import { Recycle } from 'lucide-react'

export function Categories() {
  return (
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
  )
}
