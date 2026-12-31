import { BufferAttribute, BufferGeometry, Matrix4 } from 'three'
import { MeshBVH, ExtendedTriangle } from 'three-mesh-bvh'

export function makeTree(xyz, index) {
  const geometry = new BufferGeometry()
  geometry.setAttribute(
    'position',
    new BufferAttribute(
      ArrayBuffer.isView(xyz) ? xyz : Float64Array.from(xyz),
      3,
    ),
  )
  if (index)
    geometry.setIndex(
      new BufferAttribute(
        ArrayBuffer.isView(index) ? index : Uint32Array.from(index),
        1,
      ),
    )
  return new MeshBVH(geometry, { indirect: true, maxLeafSize: 4 })
}

// Exclude incident faces. Their shared edge or vertex is expected to touch.
export function crossings(xyz, index, welded, valid) {
  const pairs = []
  if (valid.length < 2) return pairs
  const tree = makeTree(xyz, index)
  const corner = (i) => welded[index ? index[i] : i]
  // Each leaf pair is visited twice in a self-query. Compare index ranges
  // and exact face bounds before constructing either triangle.
  const at = (i) => (index ? index[i] : i)
  const bounds = new Float64Array(6 * valid.length)
  for (let face = 0; face < valid.length; face++) {
    const offset = face * 3
    for (let axis = 0; axis < 3; axis++) {
      const x = xyz[3 * at(offset) + axis],
        y = xyz[3 * at(offset + 1) + axis],
        z = xyz[3 * at(offset + 2) + axis]
      bounds[6 * face + axis] = Math.min(x, y, z)
      bounds[6 * face + axis + 3] = Math.max(x, y, z)
    }
  }
  function candidate(i, j) {
    if (!valid[i] || !valid[j]) return false
    for (let k = 0; k < 3; k++) {
      const a = 6 * i + k,
        b = 6 * j + k
      if (bounds[a] > bounds[b + 3] || bounds[b] > bounds[a + 3]) return false
    }
    for (let k = 0; k < 3; k++) {
      const id = corner(3 * i + k)
      if (
        id === corner(3 * j) ||
        id === corner(3 * j + 1) ||
        id === corner(3 * j + 2)
      )
        return false
    }
    return true
  }
  const first = new ExtendedTriangle(),
    second = new ExtendedTriangle()
  function read(tri, face) {
    tri.a.fromArray(xyz, 3 * at(3 * face))
    tri.b.fromArray(xyz, 3 * at(3 * face + 1))
    tri.c.fromArray(xyz, 3 * at(3 * face + 2))
    tri.needsUpdate = true
  }
  tree.bvhcast(tree, new Matrix4(), {
    intersectsRanges(a, n, b, m) {
      if (a > b) return false
      for (let x = a; x < a + n; x++) {
        const i = tree.resolveTriangleIndex(x)
        for (let y = Math.max(x + 1, b); y < b + m; y++) {
          const j = tree.resolveTriangleIndex(y)
          if (!candidate(i, j)) continue
          read(first, i)
          read(second, j)
          if (first.intersectsTriangle(second))
            pairs.push([Math.min(i, j), Math.max(i, j)])
        }
      }
      return false
    },
  })
  return pairs
}
