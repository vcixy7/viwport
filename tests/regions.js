import { page as p, browser, shot } from '../check.js'
import assert from 'node:assert/strict'
await p.click('[data-tab=analysis]')
await p.click('#maskEditor')
const area = await p.locator('#drawing').boundingBox()
async function drag(x, y, u, v) {
  await p.mouse.move(area.x + x * area.width, area.y + y * area.height)
  await p.mouse.down()
  await p.mouse.move(area.x + u * area.width, area.y + v * area.height, {
    steps: 5,
  })
  await p.mouse.up()
}
await p.fill('#detailName', 'Almofada')
await drag(0.46, 0.55, 0.8, 0.8)
await p.selectOption('#brush', 'seção')
await p.fill('#detailName', 'Arco')
await drag(0.48, 0.02, 0.48, 0.3)
await p.selectOption('#brush', 'erase')
await drag(0.58, 0.67, 0.65, 0.68)
await shot('mask')
await p.click('#applyMask')
await p.waitForSelector('#localScores p')
const scores = await p.textContent('#localScores')
console.log(scores)
assert.match(scores, /Almofada · IoU/)
assert.match(scores, /Arco · Referência/)
assert.doesNotMatch(scores, /mm na projeção/)
await p.click('#maskEditor')
await p.click('#undoStroke')
await p.click('#applyMask')
await p.waitForFunction(
  (old) => document.querySelector('#localScores').textContent !== old,
  scores,
)
await shot('detalhes')
await browser.close()
