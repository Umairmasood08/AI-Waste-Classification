import { ScanLine } from 'lucide-react'
import { Categories } from '../components/Categories'
import { Page } from '../components/Page'

export function Classification() {
  return (
    <>
      <Page icon={ScanLine} title="Waste Classification"
        intro="MobileNetV2 assigns one material category to the whole image. A photo of one item gives the clearest input.">
        <h2>Preparing a photo</h2>
        <p>Center the item, keep its edges visible and use even lighting. For a mixed pile, photograph each item separately.</p>
        <p className="mt-4 rounded-xl bg-emerald-50 p-4 text-emerald-900">Image upload and live classification are not available yet.</p>
      </Page>
      <Categories />
    </>
  )
}
