import test from 'node:test'
import assert from 'node:assert/strict'
import { analyze } from '../mesh.js'
import { validate } from '../corrections.js'
import { Object3D } from 'three'
const xyz = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]
const tetra = [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3]
test('volume fechado e inversão global', () => {
  const result = analyze({ xyz, index: tetra })
  assert.equal(result.arestasAbertas, 0)
  assert.equal(result.componentesInvertidos, 0)
  assert.equal(
    analyze({ xyz, index: [...tetra].reverse() }).componentesInvertidos,
    1,
  )
})
test('bordas abertas, orientação e arestas não manifold', () => {
  assert.equal(analyze({ xyz, index: tetra.slice(3) }).arestasAbertas, 3)
  assert.equal(
    analyze({ xyz, index: [0, 1, 2, ...tetra.slice(3)] }).orientacaoIncoerente,
    3,
  )
  assert.equal(analyze({ xyz, index: [...tetra, 0, 1, 2] }).naoManifold, 3)
})
test('ilhas desconectadas', () => {
  const result = analyze({
    xyz: [...xyz, ...xyz.map((x) => x + 10)],
    index: [...tetra, ...tetra.map((x) => x + 4)],
  })
  assert.equal(result.ilhasExtras, 1)
})
const part = new Object3D()
part.name = 'alca'
const edit = {
  parte: 'alca',
  operacao: 'escala',
  eixo: 'y',
  fator: 0.92,
  motivo: 'mais alta que a referência',
  prioridade: 'alta',
}
const plan = (correcoes) => validate(JSON.stringify({ correcoes }), [part])
test('validação acumula mudanças sem aplicá-las', () => {
  const preview = plan([edit, edit])
  assert.equal(preview[1].after, 0.92 * 0.92)
  assert.equal(part.scale.y, 1)
})
test('entrada inválida rejeitada por inteiro', () => {
  for (const invalid of [
    { eixo: 't' },
    { operacao: 'desconhecida' },
    { fator: -1 },
    { fator: '1' },
    { parte: 'ausente' },
    { extra: 1 },
  ]) {
    assert.throws(() => plan([edit, { ...edit, ...invalid }]))
    assert.equal(part.scale.y, 1)
  }
})

test('duas cascas unidas por um vértice têm leques desconectados', () => {
  const second = [...tetra].reverse().map((i) => (i ? i + 3 : 0))
  const r = analyze({
    xyz: [...xyz, -1, 0, 0, 0, -1, 0, 0, 0, -1],
    index: [...tetra, ...second],
  })
  assert.equal(r.verticesNaoManifold, 1)
  assert.equal(r.ocorrencias.verticesNaoManifold[0].length, 2)
  assert.deepEqual(analyze({ xyz, index: tetra }).ocorrencias, {})
})
test('cruzamento entre faces e localização de uma abertura', () => {
  const r = analyze({
    xyz: [0, 0, 0, 2, 0, 0, 0, 2, 0, 0.2, 0.2, -1, 0.2, 0.2, 1, 1, 0.2, 0],
  })
  assert.deepEqual(r.ocorrencias.autointersecoes, [[0, 1]])
  assert.equal(r.ocorrencias.arestasAbertas.length, 6)
  assert.equal(analyze({ xyz: xyz.slice(0, 9) }).verticesNaoManifold, 0)
})

import { registration } from '../alignment.js'
import { Vector3, Matrix4 } from 'three'
test('referencial rígido recupera os pontos sem alterar a escala', () => {
  const marks = [
    new Vector3(1, 2, 3),
    new Vector3(5, 2, 3),
    new Vector3(2, 5, 4),
  ]
  const transform = new Matrix4().makeRotationZ(0.43).setPosition(10, 4, 2)
  const moved = marks.map((p) => p.clone().applyMatrix4(transform))
  const { matrix, residual } = registration(moved, marks)
  assert.ok(residual < 1e-10)
  assert.ok(Math.abs(matrix.determinant() - 1) < 1e-10)
  assert.throws(() => registration([marks[0], marks[0], marks[1]], marks))
})
import { BoxGeometry } from 'three'
import { contacts } from '../contacts.js'
function cube(name, x, y, scale = 1) {
  const box = new BoxGeometry(2, 2, 2)
  return {
    name,
    xyz: box.attributes.position.array,
    index: box.index.array,
    closed: true,
    before: new Matrix4().makeScale(scale, 1, 1).setPosition(x, 0, 0).toArray(),
    after: new Matrix4().makeScale(scale, 1, 1).setPosition(y, 0, 0).toArray(),
  }
}
test('a prévia distingue contato, interferência e folga em coordenadas globais', () => {
  const fixed = cube('base', 0, 0, 2)
  const [pair] = contacts([fixed, cube('peça', 3, 2.5)], [])
  assert.equal(pair.antes.estado, 'contato')
  assert.equal(pair.depois.estado, 'interferência')
  assert.equal(pair.atende, false)
  const [gap] = contacts(
    [fixed, cube('peça', 3, 4)],
    [{ a: 'base', b: 'peça', type: 'folga', min: 0.9 }],
  )
  assert.equal(gap.atende, true)
  assert.equal(gap.depois.distancia, 1)
})
import { measureRegions } from '../regions.js'
test('um furo de quatro pixels desaparece na meta global e aparece no recorte', () => {
  const a = new Uint8Array(10000).fill(1),
    b = a.slice()
  for (const k of [4949, 4950, 5049, 5050]) a[k] = 0
  const [region, line] = measureRegions(
    a,
    b,
    100,
    [
      { tipo: 'área', pontos: [48, 48, 51, 51] },
      { tipo: 'seção', pontos: [40, 49, 60, 49] },
    ],
    0.5,
  )
  assert.ok(a.reduce((x, y) => x + y) / a.length > 0.95)
  assert.equal(region.iou, 0.75)
  assert.equal(region.sobra, 4)
  assert.equal(region.contornoMaxPx, 48)
  assert.equal(line.desvioMm, 1)
})
import { ExtendedTriangle } from 'three-mesh-bvh'
test('BVH encontra os mesmos pares de faces que a comparação exaustiva', () => {
  let seed = 799
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const xyz = Array.from({ length: 9 * 65 }, random)
  const faces = Array.from({ length: 65 }, (_, i) => {
    const tri = new ExtendedTriangle()
    tri.a.fromArray(xyz, i * 9)
    tri.b.fromArray(xyz, i * 9 + 3)
    tri.c.fromArray(xyz, i * 9 + 6)
    tri.needsUpdate = true
    return tri
  })
  const expected = []
  for (const [i, a] of faces.entries())
    for (const [j, b] of faces.entries())
      if (i < j && a.intersectsTriangle(b)) expected.push([i, j])
  assert.deepEqual(
    analyze({ xyz }).ocorrencias.autointersecoes.sort(),
    expected.sort(),
  )
})
