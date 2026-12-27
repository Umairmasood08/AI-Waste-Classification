import { Leaf } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Page } from '../components/Page'

export function About() {
  return (
      <Page icon={Leaf} title="About the Project"
        intro="EcoVision AI explores how computer vision can support waste sorting across plastic, paper, glass, metal and organic materials.">
        <h2>Where the images come from</h2>
        <p>The project combines RealWaste and TrashNet. After filtering and deduplication, 5,458 images remained for training, validation and testing.</p>
        <h2 className="mt-6">What the labels cover</h2>
        <p>Organic combines food waste and vegetation. The training set excludes cardboard, textiles and general trash. The classifier can still assign one of its five labels to an unfamiliar item.</p>
        <Link className="mt-4 inline-block" to="/how-it-works">Explore the classification process</Link>
      </Page>
  )
}
