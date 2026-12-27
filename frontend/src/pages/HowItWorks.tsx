import { Workflow } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Page } from '../components/Page'

export function HowItWorks() {
  return (
      <Page icon={Workflow} title="How It Works"
        intro="Follow a photo through the MobileNetV2 evaluation pipeline.">
        <ol className="space-y-6">
          <li><h2>1. Prepare the image</h2>Correct the orientation, convert to RGB, resize and center-crop to 224 × 224 pixels. Normalize the color channels.</li>
          <li><h2>2. Score the five categories</h2>The fine-tuned network produces one score per category. The highest score determines the prediction.</li>
          <li><h2>3. Check the prediction</h2>Compare predictions with known labels on held-out images. The <Link to="/research">evaluation report</Link> shows where the model makes mistakes.</li>
        </ol>
      </Page>
  )
}
