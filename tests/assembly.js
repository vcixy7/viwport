import { page as p, browser, shot } from '../check.js'
import { BoxGeometry, Group, Mesh } from 'three'
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const click = (q) => p.click(q)
const group = new Group()
for (const x of [0, 3]) {
  const part = new Mesh(new BoxGeometry(2, 2, 2))
  part.name = x ? 'alca' : 'base'
  part.position.x = x
  group.add(part)
}
group.updateMatrixWorld()
async function load(file, keep = false) {
  await click('#import')
  if (keep) await p.check('#keep')
  await p.setInputFiles('#models', file)
  await p.waitForSelector('#modal', { state: 'hidden' })
}
async function download(ext) {
  const d = p.waitForEvent('download')
  await click('#export')
  await click('#' + ext)
  const path = 'results/montagem.' + ext
  await (await d).saveAs(path)
  return ext === 'json' ? JSON.parse(readFileSync(path)) : path
}
await load({
  name: 'junta.obj',
  mimeType: 'text/plain',
  buffer: Buffer.from(new OBJExporter().parse(group)),
})
await click('#v0')
await p.selectOption('#projection', { label: 'Ortográfica' })
async function reference(side) {
  const img = await p.evaluate((side) => {
    const c = document.createElement('canvas')
    c.width = c.height = 710
    const ctx = c.getContext('2d')
    if (side) {
      ctx.fillRect(255, 255, 200, 200)
      ctx.fillRect(15, 255, 200, 200)
    } else ctx.fillRect(105, 255, 370, 200)
    return c.toDataURL().split(',')[1]
  }, side)
  const chooser = p.waitForEvent('filechooser')
  await click(side ? '#addView' : '#loadRef')
  await (
    await chooser
  ).setFiles({
    name: side ? 'Lateral.png' : 'Frente.png',
    mimeType: 'image/png',
    buffer: Buffer.from(img, 'base64'),
  })
  await p.waitForFunction(
    (side) =>
      document.querySelector('#refname').textContent ===
      (side ? 'Lateral.png' : 'Frente.png'),
    side,
  )
}
await reference(false)
await reference(true)
await click('#v3')
await p.selectOption('#referenceList', { index: 0 })
await click('[data-tab=analysis]')
await click('#rules')
await p.selectOption('#relation', 'folga')
await p.fill('#gap', '0.3')
await click('#saveRule')
await click('#close')
const before = await download('json')
async function preview(fix) {
  await click('#jsonEdit')
  const changes = [{ parte: 'alca', operacao: 'mover', eixo: 'x', valor: -1.3 }]
  if (fix)
    changes.push({ parte: 'alca', operacao: 'mover', eixo: 'z', valor: 2.4 })
  await p.fill('#code', JSON.stringify({ correcoes: changes }))
  await click('#preview')
  await p
    .waitForSelector('#approve:enabled', { timeout: 15000 })
    .catch(async (e) => {
      console.error(await p.textContent('#review'))
      throw e
    })
  assert.equal(await p.locator('.comparison canvas').count(), 4)
  console.log(await p.textContent('#review'))
}
await preview(false)
assert.match(await p.textContent('#review'), /interferência/)
await shot('proposta')
await click('#close')
const cancelled = await download('json')
assert.deepEqual(cancelled.partes, before.partes)
assert.deepEqual(cancelled.versao, before.versao)
await preview(true)
assert.doesNotMatch(await p.textContent('#review'), /interferência/)
await click('#approve')
const accepted = await download('json')
const r = accepted.montagem.ultimaCorrecao
assert.ok(r.pares[0].atende)
assert.ok(Math.abs(r.pares[0].depois.distancia - 0.4) < 1e-5)
assert.ok(accepted.comparacao.iou > before.comparacao.iou)
for (let i = 0; i < 2; i++) {
  assert.equal(
    accepted.vistas[i].comparacao.iou,
    r.vistasDepois[i].comparacao.iou,
  )
  assert.ok(accepted.vistas[i].comparacao.iou > 0.98)
}
await click('#undo')
assert.deepEqual((await download('json')).partes, before.partes)
await click('#redo')
const glb = await download('glb')
await load(glb, true)
const roundtrip = await download('json')
assert.ok(roundtrip.montagem.verificacaoAtual[0].atende)
assert.deepEqual(
  roundtrip.transformacaoExibicao,
  accepted.transformacaoExibicao,
)
assert.ok(roundtrip.vistas.every((r) => r.comparacao.iou > 0.98))
console.log(
  'Montagem aprovada e reimportada',
  roundtrip.vistas.map((r) => r.comparacao.iou),
)
await browser.close()
