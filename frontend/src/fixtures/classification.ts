import type { Prediction } from '../types/classification'

// Fixed UI examples, independent of the uploaded file.
export const examples = {
  clear: {
    probabilities: { plastic: 0.81, paper: 0.03, glass: 0.11, metal: 0.04, organic: 0.01 },
    durationMs: 84,
  },
  uncertain: {
    probabilities: { plastic: 0.37, paper: 0.03, glass: 0.42, metal: 0.16, organic: 0.02 },
    durationMs: 107,
  },
} satisfies Record<string, Prediction>
