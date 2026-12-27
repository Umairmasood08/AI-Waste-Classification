import { MapPinOff } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Page } from '../components/Page'

export function NotFound() {
  return (
      <Page icon={MapPinOff} title="404 — Page not found"
        intro="This address does not match an EcoVision AI page.">
        <Link to="/">Return to Home</Link>
      </Page>
  )
}
