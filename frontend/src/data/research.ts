import { classes, type Category } from '../types/classification'

// README.md, dataset preparation and training sections.
export const collection = {
  realWaste: 4752, trashNet: 2527, excluded: 1814, duplicate: 1, conflicting: 6,
  seed: 42, spotCheck: 40,
} as const
export const training = {
  hardware: 'Quadro M1200', framework: 'PyTorch 2.9.1+cu126', batch: 16,
  duration: '4 min 25 s', headRate: 253, fineRate: 163,
} as const

// reports/phase-3.md. Scores are percentages. Selected epochs are stage-relative.
type Stage = { name: string; epochs: number; selected: number; accuracy: number; macroF1: number }
export const stages: Stage[] = [
  { name: 'Frozen backbone', epochs: 4, selected: 3, accuracy: 88.64, macroF1: 89.23 },
  { name: 'Fine-tuned', epochs: 6, selected: 6, accuracy: 94.63, macroF1: 95 },
]
export const outcomes = [
  { name: 'Test accuracy', target: 80, achieved: 93.53 },
  { name: 'Macro F1-score', target: 75, achieved: 93.86 },
] as const

// Splits from README.md. Per-class test scores and true-label rows from phase-3.md.
type ClassRecord = {
  train: number; validation: number; test: number
  precision: number; recall: number; f1: number
  predicted: [number, number, number, number, number]
}
const records: Record<Category, ClassRecord> = {
  plastic: { train: 981, validation: 210, test: 210, precision: 91.54, recall: 87.62, f1: 89.54, predicted: [184, 1, 19, 5, 1] },
  paper: { train: 766, validation: 164, test: 164, precision: 99.39, recall: 98.78, f1: 99.08, predicted: [0, 162, 0, 2, 0] },
  glass: { train: 642, validation: 138, test: 138, precision: 84.77, recall: 92.75, f1: 88.58, predicted: [7, 0, 128, 3, 0] },
  metal: { train: 839, validation: 180, test: 180, precision: 93.82, recall: 92.78, f1: 93.30, predicted: [9, 0, 4, 167, 0] },
  organic: { train: 592, validation: 127, test: 127, precision: 99.21, recall: 98.43, f1: 98.81, predicted: [1, 0, 0, 1, 125] },
}
export const rows = classes.map(key => {
  const row = records[key]
  return { ...row, name: key[0].toUpperCase() + key.slice(1), total: row.train + row.validation + row.test }
})
export const total = (key: 'train' | 'validation' | 'test' | 'total') =>
  rows.reduce((sum, row) => sum + row[key], 0)
export const mistakes = rows.flatMap((row, i) => row.predicted.map((count, j) =>
  ({ actual: row.name, predicted: rows[j].name, count, support: row.test, correct: i === j })
)).filter(cell => !cell.correct).sort((a, b) => b.count - a.count)
