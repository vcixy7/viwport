import { page as p, browser } from '../check.js'
import assert from 'node:assert/strict'
await p.click('#import')
await p.setInputFiles('#models', {
  name: 'cruzamento.obj',
  mimeType: 'text/plain',
  buffer: Buffer.from(
    'o teste\nv 0 0 0\nv 2 0 0\nv 0 2 0\nv .2 .2 -1\nv .2 .2 1\nv 1 .2 0\nf 1 2 3\nf 4 5 6\n',
  ),
})
await p.click('[data-tab=analysis]')
await p.locator('summary').filter({ hasText: 'Autointerseções' }).click()
await p.click('.finding button:visible')
assert.equal(await p.textContent('#partTitle'), 'teste')
await p.getByText('Limpar destaque', { exact: true }).click()
await p.locator('summary').filter({ hasText: 'Arestas abertas' }).click()
await p.check('.finding input[type=checkbox]')
const file = p.waitForEvent('download')
await p.click('#export')
await p.click('#json')
const result = JSON.parse(
  await (await file).createReadStream().then(async (stream) => {
    let s = ''
    stream.setEncoding('utf8')
    for await (const chunk of stream) s += chunk
    return s
  }),
)
assert.deepEqual(result.malha.aberturasIntencionais, ['teste'])
assert.equal(result.malha.alertas.autointersecoes, 1)
await browser.close()
