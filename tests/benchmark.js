import { page, browser } from '../check.js'

// Same curved panels, same projection and same scripted orbit for both runs.
function panels(size, count) {
  const lines = []
  let start = 1
  for (let p = 0; p < count; p++) {
    lines.push('o painel_' + p)
    for (let y = 0; y <= size; y++)
      for (let x = 0; x <= size; x++) {
        lines.push(
          'v ' +
            (x / size + (p % 8) * 1.1) +
            ' ' +
            (y / size + Math.floor(p / 8) * 1.1) +
            ' ' +
            0.1 * Math.cos((x / size) * 5),
        )
        const a = start + x + y * (size + 1)
        if (x && y)
          lines.push('f ' + [a - size - 2, a - size - 1, a, a - 1].join(' '))
      }
    start += (size + 1) ** 2
  }
  return Buffer.from(lines.join('\n'))
}
await page.setViewportSize({ width: 1152, height: 768 })
for (const [size, count] of [
  [20, 1],
  [100, 1],
  [250, 1],
  [20, 64],
]) {
  await page.click('[data-tab=scene]')
  await page.click('#import')
  const name = 'painel-' + size + '-' + count + '.obj'
  const file = { name, mimeType: 'text/plain', buffer: panels(size, count) }
  const start = await page.evaluate(() => performance.now())
  await page.setInputFiles('#models', file)
  await page.waitForFunction(
    (n) => document.querySelector('#filename').textContent === n,
    name,
  )
  const opened = await page.evaluate(() => performance.now())
  await page.click('[data-tab=analysis]')
  await page.waitForSelector('#diagnostics .field', { timeout: 90000 })
  const ready = await page.evaluate(() => performance.now())
  const orbit = await page.evaluate(async () => {
    const tick = () => new Promise((resolve) => requestAnimationFrame(resolve))
    const start = performance.now()
    for (let i = 0; i < 8; i++) {
      document.querySelector('#v' + (i % 7)).click()
      await tick()
    }
    return (performance.now() - start) / 8
  })
  const box = await page.locator('#viewport').boundingBox()
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5)
  await page.mouse.down()
  const first = await page.evaluate(() => performance.now())
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.48, {
    steps: 10,
  })
  const last = await page.evaluate(() => performance.now())
  await page.mouse.up()
  await page.waitForFunction(
    () => !document.querySelector('#scores [data-pending]'),
  )
  const end = await page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => r(performance.now())),
        ),
      ),
  )
  console.log({
    name,
    triangles: 2 * size * size * count,
    openMs: Math.round(opened - start),
    analysisMs: Math.round(ready - opened),
    viewMs: Math.round(orbit),
    orbitStepMs: Math.round((last - first) / 10),
    releaseMs: Math.round(end - last),
  })
}
await browser.close()
