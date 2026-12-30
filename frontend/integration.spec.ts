import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

const scene = readFileSync('src/assets/materials.jpg')

test('loading and cancellation keep the selected photo under user control', async ({ page }) => {
  await page.goto('/detection')
  await page.locator('input[type=file]').setInputFiles('src/assets/materials.jpg')
  let release!: () => void
  const waiting = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/predict', async route => {
    await waiting
    await route.abort()
  })
  await page.getByRole('button', { name: 'Detect objects' }).click()
  try {
    await expect(page.getByRole('button', { name: /Processing/ })).toBeDisabled()
    await page.getByRole('button', { name: 'Remove' }).click()
    await expect(page.getByRole('button', { name: 'Detect objects' })).toBeDisabled()
  } finally {
    release()
  }
})

test('invalid uploads are rejected before inference', async ({ request }) => {
  expect((await request.post('/api/predict')).status()).toBe(422)
  for (const [buffer, mimeType, status] of [
    [Buffer.from('invalid'), 'image/jpeg', 400],
    [scene, 'image/png', 415],
    [Buffer.alloc(10 * 1024 ** 2 + 1), 'image/jpeg', 413],
  ] as const) {
    const response = await request.post('/api/predict', {
      multipart: { file: { name: 'input.jpg', mimeType, buffer } },
    })
    expect(response.status()).toBe(status)
  }
})

for (const [path, label, route, single] of [
  ['classification', 'Classify waste', 'classify', true],
  ['detection', 'Detect objects', 'predict', true],
  ['detection', 'Detect objects', 'predict', false],
] as const) {
  test(path + (single ? ' single bottle' : ' multiple items'), async ({ page, request }) => {
    const health = await (await request.get('/api/health')).json()
    expect(typeof health.ready).toBe('boolean')
    if (!process.env.ALLOW_MISSING_MODELS) expect(health.ready).toBe(true)
    if (!health.ready) expect(health.missing.length).toBeGreaterThan(0)
    await page.goto('/' + path)
    const input = page.locator('input[type=file]')
    await input.setInputFiles({ name: 'bad.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('broken') })
    await expect(page.getByRole('alert')).toContainText('contents')
    const buffer = single ? Buffer.from(await page.evaluate(async data => {
      const image = new Image()
      image.src = 'data:image/jpeg;base64,' + data
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 500
      canvas.height = 570
      canvas.getContext('2d')!.drawImage(image, 0, 0)
      return canvas.toDataURL('image/jpeg').split(',')[1]
    }, scene.toString('base64')), 'base64') : scene
    await input.setInputFiles({ name: 'scene.jpg', mimeType: 'image/jpeg', buffer })
    const response = page.waitForResponse('**/api/' + route)
    await page.getByRole('button', { name: label }).click()
    const result = await response
    if (!health.ready) {
      expect(result.status()).toBe(503)
      await expect(page.getByRole('alert')).toContainText('Models unavailable')
    } else {
      expect(result.status()).toBe(200)
      if (single && route === 'classify') {
        await expect(page.getByText('MobileNetV2 prediction')).toBeVisible()
      } else {
        const body = await result.json()
        expect(body.count).toBeGreaterThan(single ? 0 : 1)
        expect(body.count).toBe(body.detections.length)
        expect(Object.values<number>(body.counts).reduce((a, b) => a + b, 0)).toBe(body.count)
        await expect(page.getByText(body.count + (body.count === 1 ? ' detection' : ' detections'), { exact: true })).toBeVisible()
        const boxes = page.getByRole('button', { name: /Select object/ })
        await expect(boxes).toHaveCount(body.count)
        if (body.count) {
          await page.getByRole('button', { name: /Show boxes/ }).click()
          await expect(boxes).toHaveCount(0)
        }
      }
    }
    await page.getByRole('button', { name: 'Remove' }).click()
    await expect(page.getByRole('button', { name: label })).toBeDisabled()
  })
}
