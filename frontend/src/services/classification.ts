import { isRecord, postImage } from './api'
import { classes, type Prediction, type Scores } from '../types/classification'

export const endpoint = import.meta.env.VITE_CLASSIFICATION_URL?.trim() as string | undefined

function validScores(value: unknown): value is Scores {
  if (!isRecord(value) || Object.keys(value).length !== classes.length) return false
  let sum = 0
  for (const key of classes) {
    const score = value[key]
    if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 1) return false
    sum += score
  }
  return Math.abs(sum - 1) < 0.001
}

export function parsePrediction(data: unknown): Prediction {
  if (!isRecord(data) || !validScores(data.probabilities) ||
      typeof data.durationMs !== 'number' || !Number.isFinite(data.durationMs) || data.durationMs < 0) {
    throw new Error('The service returned invalid probabilities or timing. Please try again.')
  }
  return { probabilities: data.probabilities, durationMs: data.durationMs }
}

// FastAPI contract: POST multipart field "file", return { probabilities, durationMs }.
export async function classify(file: File, signal: AbortSignal): Promise<Prediction> {
  if (!endpoint) throw new Error('No classification service is configured.')
  return parsePrediction(await postImage(endpoint, file, signal))
}
