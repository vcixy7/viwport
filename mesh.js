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
  const find = (a) => {
    while (a !== parent[a]) {
      parent[a] = parent[parent[a]]
      a = parent[a]
    }
    return a
  }
  const link = (a, b) => {
    let lo = Math.min(a, b),
      hi = Math.max(a, b)
    const key = lo * vertices + hi,
      entry = edges.get(key) || [0, 0, lo]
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
      degenerate++
      continue
    }
    link(u, v)
    link(v, w)
    link(w, u)
    if (
      normals &&
      x * (normals[a] + normals[b] + normals[c]) +
        y * (normals[a + 1] + normals[b + 1] + normals[c + 1]) +
        z * (normals[a + 2] + normals[b + 2] + normals[c + 2]) <
        0
    )
      opposed++
    volumes.push([
      u,
      x * (xyz[a] - min[0]) +
        y * (xyz[a + 1] - min[1]) +
        z * (xyz[a + 2] - min[2]),
    ])
  }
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
  for (let [n, d, a] of edges.values()) {
    if (n !== 2 || d) bad.add(find(a))
    if (n === 1) boundary++
    else if (n > 2) nonManifold++
    else if (d) inconsistent++
  }
  for (let [id, sum] of sums) if (!bad.has(id) && sum < 0) inverted++
  return {
    nome: name,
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
