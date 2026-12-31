import '@fontsource-variable/inter/index.css'
import {
  createIcons,
  BetweenHorizontalStart,
  Box,
  Boxes,
  Braces,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleHelp,
  Component,
  Download,
  Expand,
  Eye,
  EyeOff,
  FileJson,
  Grid3x3,
  History,
  Image as ImageIcon,
  ImagePlus,
  Import,
  LayoutGrid,
  Maximize,
  MousePointer2,
  Move,
  PanelRight,
  Redo2,
  Rotate3d,
  Ruler,
  Scaling,
  Scan,
  ScanEye,
  Search,
  Sparkles,
  Undo2,
  Waypoints,
  X,
} from 'lucide'
const icons = {
  BetweenHorizontalStart,
  Box,
  Boxes,
  Braces,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleHelp,
  Component,
  Download,
  Expand,
  Eye,
  EyeOff,
  FileJson,
  Grid3x3,
  History,
  Image: ImageIcon,
  ImagePlus,
  Import,
  LayoutGrid,
  Maximize,
  MousePointer2,
  Move,
  PanelRight,
  Redo2,
  Rotate3d,
  Ruler,
  Scaling,
  Scan,
  ScanEye,
  Search,
  Sparkles,
  Undo2,
  Waypoints,
  X,
}
import * as T from 'three'
import { studio, canvas, names, bounds, v } from './render'
import { readModel } from './loaders'
import { headphones } from './demo'

const $ = (id) => document.getElementById(id),
  all = (q) => [...document.querySelectorAll(q)]
const icon = (name) => '<i data-lucide="' + name + '"></i>',
  refresh = () => createIcons({ icons })
function btn(id, title, symbol) {
  return (
    '<button id="' +
    id +
    '" title="' +
    title +
    '" aria-label="' +
    title +
    '">' +
    icon(symbol) +
    '</button>'
  )
}
function on(id, fn) {
  $(id).onclick = fn
}
function active(id, a) {
  $(id).classList.toggle('active', !!a)
}
const fmt = (x) =>
  Number(x.toPrecision(6)).toLocaleString('pt-BR', { maximumFractionDigits: 8 })
let timer
function toast(msg) {
  clearTimeout(timer)
  $('toast').textContent = msg
  $('toast').hidden = false
  timer = setTimeout(() => ($('toast').hidden = true), 4200)
}
function modal(title, body) {
  $('modal').querySelector('h2').textContent = title
  $('body').innerHTML = body
  refresh()
  $('modal').showModal()
}
$('modal').oncancel = (e) => {
  if ($('close').disabled) e.preventDefault()
}
function close() {
  $('modal').close()
}
on('close', close)
function save(blob, name) {
  let link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
const png = (c) => new Promise((resolve) => c.toBlob(resolve))
const view = $('viewport')
let dirty = false,
  s,
  selected,
  parts = [],
  open = new Set(),
  solo,
  hidden = new Set(),
  filename,
  stored,
  lastMode = 1
function invalidate() {
  if (dirty) return
  dirty = true
  requestAnimationFrame(() => {
    dirty = false
    $('angle').selectedIndex = s.angle
    s.draw()
  })
}
try {
  s = studio(view, invalidate)
} catch (e) {
  modal(
    'WebGL 2 indisponível',
    'Ative a aceleração gráfica do navegador e recarregue a página.',
  )
  throw e
}
new ResizeObserver(invalidate).observe(view)
function tab(id) {
  invalidate()
  all('.tab').forEach((e) => (e.hidden = e.id !== id))
  all('[data-tab]').forEach((e) =>
    e.classList.toggle('active', e.dataset.tab === id),
  )
}
all('[data-tab]').forEach((e) => (e.onclick = () => tab(e.dataset.tab)))
tab('scene')
on('panel', () => $('side').classList.toggle('open'))
on('expand', () => document.body.classList.toggle('full'))
on('help', () =>
  modal(
    'Como usar o Forma',
    '<p>Arraste para orbitar, use o botão direito para deslocar e a roda para aproximar. F enquadra a vista. Clique numa peça para selecionar e use o ícone de isolamento para vê-la sozinha.</p><p>Em quatro vistas, o quadro inferior direito é interativo. Em Lado a lado, ajuste o modelo à direita. O exemplo Aero usa uma referência sintética gerada pelo próprio estúdio.</p><p>Unidade identifica cada unidade numérica do arquivo sem redimensionar. O eixo vertical muda apenas a apresentação. Os arquivos ficam no navegador durante esta sessão.</p>',
  ),
)
function updateMode(i) {
  s.mode = i
  $('mode').selectedIndex = i
  if (i >= 2 && $('select')) $('select').click()
  if (i) {
    lastMode = i
    s.multi = false
    active('multi', false)
  }
  $('eye').innerHTML = icon(i ? 'eye' : 'eye-off')
  active('eye', i)
  let range = $('opacity')
  range.value = Math.round((i === 3 ? s.split : s.alpha) * 100)
  $('opacityRow').firstElementChild.textContent =
    i === 3 ? 'Divisor' : 'Opacidade'
  $('opacityRow').lastElementChild.textContent = range.value + '%'
  $('opacityRow').hidden = i > 1 && i !== 3
  refresh()
  invalidate()
}
on('eye', () => updateMode(s.mode ? 0 : lastMode))
$('mode').onchange = (e) => updateMode(e.target.selectedIndex)
$('opacity').oninput = (e) => {
  let x = e.target.value / 100
  if (s.mode === 3) s.split = x
  else s.alpha = x
  if (!s.mode) updateMode(1)
  $('opacityRow').lastElementChild.textContent = e.target.value + '%'
  invalidate()
}
let splitting = false
view.addEventListener(
  'pointerdown',
  (e) => {
    if (s.mode === 3 && Math.abs(e.offsetX - view.clientWidth * s.split) < 20) {
      e.stopImmediatePropagation()
      view.setPointerCapture(e.pointerId)
      splitting = true
    }
  },
  true,
)
view.addEventListener('pointermove', (e) => {
  if (splitting) {
    $('opacity').value = (e.offsetX / view.clientWidth) * 100
    $('opacity').dispatchEvent(new Event('input'))
  }
})
view.addEventListener('lostpointercapture', () => (splitting = false))
$('angle').innerHTML = names.map((t) => '<option>' + t + '</option>').join('')
function angle(i) {
  if (i === 7) {
    if (stored) s.setAngle(7, stored)
    else {
      s.angle = 7
      invalidate()
    }
  } else s.setAngle(i)
  syncCamera()
}
$('angle').onchange = (e) => angle(e.target.selectedIndex)
$('projection').onchange = (e) => {
  let p = s.pose()
  p.ortho = !!e.target.selectedIndex
  let d = s.camera.position.distanceTo(s.controls.target)
  if (p.ortho) {
    p.focal = 17.5 / Math.tan(((s.camera.userData.fov || 31) * Math.PI) / 360)
    p.zoom *= (p.frame * p.focal) / (35 * d)
  } else p.zoom *= (35 * d) / (p.frame * p.focal)
  s.focal = p.focal
  s.setAngle(s.angle, p)
  syncCamera()
}
on('fit', () => {
  let box = bounds(s.base),
    size = box.getSize(v())
  let target = box.getCenter(v()),
    dir = s.camera.position.clone().sub(s.controls.target).normalize()
  s.frame = (Math.max(...size.toArray()) || s.span) * 1.42
  const pose = {
    ...s.pose(),
    frame: s.frame,
    zoom: 1,
    target: target.toArray(),
    pos: target
      .clone()
      .addScaledVector(dir, (s.frame * s.pose().focal) / 35)
      .toArray(),
  }
  s.setAngle(s.angle, pose)
  syncCamera()
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') document.body.classList.remove('full')
  if (e.target === document.body && e.key === 'f') $('fit').click()
})
on('grid', () => {
  s.grid = !s.grid
  active('grid', s.grid)
  invalidate()
})
active('grid', true)
on('multi', () => {
  $('select').click()
  if (s.mode) updateMode(0)
  s.multi = !s.multi
  active('multi', s.multi)
  invalidate()
})
$('shading').innerHTML = [
  ['Sombreado', 'circle'],
  ['Wireframe', 'waypoints'],
  ['Sombreado com wireframe', 'boxes'],
]
  .map(([t, ic], i) => btn('sh' + i, t, ic))
  .join('')
for (let i = 0; i < 3; i++)
  on('sh' + i, () => {
    s.shade = i
    for (let j = 0; j < 3; j++) active('sh' + j, j === i)
    invalidate()
  })
$('sh0').click()
$('views').innerHTML = names
  .map((n, i) => '<button id="v' + i + '"><canvas></canvas>' + n + '</button>')
  .join('')
names.forEach((_, i) => on('v' + i, () => angle(i)))
s.afterDraw = () => names.forEach((_, i) => active('v' + i, i === s.angle))
function thumbnails() {
  const w = 158,
    h = 142,
    strip = s.thumbnailStrip(w, h)
  names.forEach((_, i) => {
    const target = $('v' + i).firstChild
    target.width = w
    target.height = h
    target.getContext('2d').drawImage(strip, w * i, 0, w, h, 0, 0, w, h)
  })
  invalidate()
}
function syncCamera() {
  $('projection').selectedIndex = +s.ortho
  let p = s.pose()
  $('camfields').innerHTML =
    ['Posição XYZ', 'Alvo XYZ', 'Distância focal (mm)', 'Zoom']
      .map((n, i) => {
        let a = [p.pos, p.target, [p.focal], [p.zoom]][i]
        return (
          '<p>' +
          n +
          '</p><div class="row">' +
          a
            .map(
              (x) =>
                '<input step="any" type="number" value="' +
                Number(x.toPrecision(7)) +
                '" ' +
                (i === 2 && s.ortho ? 'disabled' : '') +
                '>',
            )
            .join('') +
          '</div>'
        )
      })
      .join('') + '<br>'
  all('#camfields input').forEach(
    (e) =>
      (e.onchange = () => {
        let a = all('#camfields input')
          .slice(0, 8)
          .map((x) => x.valueAsNumber)
        if (
          a.every(Number.isFinite) &&
          a[6] > 0 &&
          a[7] > 0 &&
          Math.hypot(a[0] - a[3], a[1] - a[4], a[2] - a[5]) > 0
        ) {
          s.focal = a[6]
          s.setAngle(7, {
            ...p,
            pos: a.slice(0, 3),
            target: a.slice(3, 6),
            focal: a[6],
            zoom: a[7],
          })
        } else toast('Confira os valores da câmera.')
        syncCamera()
      }),
  )
  const orbit = new T.Spherical().setFromVector3(
    s.camera.position.clone().sub(s.controls.target),
  )
  $('camfields').insertAdjacentHTML(
    'beforeend',
    '<p>Azimute e elevação (°)</p><div class="row"><input type="number" id="yaw" step="any" value="' +
      ((orbit.theta * 180) / Math.PI).toFixed(4) +
      '"><input type="number" id="pitch" step="any" value="' +
      (90 - (orbit.phi * 180) / Math.PI).toFixed(4) +
      '"></div><br>',
  )
  $('yaw').onchange = $('pitch').onchange = () => {
    let a = $('yaw').valueAsNumber,
      b = $('pitch').valueAsNumber
    if (!Number.isFinite(a + b) || Math.abs(b) > 90) {
      toast('Use elevação entre −90 e 90 graus.')
      syncCamera()
      return
    }
    orbit.theta = (a * Math.PI) / 180
    orbit.phi = ((90 - b) * Math.PI) / 180
    orbit.makeSafe()
    s.setAngle(7, {
      ...p,
      pos: v().setFromSpherical(orbit).add(s.controls.target).toArray(),
    })
    syncCamera()
  }
  $('recall').disabled = !stored
}
on('savecam', () => {
  stored = s.pose()
  api.refs.save(stored)
  syncCamera()
  thumbnails()
  toast('Vista salva nesta sessão. Use Livre para recuperá-la.')
})
on('recall', () => angle(7))
view.addEventListener('pointerup', () => setTimeout(syncCamera))
view.addEventListener('wheel', () => setTimeout(syncCamera))
function showReference(img, name) {
  s.ref = img
  $('ref').src = img instanceof HTMLCanvasElement ? img.toDataURL() : img.src
  $('refname').textContent = name
  $('res').textContent = img.width + ' × ' + img.height
  s.diff = null
  invalidate()
}
function demoRef() {
  let a = canvas(1000, 1000),
    c = a.getContext('2d'),
    cam = s.preset(6)
  cam.zoom = 1.19
  c.drawImage(s.render(cam, 1000, 1000, { noShadow: true }), 0, 0)
  api.refs.set(a, 'Aero_ref.png')
  $('refname').title = 'Referência sintética de demonstração'
}
on('picture', () => {
  modal(
    'Referência',
    '<img style="width:100%;background:#d3d4d6;border-radius:8px"><button class="outline" id="change">Substituir imagem</button>',
  )
  $('body').firstChild.src = $('ref').src
  on('change', () => $('images').click())
})
on('loadRef', () => $('images').click())
$('images').onchange = async (e) => {
  let f = e.target.files[0]
  if (!f) return
  try {
    let img = new Image()
    img.src = URL.createObjectURL(f)
    await img.decode()
    api.refs.set(img, f.name)
    $('refname').title = f.name
    close()
    updateMode(1)
  } catch {
    close()
    toast('Não foi possível ler a imagem.')
  }
  e.target.value = ''
}
function visibility() {
  for (let o of parts) {
    let ok = !solo || o === solo
    for (let p = o.parent; !ok && p; p = p.parent) ok = p === solo
    for (let p = solo?.parent; !ok && p; p = p.parent) ok = p === o
    o.visible = ok && !hidden.has(o)
  }
  active('isolate', solo)
  s.diff = null
  tree()
  invalidate()
}
function select(o) {
  selected = o
  for (let p = o?.parent; p && p !== s.base; p = p.parent) open.add(p)
  tree()
  s.selection?.(o)
  invalidate()
}
function tree() {
  const partSet = new Set(parts)
  $('tree').replaceChildren()
  $('isolate').disabled = !selected && !solo
  const q = $('query').value.toLowerCase()
  function row(o, depth) {
    let children = o.children.filter((x) => partSet.has(x)),
      expanded = open.has(o)
    if (o.name.toLowerCase().includes(q)) {
      let el = document.createElement('div')
      el.className =
        'item' + (selected === o ? ' active' : '') + (!o.visible ? ' dim' : '')
      el.style.paddingLeft = 4 + (q ? 0 : depth * 14) + 'px'
      el.innerHTML =
        '<button class="toggle">' +
        (children.length
          ? icon(expanded ? 'chevron-down' : 'chevron-right')
          : '') +
        '</button>' +
        icon(children.length ? 'box' : 'component') +
        '<span class="truncate"></span><button class="show" title="Visibilidade">' +
        icon(hidden.has(o) ? 'eye-off' : 'eye') +
        '</button>'
      el.querySelector('span').textContent = el.title = o.name
      el.onclick = () => select(o)
      el.firstChild.onclick = (e) => {
        e.stopPropagation()
        if (expanded) open.delete(o)
        else open.add(o)
        tree()
      }
      el.lastChild.onclick = (e) => {
        e.stopPropagation()
        if (hidden.has(o)) hidden.delete(o)
        else hidden.add(o)
        visibility()
      }
      $('tree').append(el)
    }
    if (expanded || q) children.forEach((o) => row(o, depth + 1))
  }
  row(s.model, 0)
  refresh()
}
on('search', () => {
  $('query').hidden = !$('query').hidden
  $('query').value = ''
  tree()
  $('query').focus()
})
$('query').oninput = tree
on('isolate', () => {
  solo = solo ? null : selected
  visibility()
})
let start
view.addEventListener('pointerdown', (e) => (start = [e.offsetX, e.offsetY]))
view.addEventListener('pointerup', (e) => {
  if (
    splitting ||
    !start ||
    Math.hypot(start[0] - e.offsetX, start[1] - e.offsetY) > 4 ||
    s.mode === 4 ||
    s.busy
  )
    return
  let w = view.clientWidth,
    h = view.clientHeight,
    x = e.offsetX,
    y = e.offsetY
  if (s.multi || s.mode === 2) {
    w /= 2
    x -= w
    if (s.multi) ((h /= 2), (y -= h))
  }
  if (x < 0 || y < 0) return
  let ray = new T.Raycaster()
  ray.setFromCamera(new T.Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), s.camera)
  let hit = ray.intersectObject(s.model).find((i) => {
    for (let p = i.object; p; p = p.parent) if (!p.visible) return false
    return true
  })
  if (s.pickAnchor?.(hit)) return
  if (s.click?.(hit)) return
  select(hit?.object)
})
function load(model, name, keep = false) {
  if (!keep && s.model && s.model !== model) api.release?.()
  filename = name
  $('filename').textContent = name
  s.reset(model, $('up').value, keep)
  if (!keep) stored = null
  selected = solo = null
  hidden.clear()
  open = new Set([model])
  parts = []
  $('query').value = ''
  let used = new Set(),
    verts = 0,
    tris = 0
  if (!model.name) model.name = name.replace(/\.[^.]+$/, '')
  model.traverse((o) => {
    if (!o.isMesh && !o.children.length && o !== model) return
    let n = o.name || 'Parte ' + (parts.length + 1),
      i = 2
    while (used.has(o.name) || !o.name)
      o.name = n + (i === 2 && !used.has(n) ? '' : ' ' + i++)
    used.add(o.name)
    parts.push(o)
    if (o.isMesh) {
      verts += o.geometry.attributes.position.count
      tris += (o.geometry.index || o.geometry.attributes.position).count / 3
    }
  })
  $('partsCount').textContent = parts.length - 1 || 1
  $('stats').innerHTML =
    '<span>' +
    fmt(verts) +
    ' vértices</span><span>' +
    fmt(tris) +
    ' triângulos</span>'
  $('meter').textContent = 'Grade  ' + fmt(s.step) + ' ' + $('unit').value
  s.diff = null
  visibility()
  syncCamera()
  api.refs.reset(keep)
  api.assembly.reset(keep)
  s.loaded?.(keep)
  thumbnails()
}
$('up').onchange = () => load(s.model, filename)
$('unit').onchange = () => {
  $('meter').textContent = 'Grade  ' + fmt(s.step) + ' ' + $('unit').value
  s.selection?.(selected)
  invalidate()
}
on('import', () => {
  modal(
    'Importar',
    '<button class="outline" id="impModel">' +
      icon('box') +
      'Modelo 3D</button><p>GLB, GLTF, OBJ, STL ou FBX. Selecione junto os arquivos BIN, MTL e texturas vinculadas.</p><label><input type="checkbox" id="keep">Reimportar versão com a mesma câmera</label><hr><button class="outline" id="impRef">' +
      icon('image') +
      'Imagem de referência</button><p>PNG, JPG ou WEBP. Prefira fundo transparente para comparar silhuetas.</p>',
  )
  on('impModel', () => $('models').click())
  on('impRef', () => $('images').click())
})
$('models').onchange = async (e) => {
  let files = [...e.target.files]
  e.target.value = ''
  if (!files.length) return
  $('status').textContent = 'Importando…'
  try {
    let { model, name, missing } = await readModel(files)
    load(model, name, $('keep').checked)
    close()
    if (missing) toast('Verifique os arquivos de textura.')
    else if (s.ref instanceof HTMLCanvasElement)
      toast('Referência de exemplo ativa. Importe a imagem do seu modelo.')
  } catch (err) {
    close()
    toast('Falha ao importar. ' + err.message)
  } finally {
    $('status').textContent = 'Pronto'
  }
}
async function board() {
  return png(s.board(filename + '  ·  v' + s.version().numero))
}
import { analysis } from './analysis'
import { editor } from './edit'
const api = {
  s,
  $,
  all,
  icon,
  btn,
  fmt,
  on,
  toast,
  modal,
  close,
  active,
  tab,
  refresh,
  invalidate,
  select,
  load,
  thumbnails,
  updateMode,
  syncCamera,
  showReference,
  get stored() {
    return stored
  },
  set stored(value) {
    stored = value
  },
  reveal(part) {
    solo = null
    for (let p = part; p; p = p.parent) hidden.delete(p)
    visibility()
  },
  get selected() {
    return selected
  },
  get filename() {
    return filename
  },
  get parts() {
    return parts
  },
}
editor(api)
$('select').classList.add('active')
analysis(Object.assign(api, { board, save }))
import { alignment } from './alignment'
import { assembly } from './assembly'
api.assembly = assembly(api)
api.refs = alignment(api)
for (const id of ['loadRef', 'import', 'picture'])
  $(id).addEventListener('click', api.refs.replace)
load(headphones(), 'Aero_01.glb')
demoRef()
refresh()
