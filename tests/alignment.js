import { page as p, browser } from '../check.js'
import assert from 'node:assert/strict'
async function load(width, keep = false) {
  await p.click('#import')
  if (keep) await p.check('#keep')
  await p.setInputFiles('#models', {
    name: 'painel.obj',
    mimeType: 'text/plain',
    buffer: Buffer.from(
      'o face\nv 0 0 0\nv ' +
        width +
        ' 0 0\nv ' +
        width +
        ' 2 0\nv 0 2 0\nf 1 2 3 4\n',
    ),
  })
  await p.waitForSelector('#modal', { state: 'hidden' })
}
async function report() {
  const d = p.waitForEvent('download')
  await p.click('#export')
  await p.click('#json')
  const stream = await (await d).createReadStream()
  let data = ''
  stream.setEncoding('utf8')
  for await (const chunk of stream) data += chunk
  return JSON.parse(data)
}
await load(2)
await p.click('#v0')
await p.selectOption('#projection', { label: 'Ortográfica' })
await p.locator('.registration summary').click()
await p.click('#anchor')
const b = await p.locator('#viewport').boundingBox()
for (const [x, y] of [
  [-0.2, 0],
  [0.2, 0],
  [0, 0.2],
])
  await p.mouse.click(
    b.x + b.width / 2 + x * b.height,
    b.y + b.height / 2 + y * b.height,
  )
await p.fill('#known', '100')
await p.click('#calibrate')
const before = await report()
assert.ok(before.calibracao.mmPerUnit > 80)
await load(2, true)
assert.deepEqual(
  (await report()).transformacaoExibicao,
  before.transformacaoExibicao,
)
await load(2.3, true)
const after = await report()
assert.deepEqual(after.transformacaoExibicao, before.transformacaoExibicao)
assert.deepEqual(after.camera, before.camera)
assert.deepEqual(after.vistas[0].pontos, before.vistas[0].pontos)
await p.click('#v3')
const chooser = p.waitForEvent('filechooser')
await p.click('#addView')
await (
  await chooser
).setFiles({
  name: 'outra.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    await p.locator('#ref').evaluate((e) => e.src.split(',')[1]),
    'base64',
  ),
})
await p.waitForFunction(
  () => document.querySelector('#referenceList').options.length === 2,
)
await p.click('#v4')
await p.selectOption('#referenceList', { index: 0 })
const multi = await report()
assert.equal(multi.vistas.length, 2)
assert.notDeepEqual(multi.vistas[0].camera.pos, multi.vistas[1].camera.pos)
console.log('Referências, escala e reimportação OK')
await browser.close()
