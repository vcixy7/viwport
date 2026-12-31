import { Box3, DoubleSide, Matrix4, Ray, Vector3 } from 'three'
import { makeTree } from './intersections.js'

const identity = new Matrix4()
const rayDirection = new Vector3(0.72347, 0.34191, 0.62317).normalize()
export function pairKey(a, b) {
  return JSON.stringify([a, b].sort())
}

function surface(mesh, transform) {
  const matrix = new Matrix4().fromArray(transform)
  const points = new Float64Array(mesh.xyz.length)
  const point = new Vector3(),
    box = new Box3()
  for (let i = 0; i < points.length; i += 3) {
    point.fromArray(mesh.xyz, i).applyMatrix4(matrix)
    box.expandByPoint(point)
    point.toArray(points, i)
  }
  let tree
  return {
    box,
    points,
    closed: mesh.closed,
    get tree() {
      if (!tree) {
        tree = makeTree(points, mesh.index)
        tree.geometry.boundsTree = tree
      }
      return tree
    },
  }
}
function contains(solid, p, epsilon) {
  if (!solid.closed || !solid.box.containsPoint(p)) return false
  if (solid.tree.closestPointToPoint(p, {}, 0, epsilon)?.distance <= epsilon)
    return false
  const hits = solid.tree.raycast(new Ray(p, rayDirection), DoubleSide)
  return hits.length % 2 === 1
}
function inside(solid, other, epsilon) {
  if (!solid.closed) return false
  const p = new Vector3()
  // Interior samples also detect containment without a surface crossing.
  const step = Math.max(3, 3 * Math.floor(other.points.length / 96))
  for (let i = 0; i < other.points.length; i += step) {
    p.fromArray(other.points, i)
    if (contains(solid, p, epsilon)) return p.toArray()
  }
  return false
}
function cuts(a, b, tolerance) {
  let low = Infinity,
    high = -Infinity
  for (const p of [a.a, a.b, a.c]) {
    const d = b.plane.distanceToPoint(p)
    low = Math.min(d, low)
    high = Math.max(high, d)
  }
  return low < -tolerance && high > tolerance
}
function measure(a, b, epsilon) {
  let touch = null,
    cross = null
  if (a.box.intersectsBox(b.box)) {
    a.tree.bvhcast(b.tree, identity, {
      intersectsTriangles(t, u, i, j) {
        if (!t.intersectsTriangle(u)) return false
        const location = {
          faces: [i, j],
          ponto: t.getMidpoint(new Vector3()).toArray(),
        }
        if (cuts(t, u, epsilon) && cuts(u, t, epsilon)) {
          cross = location
          return true
        }
        touch ??= location
        return false
      },
    })
    if (!cross) {
      const center = a.box.clone().intersect(b.box).getCenter(new Vector3())
      const p =
        (contains(a, center, epsilon) &&
          contains(b, center, epsilon) &&
          center.toArray()) ||
        inside(a, b, epsilon) ||
        inside(b, a, epsilon)
      if (p) cross = { ponto: p }
    }
    if (cross) return { estado: 'interferência', distancia: 0, ...cross }
    if (touch) return { estado: 'contato', distancia: 0, ...touch }
  }
  const nearest = a.tree.closestPointToGeometry(
    b.tree.geometry,
    identity,
    {},
    {},
  )
  if (!nearest) throw Error('Geometria sem distância calculável.')
  return {
    estado: nearest.distance <= epsilon ? 'contato' : 'separadas',
    distancia: nearest.distance,
    ponto: nearest.point.toArray(),
  }
}
function satisfies(m, rule) {
  if (!rule) return m.estado !== 'interferência'
  if (rule.type === 'sobreposição') return true
  if (rule.type === 'contato') return m.estado === 'contato'
  return m.estado === 'separadas' && m.distancia >= rule.min
}
export function contacts(meshes, rules) {
  const parts = meshes.map((m) => {
    const before = surface(m, m.before)
    const changed = m.before.some((x, i) => x !== m.after[i])
    return {
      name: m.name,
      changed,
      before,
      after: changed ? surface(m, m.after) : before,
    }
  })
  const results = []
  const lookup = new Map(rules.map((r) => [pairKey(r.a, r.b), r]))
  for (let i = 0; i < parts.length; i++)
    for (let j = i + 1; j < parts.length; j++) {
      const a = parts[i],
        b = parts[j],
        rule = lookup.get(pairKey(a.name, b.name))
      if (!rule && !a.changed && !b.changed) continue
      const epsilon =
        Math.max(
          a.before.box.getSize(new Vector3()).length(),
          b.before.box.getSize(new Vector3()).length(),
        ) * 1e-7
      const near = (key) =>
        a[key].box.clone().expandByScalar(epsilon).intersectsBox(b[key].box)
      if (!rule && !near('before') && !near('after')) continue
      const before = measure(a.before, b.before, epsilon)
      const after =
        a.changed || b.changed ? measure(a.after, b.after, epsilon) : before
      if (
        !rule &&
        before.estado === after.estado &&
        after.estado === 'separadas'
      )
        continue
      results.push({
        partes: [a.name, b.name],
        regra: rule,
        antes: before,
        depois: after,
        mudou: before.estado !== after.estado,
        atendia: satisfies(before, rule),
        atende: satisfies(after, rule),
      })
    }
  return results.sort(
    (a, b) =>
      Number(b.mudou) - Number(a.mudou) || Number(a.atende) - Number(b.atende),
  )
}
