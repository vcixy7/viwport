import { crossings } from './intersections.js'
// Weld coincident positions for topology only, leaving the source geometry intact.
export function analyze({ xyz, index, normals, name }) {
  let vertices = xyz.length / 3,
    triangles = Math.floor((index?.length ?? vertices) / 3)
  let map = new Map(),
    edges = new Map(),
    ids = new Uint32Array(vertices),
    parent = new Uint32Array(vertices)
  let min = [Infinity, Infinity, Infinity],
    max = min.map((x) => -x)
  for (let i = 0; i < xyz.length; i++) {
    let k = i % 3
    min[k] = Math.min(min[k], xyz[i])
    max[k] = Math.max(max[k], xyz[i])
  }
  let eps = (Math.max(...max.map((x, i) => x - min[i])) || 1) * 1e-6
  for (let i = 0; i < vertices; i++) {
    let key = [0, 1, 2]
      .map((k) => Math.round((xyz[3 * i + k] - min[k]) / eps))
      .join(',')
    if (!map.has(key)) map.set(key, map.size)
    ids[i] = map.get(key)
    parent[i] = i
  }
  const issues = {}
  function mark(key, ...faces) {
    if (!issues[key]) issues[key] = []
    issues[key].push(faces)
  }
  // Each corner starts as an independent fan. Only edges can join two fans.
  const fans = new Uint32Array(triangles * 3)
  const valid = new Uint8Array(triangles)
  const corner = (i) => ids[index ? index[i] : i]
  const next = (i) => (i % 3 === 2 ? i - 2 : i + 1)
  const root = (i) => {
    while (fans[i] !== i) {
      fans[i] = fans[fans[i]]
      i = fans[i]
    }
    return i
  }
  const find = (a) => {
    while (a !== parent[a]) {
      parent[a] = parent[parent[a]]
      a = parent[a]
    }
    return a
  }
  const link = (a, b, i) => {
    let lo = Math.min(a, b),
      hi = Math.max(a, b)
    const key = lo * vertices + hi,
      entry = edges.get(key) || [0, 0, lo, i]
    if (entry[0]) {
      const j = entry[3]
      const same = corner(j) === a
      fans[root(i)] = root(same ? j : next(j))
      fans[root(next(i))] = root(same ? next(j) : j)
    }
    entry[0]++
    entry[1] += a < b ? 1 : -1
    edges.set(key, entry)
    parent[find(a)] = find(b)
  }
  let degenerate = 0,
    opposed = 0
  const volumes = []
  for (let i = 0; i < triangles * 3; i += 3) {
    let a = index ? index[i] : i,
      b = index ? index[i + 1] : i + 1,
      c = index ? index[i + 2] : i + 2
    let u = ids[a],
      v = ids[b],
      w = ids[c]
    if (u === v || v === w || w === u) {
      mark('degenerados', i / 3)
      degenerate++
      continue
    }
    a *= 3
    b *= 3
    c *= 3
    let ax = xyz[b] - xyz[a],
      ay = xyz[b + 1] - xyz[a + 1],
      az = xyz[b + 2] - xyz[a + 2],
      bx = xyz[c] - xyz[a],
      by = xyz[c + 1] - xyz[a + 1],
      bz = xyz[c + 2] - xyz[a + 2]
    let x = ay * bz - az * by,
      y = az * bx - ax * bz,
      z = ax * by - ay * bx
    if (x * x + y * y + z * z < eps ** 4) {
      mark('degenerados', i / 3)
      degenerate++
      continue
    }
    valid[i / 3] = 1
    fans[i] = i
    fans[i + 1] = i + 1
    fans[i + 2] = i + 2
    link(u, v, i)
    link(v, w, i + 1)
    link(w, u, i + 2)
    if (
      normals &&
      x * (normals[a] + normals[b] + normals[c]) +
        y * (normals[a + 1] + normals[b + 1] + normals[c + 1]) +
        z * (normals[a + 2] + normals[b + 2] + normals[c + 2]) <
        0
    ) {
      opposed++
      mark('normaisOpostas', i / 3)
    }
    volumes.push([
      u,
      x * (xyz[a] - min[0]) +
        y * (xyz[a + 1] - min[1]) +
        z * (xyz[a + 2] - min[2]),
    ])
  }
  const first = new Int32Array(vertices).fill(-1)
  const split = new Set(),
    representatives = new Map()
  for (let i = 0; i < fans.length; i++) {
    if (!valid[Math.floor(i / 3)]) continue
    const id = corner(i)
    if (first[id] === -1) first[id] = i
    else if (root(first[id]) !== root(i) && !split.has(id)) {
      split.add(id)
      mark('verticesNaoManifold', Math.floor(first[id] / 3), Math.floor(i / 3))
    }
    const component = find(id)
    if (!representatives.has(component))
      representatives.set(component, Math.floor(i / 3))
  }
  for (const face of [...representatives.values()].slice(1))
    mark('ilhasExtras', face)
  const intersections = crossings(xyz, index, ids, valid)
  if (intersections.length) issues.autointersecoes = intersections
  let sums = new Map(),
    bad = new Set()
  for (let [id, vol] of volumes) {
    let k = find(id)
    sums.set(k, (sums.get(k) || 0) + vol)
  }
  let boundary = 0,
    nonManifold = 0,
    inconsistent = 0,
    inverted = 0
  for (let [n, d, a, i] of edges.values()) {
    const face = Math.floor(i / 3)
    if (n !== 2 || d) bad.add(find(a))
    if (n === 1) {
      boundary++
      mark('arestasAbertas', face)
    } else if (n > 2) {
      nonManifold++
      mark('naoManifold', face)
    } else if (d) {
      inconsistent++
      mark('orientacaoIncoerente', face)
    }
  }
  for (let [id, sum] of sums)
    if (!bad.has(id) && sum < 0) {
      inverted++
      mark('componentesInvertidos', representatives.get(id))
    }
  return {
    nome: name,
    verticesNaoManifold: split.size,
    autointersecoes: intersections.length,
    ocorrencias: issues,
    vertices,
    facesTrianguladas: triangles,
    triangulos: triangles,
    arestasAbertas: boundary,
    naoManifold: nonManifold,
    orientacaoIncoerente: inconsistent,
    componentesInvertidos: inverted,
    normaisOpostas: opposed,
    componentes: sums.size,
    ilhasExtras: Math.max(0, sums.size - 1),
    degenerados: degenerate,
  }
}
