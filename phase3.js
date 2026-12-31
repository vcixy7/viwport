import { page as p, browser, shot } from './check.js'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { unzipSync, strFromU8 } from 'fflate'
const click = (q) => p.click(q)
async function download(t) {
  const d = p.waitForEvent('download', { timeout: 90000 })
  if (t === 'zip') await click('#package')
  else {
    await click('#export')
    await click('#' + t)
  }
  await (await d).saveAs('results/out.' + t)
  console.log('Exported', t)
}
await click('[data-tab=analysis]')
await p.waitForSelector('#diagnostics .field')
await click('#showDiff')
await shot('silhouette')
console.log(await p.textContent('#scores'))
await click('[data-tab=settings]')
let zoom = p.locator('#camfields input').nth(7)
await zoom.fill('1.19')
await zoom.press('Enter')
await zoom.blur()
await click('[data-tab=analysis]')
await p.waitForTimeout(600)
console.log(await p.textContent('#scores'))
await download('zip')
let entries = unzipSync(readFileSync('results/out.zip')),
  r = JSON.parse(strFromU8(entries['relatorio.json']))
writeFileSync('results/out.png', entries['prancha.png'])
console.log(r.comparacao, r.malha.alertas)
assert(r.comparacao.meta2D)
await click('#showDiff')
await download('glb')
async function load(files) {
  await click('#import')
  await p.setInputFiles('#models', files)
  await p.waitForSelector('#modal', { state: 'hidden', timeout: 30000 })
  console.log(
    'Import',
    await p.textContent('#filename'),
    await p.textContent('#stats'),
  )
}
await load('results/out.glb')
writeFileSync(
  'results/simple.obj',
  'o alca\nv 0 0 0\nv 1 0 0\nv 1 2 0\nf 1 2 3\n',
)
await load('results/simple.obj')
for (let t of ['stl', 'obj', 'json']) await download(t)
await load('results/out.stl')
await load('results/out.obj')
let bytes = Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer)
writeFileSync('results/simple.bin', bytes)
writeFileSync(
  'results/simple.gltf',
  JSON.stringify({
    asset: { version: '2.0' },
    buffers: [{ uri: 'simple.bin', byteLength: 36 }],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: 'VEC3',
        min: [0, 0, 0],
        max: [1, 1, 0],
      },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    nodes: [{ mesh: 0 }],
    scenes: [{ nodes: [0] }],
    scene: 0,
  }),
)
await load(['results/simple.gltf', 'results/simple.bin'])
await load('tests/minimal.fbx')
await browser.close()
