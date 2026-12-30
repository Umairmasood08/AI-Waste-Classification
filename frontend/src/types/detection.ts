import type { Category } from './classification'

// Fractions of the upright original image, measured from its top-left corner.
export type Box = { x: number; y: number; width: number; height: number }
export type Detection = {
  category: Category
  box: Box
  detectionConfidence: number
  classificationConfidence: number
}
export type DetectionReport = { detections: Detection[]; durationMs: number }
export type DetectionState =
  | { status: 'empty' | 'checking' | 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; report: DetectionReport; demo: boolean }

export const colors: Record<Category, string> = {
  plastic: '#145b91', paper: '#814610', glass: '#006550', metal: '#59448c', organic: '#49611b',
}
