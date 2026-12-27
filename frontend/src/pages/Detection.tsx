import { Scan } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Page } from '../components/Page'

export function Detection() {
  return (
      <Page icon={Scan} title="Multi-Object Detection"
        intro="The planned detector would locate individual items in a scene and draw a labeled box around each one.">
        <h2>Development status</h2>
        <p>The project has tested pretrained YOLO11n inference. Training a waste detector requires photos with a box and material label for each item.</p>
        <p className="mt-4">Waste detection is unavailable. The <Link to="/research">reported results</Link> cover single-image classification only.</p>
      </Page>
  )
}
