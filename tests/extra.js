import { page as p, browser, shot } from '../check.js'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const click = (q) => p.click(q)
await p.setViewportSize({ width: 1280, height: 720 })
await shot('desktop')
await p.setViewportSize({ width: 390, height: 844 })
await shot('mobile')
await p.setViewportSize({ width: 1440, height: 900 })
await click('#import')
await p.setInputFiles('#models', 'tests/minimal.fbx')
await p.waitForSelector('#modal', { state: 'hidden' })
await click('#v0')
await p.selectOption('#projection', { label: 'Ortográfica' })
for (let ext of ['png', 'jpeg', 'webp']) {
  const img = await p.evaluate((ext) => {
    const a = document.createElement('canvas')
    a.width = 240
    a.height = 200
    const c = a.getContext('2d')
    c.fillStyle = 'white'
    c.fillRect(0, 0, 240, 200)
    c.fillStyle = 'black'
    c.fillRect(40, 20, 160, 160)
    return a.toDataURL('image/' + ext)
  }, ext)
  const name = 'square.' + ext
  await p.setInputFiles('#images', {
    name,
    mimeType: 'image/' + ext,
    buffer: Buffer.from(img.split(',')[1], 'base64'),
  })
  await p.waitForFunction(
    (name) => document.querySelector('#refname').textContent === name,
    name,
  )
  assert.equal(await p.inputValue('#mode'), 'Sobreposição')
}
await p.selectOption('#mode', { label: 'Divisor' })
await p.locator('#opacity').fill('30')
await p.selectOption('#mode', { label: 'Lado a lado' })
await p.selectOption('#mode', { label: 'Silhuetas' })
await click('[data-tab=settings]')
await click('#savecam')
const pose = () =>
  p.locator('#camfields input').evaluateAll((els) => els.map((e) => e.value))
const before = await pose()
await click('#import')
await p.check('#keep')
await p.setInputFiles('#models', {
  name: 'other.obj',
  mimeType: 'text/plain',
  buffer: Buffer.from('o alca\nv 0 0 0\nv 1 0 0\nv 1 2 0\nf 1 2 3\n'),
})
await p.waitForSelector('#modal', { state: 'hidden' })
assert.deepEqual(await pose(), before)
assert.equal(await p.textContent('#refname'), 'square.webp')
assert.equal(await p.textContent('#version'), 'v2')
await click('#history')
await click('#body .primary')
assert.equal(await p.textContent('#filename'), 'minimal.fbx')
await click('#flip')
assert.equal(await p.textContent('#filename'), 'other.obj')
await click('#done')
await click('[data-tab=analysis]')
await p.waitForSelector('#diagnostics .field')
await shot('triangle')
console.log(await p.textContent('#scores'))
await browser.close()
