import { page as p, browser } from '../check.js'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
async function report() {
  const d = p.waitForEvent('download')
  await p.click('#export')
  await p.click('#json')
  await (await d).saveAs('results/atual.json')
  return JSON.parse(readFileSync('results/atual.json'))
}
await p.click('[data-tab=analysis]')
await p.click('#showDiff')
const first = await report()
await p.mouse.move(430, 390)
await p.mouse.down()
await p.mouse.move(530, 370, { steps: 5 })
await p.waitForSelector('#scores [data-pending]')
await p.mouse.up()
await p.waitForSelector('#scores [data-pending]', { state: 'detached' })
await p.click('#v6')
const full = await report()
assert.deepEqual(first.comparacao, full.comparacao)
assert.equal(full.comparacao.resolucao, 768)
await p.click('#showDiff')
await p.click('[data-tab=settings]')
const axis = p.locator('input[data-key=scale][data-axis=y]')
for (const m of ['1.02', '0.97', '1.04']) {
  await axis.fill(m)
  await axis.press('Enter')
  await axis.blur()
}
const last = await report()
assert.equal(last.versao.numero, 4)
assert.equal(last.modelo.escala[1], 1.04)
assert.equal(last.comparacao.iou, last.vistas[0].comparacao.iou)
assert.notEqual(last.comparacao.iou, first.comparacao.iou)
console.log(
  'Inicial, após órbita e após v4',
  first.comparacao.iou,
  full.comparacao.iou,
  last.comparacao.iou,
)
await browser.close()
