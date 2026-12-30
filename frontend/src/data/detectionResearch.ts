export const revision = '7087a78'
export const audit = {
  train: 1487, validation: 315, test: 315, testBoxes: 1832, validationBoxes: 1961,
  bright: 461, dark: 7, reserved: 100, repeats: 286, ratio: [7.20, 3.74],
} as const

// Percentages unless explicitly marked as counts. Report order is baseline, selected.
export type Comparison = readonly [metric: string, before: number, after: number, unit?: 'count']
export const detector = [
  ['Precision', 68.89, 70.48], ['Recall', 49.29, 51.47],
  ['mAP50', 58.12, 60.70], ['mAP50–95', 35.43, 38.24],
] as const satisfies readonly Comparison[]

export const hybrid = [
  ['Precision', 25.49, 52.30], ['Recall', 23.53, 46.51], ['F1', 24.47, 49.23],
  ['Correct materials', 431, 852, 'count'], ['Missed boxes', 842, 832, 'count'],
  ['Unmatched predictions', 701, 629, 'count'],
] as const satisfies readonly Comparison[]
export const crops = ['Matched-crop accuracy', 43.54, 85.20] as const satisfies Comparison

export const validation = [
  ['Precision', 58.14, 62.62], ['Recall', 49.01, 48.44], ['F1', 53.18, 54.63],
  ['Correct materials', 961, 950, 'count'], ['Missed boxes', 844, 856, 'count'],
  ['Unmatched predictions', 536, 412, 'count'],
] as const satisfies readonly Comparison[]

export const figures = {
  'phase-5-detection-confusion.png': 'Phase 5 · Detection confusion matrix',
  'phase-5-pr-curve.png': 'Phase 5 · Detector precision–recall curve',
  'phase-6a-curve.png': 'Phase 6A · YOLO11n training',
  'phase-6b-curve.png': 'Phase 6B · Crop classifier training',
  'cycle-confusion.png': 'Fixed test · Material confusion matrix',
  'cycle-before-after.png': 'Fixed test · Pipeline comparison',
  'cycle-predictions-before.jpg': 'Fixed test · Original predictions',
  'cycle-predictions-after.jpg': 'Fixed test · Improved predictions',
  'phase-7c-sweep.png': 'Validation · Inference settings',
  'phase-7a-missed-examples.jpg': 'Validation · Missed objects',
  'phase-7b-imbalance.png': 'Audit · Material imbalance',
  'phase-7b-annotation-review.jpg': 'Audit · Annotation review',
} as const
