import { Matrix4, Vector3 } from 'three'

// Build a right-handed frame from three ordered, non-collinear surface points.
function frame([origin, second, third]) {
  const x = second.clone().sub(origin)
  const y = third.clone().sub(origin)
  const z = new Vector3().crossVectors(x, y)
  if (
    !x.length() ||
    !y.length() ||
    z.length() <= 1e-5 * x.length() * y.length()
  )
    throw Error('Escolha três pontos distintos fora da mesma reta.')
  z.normalize()
  x.normalize()
  y.crossVectors(z, x)
  return new Matrix4().makeBasis(x, y, z).setPosition(origin)
}
export function registration(source, target) {
  const matrix = frame(target).multiply(frame(source).invert())
  const residual = Math.max(
    ...source.map((p, i) =>
      p.clone().applyMatrix4(matrix).distanceTo(target[i]),
    ),
  )
  return { matrix, residual }
}

export function alignment(api) {
  const {
    s,
    $,
    on,
    fmt,
    toast,
    invalidate,
    syncCamera,
    showReference,
    updateMode,
  } = api
  const views = []
  let current,
    adding = false,
    picking,
    points = []
  $('refInfo').insertAdjacentHTML(
    'afterend',
    `
    <div class="viewRow">
      <select id="referenceList" aria-label="Referência ativa"></select>
      <button class="outline" id="addView" title="Adicionar imagem com câmera independente">+ Vista</button>
    </div>
    <details class="registration">
      <summary>Alinhamento e escala</summary>
      <div class="field">Uso<select id="purpose"><option>Técnica</option><option>Artística</option></select></div>
      <div class="row"><label><input type="checkbox" id="priority">Prioritária</label><button id="dropView">Remover vista</button></div>
      <p>Escolha três pontos estáveis. Ao trocar a origem do arquivo, marque os mesmos pontos na mesma ordem para reposicionar a vista.</p>
      <div class="row"><button class="outline" id="anchor">Marcar 3 pontos</button><button id="realign">Reencaixar</button></div>
      <p id="anchorInfo"></p>
      <p>Em vista técnica, digite a distância real entre os pontos 1 e 2. A calibração vale para a montagem inteira.</p>
      <div class="row"><input type="number" min="0" step="any" id="known" placeholder="Distância (mm)"><button class="outline" id="calibrate">Calibrar</button></div>
      <p id="scaleInfo"></p>
      <button id="clearScale">Remover calibração</button>
    </details>`,
  )
  function sync() {
    $('referenceList').replaceChildren(
      ...views.map((r, i) => new Option((r.priority ? '★ ' : '') + r.name, i)),
    )
    $('referenceList').selectedIndex = views.indexOf(current)
    $('referenceList').hidden = views.length < 2
    $('refInfo').hidden = views.length > 1
    $('dropView').disabled = views.length < 2
    $('purpose').value = current.purpose
    $('priority').checked = current.priority
    $('realign').disabled = !current.anchors.length
    $('calibrate').disabled =
      !current.anchors.length || current.purpose === 'Artística'
    $('anchorInfo').textContent = current.anchors.length
      ? '3 pontos salvos' +
        (current.residual == null
          ? ''
          : ' · Erro máximo ' + fmt(current.residual) + ' un.')
      : ''
    $('scaleInfo').textContent = s.calibration
      ? '1 unidade = ' +
        fmt(s.calibration.mmPerUnit) +
        ' mm · ' +
        s.calibration.name
      : 'Escala física pendente'
    $('clearScale').hidden = !s.calibration
    $('known').value = current.length ?? ''
  }
  function capture() {
    if (!current) return
    current.pose = s.pose()
    current.angle = s.angle
    current.method = $('method').value
    current.tolerance = +$('threshold').value
  }
  function activate(r) {
    stop()
    current = r
    s.reference = r
    if (r.pose) s.setAngle(r.angle ?? 7, r.pose)
    api.stored = r.saved
    $('method').value = r.method
    $('threshold').value = r.tolerance
    $('threshold').nextSibling.textContent = r.tolerance
    showReference(r.img, r.name)
    $('refname').title = r.name
    syncCamera()
    sync()
  }
  function dispose(r) {
    if (r.img instanceof Image) URL.revokeObjectURL(r.img.src)
    if (s.calibration?.id === r.id) s.calibration = null
  }
  let sequence = 0
  function set(img, name) {
    capture()
    const entry = {
      id: ++sequence,
      name,
      img,
      pose: s.pose(),
      angle: s.angle,
      purpose: 'Técnica',
      method: 'Automático',
      tolerance: 55,
      anchors: [],
      regions: [],
      strokes: [],
      priority: false,
    }
    if (adding || !current) views.push(entry)
    else {
      views[views.indexOf(current)] = entry
      dispose(current)
    }
    adding = false
    activate(entry)
  }
  $('referenceList').onchange = (e) => {
    capture()
    activate(views[e.target.selectedIndex])
  }
  on('dropView', () => {
    if (views.length === 1) return
    views.splice(views.indexOf(current), 1)
    dispose(current)
    activate(views[0])
  })
  on('addView', () => {
    adding = true
    $('images').click()
  })
  $('images').oncancel = () => (adding = false)
  $('purpose').onchange = (e) => {
    current.purpose = e.target.value
    if (current.purpose === 'Artística' && s.calibration?.id === current.id)
      s.calibration = null
    sync()
    s.diff = null
    invalidate()
  }
  $('priority').onchange = (e) => {
    for (const r of views) r.priority = r === current && e.target.checked
    sync()
  }
  on('calibrate', () => {
    const mm = $('known').valueAsNumber
    if (!Number.isFinite(mm) || mm <= 0) {
      toast('Informe uma distância positiva em mm.')
      return
    }
    const distance = current.anchors[0].distanceTo(current.anchors[1])
    current.length = mm
    s.calibration = {
      id: current.id,
      name: current.name,
      mm,
      mmPerUnit: mm / distance,
    }
    sync()
    s.diff = null
    invalidate()
  })
  on('clearScale', () => {
    s.calibration = null
    sync()
    s.diff = null
    invalidate()
  })
  function stop() {
    if (picking) $('hint').textContent = ''
    picking = null
    points = []
    invalidate()
  }
  function begin(action) {
    if (s.multi) $('multi').click()
    $('select').click()
    updateMode(0)
    picking = action
    points = []
    $('hint').textContent = 'Selecione o ponto 1 de 3 · Esc cancela'
    $('side').classList.remove('open')
    invalidate()
  }
  on('anchor', () => begin('mark'))
  on('realign', () => begin('match'))
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') stop()
  })
  s.pickAnchor = (hit) => {
    if (!picking) return false
    if (!hit?.object.isMesh) {
      toast('Clique na superfície de uma peça.')
      return true
    }
    points.push(hit.point.clone())
    invalidate()
    if (points.length < 3) {
      $('hint').textContent =
        'Selecione o ponto ' + (points.length + 1) + ' de 3 · Esc cancela'
      return true
    }
    try {
      frame(points)
      if (picking === 'mark') {
        if (s.calibration?.id === current.id) s.calibration = null
        current.anchors = points
        current.residual = null
        current.length = null
        current.saved = api.stored = s.pose()
        syncCamera()
        toast('Pontos e câmera salvos.')
      } else {
        const { matrix, residual } = registration(points, current.anchors)
        current.residual = residual
        s.base.applyMatrix4(matrix)
        s.base.updateMatrixWorld(true)
        if (current.saved) s.setAngle(7, current.saved)
        syncCamera()
        api.commitAlignment()
        toast('Reencaixe rígido · erro máximo ' + fmt(residual) + ' un.')
      }
    } catch (err) {
      toast(err.message)
    }
    stop()
    sync()
    s.diff = null
    return true
  }
  const oldDraw = s.afterDraw
  s.afterDraw = (c, w, h) => {
    oldDraw(c, w, h)
    if (s.multi || s.mode >= 2 || !current) return
    const marks = picking ? points : current.anchors
    c.save()
    c.fillStyle = '#65efc5'
    c.textAlign = 'center'
    c.font = 'bold 12px sans-serif'
    marks.forEach((p, i) => {
      const q = p.clone().project(s.camera)
      if (Math.abs(q.z) > 1) return
      const x = ((q.x + 1) * w) / 2,
        y = ((1 - q.y) * h) / 2
      c.beginPath()
      c.arc(x, y, 10, 0, 2 * Math.PI)
      c.fill()
      c.fillStyle = '#12201f'
      c.fillText(i + 1, x, y + 4)
      c.fillStyle = '#65efc5'
    })
    c.restore()
  }
  return {
    set,
    capture,
    views,
    replace() {
      adding = false
    },
    save(pose) {
      current.saved = pose
      capture()
    },
    reset(keep) {
      stop()
      if (!keep) {
        s.calibration = null
        for (const r of views) {
          r.anchors = []
          r.pose = r.saved = r.length = r.residual = null
        }
      }
      if (current) sync()
    },
  }
}
