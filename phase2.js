import { page as p, browser, shot } from './check.js'
import assert from 'node:assert/strict'
const click = (q) => p.click(q)
const scale = () => p.inputValue('[data-key="scale"][data-axis="y"]')
await click('#jsonEdit')
await p.fill(
  '#code',
  '{"correcoes":[{"parte":"ausente","operacao":"escala","eixo":"y","fator":0.92}]}',
)
await click('#preview')
assert(await p.isDisabled('#approve'))
await p.fill(
  '#code',
  '{"correcoes":[{"parte":"Fone direito","operacao":"escala","eixo":"y","fator":0.92}]}',
)
await click('#preview')
assert.equal(await p.textContent('#version'), 'v1')
await click('#approve')
assert.equal(await scale(), '0.92')
await click('#undo')
assert.equal(await scale(), '1')
await click('#redo')
assert.equal(await scale(), '0.92')
await click('#translate')
await shot('edit')
await click('#ruler')
const box = await p.locator('#viewport').boundingBox()
for (const [x, y] of [
  [0.605, 0.61],
  [0.64, 0.63],
])
  await p.mouse.click(box.x + box.width * x, box.y + box.height * y)
assert.match(await p.textContent('#hint'), /Distância/)
await browser.close()
