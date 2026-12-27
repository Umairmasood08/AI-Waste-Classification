export const classes = ['plastic', 'paper', 'glass', 'metal', 'organic'] as const
export type Category = typeof classes[number]
export type Scores = Record<Category, number>
export type Prediction = {
  probabilities: Scores
  durationMs: number
}
export type ResultState =
  | { status: 'empty' | 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; prediction: Prediction; demo: boolean }

export function bestCategory(scores: Scores): Category {
  return classes.reduce((best, key) => scores[key] > scores[best] ? key : best)
}
