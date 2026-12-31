import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
export const names = [
  'Frente',
  'Trás',
  'Esquerda',
  'Direita',
  'Topo',
  'Base',
  '3/4',
  'Livre',
]
export const v = (...a) => new T.Vector3(...a)
const dirs = [
  [0, 0, 1],
  [0, 0, -1],
  [-1, 0, 0],
  [1, 0, 0],
  [0, 1, 0.00001],
  [0, -1, 0.00001],
  [0.86, 0.315, 1],
]
export function canvas(w, h) {
  let c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
export const bounds = (o) => new T.Box3().setFromObject(o, true)
export function studio(view, invalidate) {
  const gl = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  })
  const scene = new T.Scene(),
    helpers = new T.Group(),
    base = new T.Group(),
    wire = new T.Group()
  const env = new RoomEnvironment(),
    gen = new T.PMREMGenerator(gl)
  scene.environment = gen.fromScene(env, 0.04).texture
  scene.environmentIntensity = 0.78
  env.dispose()
  gen.dispose()
  const light = new T.DirectionalLight(0xfff6ed, 1.65)
  light.position.set(6, 10, 4)
  const rim = new T.DirectionalLight(0xe6edff, 2.2)
  rim.position.set(-5, 6, -5)
  scene.add(base, wire, light, rim, helpers)
  const line = new T.MeshBasicMaterial({
    color: 0x8be4d4,
    wireframe: true,
    transparent: true,
    opacity: 0.48,
  })
  const solid = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide })
  const shadowMap = canvas(256, 256),
    ctx = shadowMap.getContext('2d'),
    grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  grad.addColorStop(0, 'rgba(0,0,0,.64)')
  grad.addColorStop(0.58, 'rgba(0,0,0,.22)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shadowMap),
      transparent: true,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  scene.add(shadow)
  const state = {
    scene,
    base,
    helpers,
    shade: 0,
    ortho: false,
    angle: 6,
    grid: true,
    view,
    unit: 'mm',
    up: 'Y',
    mode: 0,
    alpha: 0.5,
  }
  function reset(model, up = 'Y', keep = false) {
    base.clear()
    wire.clear()
    const previous = base.position.clone(),
      rotation = base.quaternion.clone()
    base.position.set(0, 0, 0)
    base.rotation.set(
      up === 'Z' ? -Math.PI / 2 : 0,
      0,
      up === 'X' ? Math.PI / 2 : 0,
    )
    base.add(model)
    state.model = model
    state.up = up
    let box = bounds(base),
      sz = box.getSize(v()),
      center = box.getCenter(v())
    if (keep) {
      base.position.copy(previous)
      base.quaternion.copy(rotation)
    } else base.position.copy(center).negate()
    base.updateMatrixWorld(true)
    let span = Math.max(...sz.toArray()) || 1
    state.span = span
    if (!keep) state.frame = span * 1.42
    let step = 10 ** Math.floor(Math.log10(span / 6))
    if (span / step > 25) step *= 5
    else if (span / step > 13) step *= 2
    state.step = step
    state.gridObj?.removeFromParent()
    state.gridObj?.dispose()
    let grid = (state.gridObj = new T.GridHelper(
      step * 160,
      160,
      0x858b94,
      0x747a84,
    ))
    const points = [],
      colors = []
    function point(x, z) {
      points.push(x * step, 0, z * step)
      colors.push(
        0.21,
        0.24,
        0.28,
        0.32 * Math.max(0, 1 - Math.hypot(x, z) / 32),
      )
    }
    for (let i = -32; i <= 32; i++)
      for (let j = -32; j < 32; j++) {
        point(i, j)
        point(i, j + 1)
        point(j, i)
        point(j + 1, i)
      }
    grid.geometry.dispose()
    grid.geometry = new T.BufferGeometry()
    grid.geometry.setAttribute(
      'position',
      new T.Float32BufferAttribute(points, 3),
    )
    grid.geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
    grid.material.transparent = true
    grid.material.opacity = 0.9
    grid.material.depthWrite = false
    scene.add(grid)
    grid.position.y = -sz.y * 0.5
    shadow.position.y = grid.position.y + 0.0001 * span
    shadow.scale.set(
      Math.max(sz.x, span * 0.35) * 1.25,
      Math.max(sz.z, span * 0.25) * 1.35,
      1,
    )
    base.traverse((o) => {
      if (o.isMesh) {
        let copy = new T.Mesh(o.geometry, line)
        copy.matrixAutoUpdate = false
        copy.userData.source = o
        wire.add(copy)
      }
    })
    if (!keep) setAngle(6)
    else {
      state.camera.far = Math.max(span, state.frame) * 1000
      state.camera.updateProjectionMatrix()
    }
  }
  function camera(i) {
    let s = state.frame,
      cam = state.ortho
        ? new T.OrthographicCamera(
            -s / 2,
            s / 2,
            s / 2,
            -s / 2,
            s * 0.0001,
            s * 1000,
          )
        : new T.PerspectiveCamera(31, 1, s * 0.0001, s * 1000)
    cam.position
      .fromArray(dirs[i] || dirs[6])
      .setLength(s / (2 * Math.tan((31 * Math.PI) / 360)))
    cam.lookAt(0, 0, 0)
    return cam
  }
  function fromPose(pose) {
    const cam = pose.ortho
      ? new T.OrthographicCamera(-1, 1, 1, -1)
      : new T.PerspectiveCamera()
    cam.near = pose.frame * 0.0001
    cam.far = Math.max(pose.frame, state.span) * 1000
    cam.userData.frame = pose.frame
    cam.position.fromArray(pose.pos)
    cam.lookAt(...pose.target)
    cam.zoom = pose.zoom
    if (!pose.ortho) cam.setFocalLength(pose.focal)
    return cam
  }
  function setAngle(i, pose) {
    state.moving = false
    state.controls?.dispose()
    state.angle = i
    if (pose) {
      state.ortho = pose.ortho
      state.frame = pose.frame
    }
    let cam = (state.camera = camera(i))
    let controls = (state.controls = new OrbitControls(cam, view))
    controls.zoomToCursor = false
    controls.minZoom = 0.01
    controls.maxZoom = 1000
    if (pose) {
      cam.position.fromArray(pose.pos)
      controls.target.fromArray(pose.target)
      cam.zoom = pose.zoom
      if (!state.ortho) cam.setFocalLength(pose.focal)
      controls.update()
    }
    controls.addEventListener('start', () => {
      state.moving = true
    })
    controls.addEventListener('end', () => {
      state.moving = false
      invalidate()
    })
    controls.addEventListener('change', () => {
      state.angle = 7
      invalidate()
    })
    state.onCamera?.()
    invalidate()
  }
  function pose() {
    let c = state.camera
    return {
      pos: c.position.toArray(),
      target: state.controls.target.toArray(),
      zoom: c.zoom,
      ortho: state.ortho,
      focal: state.ortho
        ? state.focal || 63.1
        : 17.5 / Math.tan(((c.userData.fov || c.fov) * Math.PI) / 360),
      frame: state.frame,
    }
  }
  function size(cam, w, h) {
    let s = (cam.userData.frame ?? state.frame) * 0.5
    if (cam.isOrthographicCamera) {
      cam.right = s * Math.max(w / h, 1)
      cam.left = -cam.right
      cam.top = s * Math.max(h / w, 1)
      cam.bottom = -cam.top
    } else {
      if (!cam.userData.fov) cam.userData.fov = cam.fov
      cam.aspect = w / h
      cam.fov =
        (2 *
          Math.atan(
            Math.tan((cam.userData.fov * Math.PI) / 360) * Math.max(h / w, 1),
          ) *
          180) /
        Math.PI
    }
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }
  function render(cam, w, h, opts = {}) {
    let { grid = false, mask = false, edit = false, shade = 0 } = opts
    size(cam, w, h)
    if (
      !opts.atlas &&
      (gl.domElement.width !== w || gl.domElement.height !== h)
    )
      gl.setSize(w, h, false)
    let g = state.gridObj
    g.visible = grid && !mask
    const planar = Math.abs(cam.getWorldDirection(v()).y) < 0.001
    g.rotation.set(0, 0, 0)
    g.position.set(0, shadow.position.y - 0.0001 * state.span, 0)
    if (planar) {
      g.rotation.x = Math.PI / 2
      g.position
        .copy(cam.getWorldDirection(v()))
        .multiplyScalar(state.span * 0.8)
      if (Math.abs(cam.position.x) > Math.abs(cam.position.z))
        ((g.rotation.order = 'YXZ'), (g.rotation.y = Math.PI / 2))
    }
    helpers.visible = edit && !mask
    shadow.visible =
      !mask && shade !== 1 && cam.position.y > 0 && !planar && !opts.noShadow
    wire.visible = shade > 0 && !mask
    if (wire.visible) {
      base.updateMatrixWorld(true)
      for (let child of wire.children) {
        let o = child.userData.source
        child.matrix.copy(o.matrixWorld)
        child.matrixWorldNeedsUpdate = true
        child.visible = true
        while (o && o !== base) {
          if (!o.visible) child.visible = false
          o = o.parent
        }
      }
      line.opacity = shade === 1 ? 0.78 : 0.47
    }
    base.visible = !state.previewGroup && (mask || shade !== 1)
    if (mask) scene.overrideMaterial = solid
    gl.render(scene, cam)
    base.visible = true
    scene.overrideMaterial = null
    return gl.domElement
  }
  function thumbnailStrip(w, h) {
    const width = w * names.length
    const atlas = canvas(width, h)
    gl.setSize(width, h, false)
    gl.setScissorTest(true)
    try {
      names.forEach((_, i) => {
        const cam = i === 7 ? fromPose(pose()) : camera(i)
        if (i !== 7) cam.zoom = 1.18
        gl.setViewport(w * i, 0, w, h)
        gl.setScissor(w * i, 0, w, h)
        render(cam, w, h, { atlas: true, noShadow: true })
      })
      atlas.getContext('2d').drawImage(gl.domElement, 0, 0)
      return atlas
    } finally {
      gl.setScissorTest(false)
      gl.setViewport(0, 0, width, h)
    }
  }
  function backdrop(c, x, y, w, h) {
    let gr = c.createRadialGradient(
      x + w * 0.5,
      y + h * 0.42,
      0,
      x + w * 0.5,
      y + h * 0.42,
      Math.max(w, h) * 0.69,
    )
    gr.addColorStop(0, '#373b41')
    gr.addColorStop(1, '#1e2126')
    c.fillStyle = gr
    c.fillRect(x, y, w, h)
  }
  function drawRef(c, w, h, img = state.ref) {
    if (!img) return
    let scale = Math.min(w, h) / Math.max(img.width, img.height)
    let a = img.width * scale,
      b = img.height * scale
    c.drawImage(img, (w - a) / 2, (h - b) / 2, a, b)
  }
  function pane(
    c,
    x,
    y,
    w,
    h,
    cam,
    mode = 0,
    edit = false,
    grid = state.grid,
    shade = state.shade,
  ) {
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    backdrop(c, 0, 0, w, h)
    if (mode === 2) drawRef(c, w, h)
    else if (mode === 4 && state.diff)
      c.drawImage(
        state.diff,
        (w - Math.min(w, h)) / 2,
        (h - Math.min(w, h)) / 2,
        Math.min(w, h),
        Math.min(w, h),
      )
    else {
      let dpr = edit
        ? state.moving || state.busy
          ? 0.75
          : Math.min(devicePixelRatio, 2)
        : 1
      c.drawImage(
        render(cam, Math.round(w * dpr), Math.round(h * dpr), {
          grid,
          edit,
          shade,
        }),
        0,
        0,
        w,
        h,
      )
      if (mode === 1 || mode === 3) {
        if (mode === 1) c.globalAlpha = state.alpha
        if (mode === 3) {
          c.beginPath()
          c.rect(0, 0, w * state.split, h)
          c.clip()
          backdrop(c, 0, 0, w, h)
        }
        drawRef(c, w, h)
        if (mode === 3) {
          c.fillStyle = '#72f4ce'
          c.fillRect(w * state.split - 3, 0, 3, h)
          c.beginPath()
          c.arc(w * state.split, h / 2, 14, 0, 2 * Math.PI)
          c.fill()
        }
      }
    }
    c.restore()
  }
  function axes(c, cam, h) {
    let a = [
      ['X', '#ff696d', v(1, 0, 0)],
      ['Y', '#78dc93', v(0, 1, 0)],
      ['Z', '#65a7ff', v(0, 0, 1)],
    ]
    a.forEach((i) =>
      i[2]
        .applyQuaternion(base.quaternion)
        .applyQuaternion(cam.quaternion.clone().invert()),
    )
    c.save()
    c.translate(59, h - 58)
    c.font = 'bold 10px sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    a.sort((a, b) => a[2].z - b[2].z).forEach(([name, color, p]) => {
      let x = p.x * 34,
        y = -p.y * 34
      c.strokeStyle = c.fillStyle = color
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(x, y)
      c.stroke()
      c.beginPath()
      c.arc(x, y, 9, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#101418'
      c.fillText(name, x, y + 1)
    })
    c.restore()
  }
  function label(c, name, x, y) {
    c.fillStyle = '#dce1ea'
    c.font = '12px Inter Variable'
    c.fillText(name, x + 14, y + 23)
  }
  function draw() {
    let w = view.clientWidth,
      h = view.clientHeight,
      d = Math.min(devicePixelRatio, 2)
    if (!w || !h) return
    if (view.width !== Math.round(w * d) || view.height !== Math.round(h * d)) {
      view.width = Math.round(w * d)
      view.height = Math.round(h * d)
    }
    const c = view.getContext('2d')
    c.setTransform(d, 0, 0, d, 0, 0)
    c.clearRect(0, 0, w, h)
    let cam = state.camera
    if (state.multi) {
      ;[0, 3, 4, state.angle].forEach((i, n) => {
        let x = ((n % 2) * w) / 2,
          y = n > 1 ? h / 2 : 0
        pane(
          c,
          x,
          y,
          w / 2 - 1,
          h / 2 - 1,
          n === 3 ? cam : camera(i),
          0,
          n === 3,
        )
        label(c, names[i], x, y + (n < 2 ? 54 : 0))
      })
    } else if (state.mode === 2) {
      pane(c, 0, 0, w / 2 - 1, h, cam, 2)
      pane(c, w / 2, 0, w / 2, h, cam, 0, true)
      label(c, 'Referência', 0, 55)
      label(c, 'Modelo', w / 2, 55)
    } else {
      pane(c, 0, 0, w, h, cam, state.mode, true)
      axes(c, cam, h)
    }
    state.afterDraw?.(c, w, h)
  }
  function board(filename) {
    let a = canvas(2400, 1950),
      c = a.getContext('2d')
    c.fillStyle = '#15171a'
    c.fillRect(0, 0, a.width, a.height)
    c.fillStyle = '#70e8c4'
    c.font = 'bold 30px sans-serif'
    c.fillText('Forma   /   ' + filename, 32, 50, 910)
    c.font = '22px sans-serif'
    c.fillStyle = '#cad1da'
    c.fillText(
      'Grade ' +
        state.step +
        ' ' +
        state.unit +
        '   ·   ' +
        state.up +
        ' vertical   ·   IoU ' +
        state.score,
      1000,
      50,
    )
    ;[
      ['#60d4b1', 'Interseção'],
      ['#ff6a51', 'Sobra'],
      ['#65a2ff', 'Falta'],
    ].forEach(([color, name], i) => {
      c.fillStyle = color
      c.fillText('● ' + name, 1780 + i * 198, 50)
    })
    let titles = [
      'Referência',
      ...names,
      'Sobreposição',
      'Vista alinhada',
      state.diff ? 'Silhuetas' : 'Malha',
    ]
    titles.forEach((name, i) => {
      let x = 16 + (i % 4) * 596,
        y = 82 + Math.floor(i / 4) * 620
      let cam = i >= 1 && i <= 7 ? camera(i - 1) : state.camera
      pane(
        c,
        x,
        y,
        580,
        565,
        cam,
        i === 0 ? 2 : i === 9 ? 1 : i === 11 && state.diff ? 4 : 0,
        false,
        true,
        i === 11 ? 2 : 0,
      )
      c.fillStyle = '#e4e7ec'
      c.font = '23px sans-serif'
      c.fillText(name, x + 8, y + 599)
    })
    invalidate()
    return a
  }
  return Object.assign(state, {
    reset,
    setAngle,
    preset: camera,
    fromPose,
    pose,
    render,
    draw,
    board,
    drawRef,
    thumbnailStrip,
    split: 0.5,
  })
}
