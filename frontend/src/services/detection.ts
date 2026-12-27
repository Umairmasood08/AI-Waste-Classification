import { classes } from '../types/classification'
import type { Detection, DetectionReport } from '../types/detection'
import { isRecord, postImage } from './api'

export const detectionEndpoint = import.meta.env.VITE_DETECTION_URL?.trim() as string | undefined

function fraction(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= 1
}

function validDetection(item: unknown): item is Detection {
  if (!isRecord(item) || !isRecord(item.box)) return false
  const { x, y, width, height } = item.box
  return classes.some(key => key === item.category) &&
    fraction(item.detectionConfidence) && fraction(item.classificationConfidence) &&
    fraction(x) && fraction(y) && fraction(width) && fraction(height) &&
    width > 0 && height > 0 && x + width <= 1 && y + height <= 1
}

export function parseDetection(data: unknown): DetectionReport {
  if (!isRecord(data) || !Array.isArray(data.detections) || !data.detections.every(validDetection) ||
      typeof data.durationMs !== 'number' || !Number.isFinite(data.durationMs) || data.durationMs < 0) {
    throw new Error('Invalid object coordinates, labels, scores or processing time.')
  }
  return { detections: data.detections, durationMs: data.durationMs }
}

export async function detect(file: File, signal: AbortSignal) {
  if (!detectionEndpoint) throw new Error('No detection service configured.')
  return parseDetection(await postImage(detectionEndpoint, file, signal))
}
