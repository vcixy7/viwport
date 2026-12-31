import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// All lengths in millimetres. Cups are surfaces of revolution around local X.
export function headphones() {
  const root = new T.Group()
  const mat = (color, metalness = 0.05, roughness = 0.45) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const orange = mat(0xff621c, 0.32, 0.32),
    trim = mat(0xff873d, 0.53, 0.27),
    panel = mat(0xf85712, 0.49, 0.36),
    dark = mat(0x17181c, 0.22, 0.38),
    foam = mat(0x19191c, 0.01, 0.59),
    black = mat(0x08090b),
    steel = mat(0xb4ada7, 0.85, 0.24)
  const fabric = mat(0x222225, 0.01, 0.85)
  let seed = 184
  const noise = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < noise.length; i += 4) {
    let x = (i / 4) % 256,
      y = Math.floor(i / 1024),
      c = ((seed = (seed * 16807) % 2147483647) % 170) + ((x + y) % 2) * 80
    noise.set([c, c, c, 255], i)
  }
  let texture = new T.DataTexture(noise, 256, 256)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(5, 2)
  texture.needsUpdate = true
  foam.bumpMap = texture
  foam.bumpScale = 0.13
  fabric.bumpMap = texture
  fabric.bumpScale = 0.32
  function group(name, p = root) {
    let g = new T.Group()
    g.name = name
    p.add(g)
    return g
  }
  function add(p, name, g, m, x = 0, y = 0, z = 0) {
    let o = new T.Mesh(g, m)
    o.position.set(x, y, z)
    o.name = name
    p.add(o)
    return o
  }
  function surface(n, k, fn) {
    let positions = [],
      uv = [],
      indices = []
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= k; j++) {
        positions.push(...fn(i / n, j / k))
        uv.push(i / n, j / k)
        if (i < n && j < k) {
          let a = i * (k + 1) + j,
            b = a + k + 1
          indices.push(a, b, a + 1, b, b + 1, a + 1)
        }
      }
    let g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  }
  const arch = group('Arco superior')
  function band(name, m, start, end, r, thick, width, power = 0.43) {
    let curve = (v) => Math.sign(v) * Math.pow(Math.abs(v), power)
    let geo = surface(96, 48, (u, v) => {
      let a = start + (end - start) * u,
        t = v * Math.PI * 2,
        d = r + curve(Math.cos(t)) * thick
      return [
        d * Math.sin(a),
        23 + (d + 5) * Math.cos(a),
        -width * curve(Math.sin(t)) * (1 - 0.23 * Math.abs(Math.sin(a)) ** 4),
      ]
    })
    // close the ends
    let index = Array.from(geo.index.array)
    for (let i = 1; i < 47; i++) {
      let e = 96 * 49
      index.push(0, i, i + 1, e, e + i + 1, e + i)
    }
    geo.setIndex(index)
    geo.computeVertexNormals()
    add(arch, name, geo, m)
  }
  band('Revestimento', orange, -1.23, 1.23, 88, 3.8, 17)
  band('Aro interno', dark, -1.225, 1.225, 83.9, 1.7, 16.4)
  band('Apoio acolchoado', foam, -1.14, 1.14, 79, 5.5, 16, 0.69)
  for (const s of [-1, 1]) {
    let name = s === 1 ? 'direito' : 'esquerdo'
    let slider = group('Haste ' + (s === 1 ? 'direita' : 'esquerda'))
    let bar = (nm, m, w, h, d, x, y, r) =>
      (add(
        slider,
        nm,
        new RoundedBoxGeometry(w, h, d, 3, r),
        m,
        s * x,
        y,
      ).rotation.z = s * 0.2)
    bar('Extensor', steel, 5, 34, 19, 87, 47, 2)
    bar('Guia', dark, 4, 33, 15, 88.2, 47, 1)
    bar('Encaixe', orange, 12, 19, 27, 83.3, 59, 3)
    bar('Junta', dark, 11, 2, 26, 85.1, 49.8, 0.7)
    let cup = group('Fone ' + name)
    cup.position.set(67 * s, -13, 0)
    if (s < 0) cup.rotation.y = Math.PI
    cup.rotation.order = 'YXZ'
    cup.rotation.z = -0.237
    function shell(nm, m, profile, ratio = 0.875) {
      const g = new T.LatheGeometry(
        profile.map(([x, r]) => new T.Vector2(r, x)),
        96,
      )
      g.rotateZ(-Math.PI / 2)
      g.scale(1, 1, ratio)
      let valid = []
      const size = profile.length
      for (let k = 0; k < g.index.count; k += 3) {
        let triangle = g.index.array.slice(k, k + 3)
        if (triangle.filter((i) => profile[i % size][1] === 0).length < 2)
          valid.push(...triangle)
      }
      g.setIndex(valid)
      g.computeVertexNormals()
      const normal = g.attributes.normal
      for (let i = 0; i < normal.count; i++) {
        if (profile[i % size][1] === 0)
          normal.setXYZ(i, i % size === 0 ? -1 : 1, 0, 0)
      }
      return add(cup, nm, g, m)
    }
    shell('Carcaça', orange, [
      [-9, 0],
      [-9, 48],
      [-8, 50],
      [-6, 51],
      [1, 51],
      [6, 50.4],
      [11, 49],
      [16, 46.4],
      [20, 43],
      [22, 39],
      [23, 35],
      [23, 0],
    ])
    shell('Vedação', black, [
      [-12, 0],
      [-12, 49],
      [-11, 50],
      [-9, 50],
      [-8, 49],
      [-8, 0],
    ])
    shell('Suporte', dark, [
      [-16, 0],
      [-16, 48],
      [-14, 50],
      [-12, 50],
      [-11, 48],
      [-11, 0],
    ])
    shell('Friso', trim, [
      [20, 0],
      [20, 40],
      [21.5, 40.5],
      [23, 40],
      [24, 39],
      [24, 0],
    ])
    let groove = new T.CylinderGeometry(38.4, 38.6, 0.4, 96)
    groove.rotateZ(-Math.PI / 2)
    groove.scale(1, 1, 0.875)
    add(cup, 'Canal', groove, black, 24)
    shell('Painel', panel, [
      [24, 0],
      [24, 37.8],
      [24.7, 37.5],
      [25.3, 36],
      [26, 30],
      [26.5, 20],
      [26.8, 0],
    ])
    shell('Tela acústica', fabric, [
      [-18, 0],
      [-18, 33],
      [-15, 33],
      [-15, 0],
    ])
    const cushion = surface(240, 48, (u, v) => {
      let a = (u % 1) * Math.PI * 2,
        t = (v % 1) * Math.PI * 2
      let wrinkle =
        (Math.sin(73 * a + Math.cos(a * 21) + t * 0.6) * 0.34 +
          0.19 * Math.sin(134 * a + Math.sin(t))) *
        (0.6 + 0.4 * Math.cos(17 * a)) *
        (1 - 0.8 * Math.sin(t) ** 2)
      let c = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.77
      let r = 39 + (13 + wrinkle) * c
      return [
        -27 +
          (14 + wrinkle) *
            Math.sign(Math.sin(t)) *
            Math.abs(Math.sin(t)) ** 0.79,
        r * Math.cos(a),
        (r - 6) * Math.sin(a),
      ]
    })
    add(cup, 'Almofada', cushion, foam)
    shell(
      'Costura',
      dark,
      [
        [-27.5, 51.6],
        [-27.4, 52.25],
        [-27, 52.4],
        [-26.5, 52.25],
        [-26.4, 51.6],
        [-27.5, 51.6],
      ],
      0.886,
    )
    add(
      cup,
      'Dobradiça',
      new RoundedBoxGeometry(13, 25, 24, 3, 5),
      orange,
      11,
      46,
    )
    function disc(nm, m, x, y, z, r, h) {
      add(cup, nm, new T.CylinderGeometry(r, r, h, 48), m, x, y, z).rotation.z =
        Math.PI / 2
    }
    disc('Anel', panel, 17, 49, 0, 7.3, 2)
    disc('Pivô', trim, 18.1, 49, 0, 6.4, 1)
    for (let i = -2; i <= 2; i++) {
      let h = [8, 16, 23, 14, 7][i + 2]
      add(
        cup,
        'Marca',
        new RoundedBoxGeometry(1.1, h, 2.9, 2, 0.47),
        dark,
        26.8,
        0,
        i * 4.6,
      ).rotation.x = -0.24
    }
    for (let i = -3; i <= 3; i++)
      disc('Respiro', black, 23.4, -33 + i * i * 0.15, i * 2.6, 0.68, 4.5)
    if (s === 1) {
      for (let i = -1; i <= 1; i++)
        add(
          cup,
          'Botão',
          new RoundedBoxGeometry(6, 11, 4.2, 4, 1.8),
          dark,
          -1,
          i * 14,
          44.5 - i * i * 1.7,
        ).rotation.x = -i * 0.25
      add(
        cup,
        'Entrada',
        new RoundedBoxGeometry(5, 2.8, 12, 4, 1.3),
        black,
        0,
        -50.3,
      )
    }
  }
  return root
}
