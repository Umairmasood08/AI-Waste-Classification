import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { audit, crops, detector, figures, hybrid, validation } from '../src/data/detectionResearch.ts'

function check(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 0.01, `${actual} differs from ${expected}`)
}

for (const [, before, after] of detector) assert.ok(before < after && after <= 100)
for (const [scores, boxes] of [[hybrid, audit.testBoxes], [validation, audit.validationBoxes]]) {
  for (const column of [1, 2]) {
    const [precision, recall, f1, correct, missed, extra] = scores.map(row => row[column])
    const matched = boxes - missed
    check(precision, 100 * correct / (matched + extra))
    check(recall, 100 * correct / boxes)
    check(f1, 200 * correct / (boxes + matched + extra))
    if (scores === hybrid) check(crops[column], 100 * correct / matched)
  }
}
assert.equal(audit.train + audit.test + audit.validation, 2117)
for (const file of Object.keys(figures)) assert.ok(statSync('public/reports/' + file).size > 0)
console.log('Detection, hybrid, crop, validation, audit and figure checks passed.')
