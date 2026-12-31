import * as T from 'three'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { bounds, v } from './render'
import { applyPlan } from './assembly'
import { validate, receiveCorrections } from './corrections'

export function editor(api) {
  const {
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
  } = api
  const view = s.view,
    tools = ['select', 'translate', 'rotate', 'scale', 'ruler']
  $('tools').firstElementChild.insertAdjacentHTML(
    'afterend',
    '<hr>' +
      btn('translate', 'Mover (G)', 'move') +
      btn('rotate', 'Rotacionar (R)', 'rotate-3d') +
      btn('scale', 'Escalar (S)', 'scaling') +
      '<hr>' +
      btn('ruler', 'Régua (M)', 'ruler') +
      btn('dims', 'Dimensões', 'between-horizontal-start') +
      '<hr>' +
      btn('jsonEdit', 'Correções em JSON', 'braces'),
  )
  $('historyTools').innerHTML =
    btn('undo', 'Desfazer (Ctrl+Z)', 'undo-2') +
    btn('redo', 'Refazer (Ctrl+Y)', 'redo-2') +
    btn('history', 'Histórico de versões', 'history')
  $('tools').firstElementChild.id = 'select'
  let tool = 'select',
    showDims = false,
    points = [],
    history = [],
    index = -1,
    restoring = false
  let ctrl = new TransformControls(s.camera, view)
  ctrl.setSize(0.86)
  ctrl.setSpace('local')
  const box = new T.Box3Helper(new T.Box3(), 0x70e2bf)
  s.helpers.add(ctrl.getHelper(), box)
  const object = () => api.selected || s.model
  const axes = ['x', 'y', 'z']
  const fields = ['position', 'rotation', 'scale']
  const rad = 180 / Math.PI
  function snapshot(label) {
    return {
      label,
      model: s.model,
      file: api.filename,
      up: $('up').value,
      offset: s.base.position.clone(),
      rotation: s.base.quaternion.clone(),
      values: api.parts.map((o) => [
        o,
        o.position.clone(),
        o.quaternion.clone(),
        o.scale.clone(),
      ]),
    }
  }
  api.release = () => {
    const unique = new Set(history.map((rec) => rec.model))
    for (const model of unique)
      model.traverse((o) => {
        o.geometry?.dispose()
        for (const mat of [o.material].flat())
          if (mat) {
            for (const value of Object.values(mat))
              if (value?.isTexture) value.dispose()
            mat.dispose()
          }
      })
  }
  function commit(label) {
    api.assembly.clear()
    if ($('hint').classList.contains('compare')) {
      $('hint').replaceChildren()
      $('hint').className = ''
    }
    history.splice(index + 1)
    history.push(snapshot(label))
    index = history.length - 1
    info()
    resetMeasurements()
    api.changed?.()
    invalidate()
    if (index && !label.startsWith('Importação')) thumbnails()
  }
  function info() {
    $('version').textContent = 'v' + (index + 1)
    $('undo').disabled = index <= 0
    $('redo').disabled = index >= history.length - 1
  }
  function restore(i) {
    const rec = history[i]
    if (!rec) return
    api.assembly.clear()
    index = i
    restoring = true
    for (let [o, p, q, k] of rec.values) {
      o.position.copy(p)
      o.quaternion.copy(q)
      o.scale.copy(k)
    }
    if (rec.model !== s.model || rec.up !== s.up) {
      $('up').value = rec.up
      load(rec.model, rec.file, true)
    }
    s.base.position.copy(rec.offset)
    s.base.quaternion.copy(rec.rotation)
    s.base.updateMatrixWorld(true)
    restoring = false
    resetMeasurements()
    info()
    selection()
    thumbnails()
    api.changed?.()
  }
  api.commitAlignment = () => {
    commit('Reencaixe por três pontos')
    selection()
  }
  on('undo', () => restore(index - 1))
  on('redo', () => restore(index + 1))
  function versions() {
    modal(
      'Histórico de versões',
      '<p>Restaure uma versão para comparar usando a câmera atual. Editar uma versão anterior substitui as versões posteriores. Histórico desta sessão.</p><div id="versions"></div>',
    )
    history.forEach((rec, i) => {
      let b = document.createElement('button')
      b.textContent = 'v' + (i + 1) + '  ·  ' + rec.label
      if (i === index) b.className = 'active'
      b.onclick = () => {
        close()
        restore(i)
      }
      $('versions').prepend(b)
    })
    if (index > 0) {
      let b = document.createElement('button'),
        after = index
      b.className = 'primary'
      b.textContent = 'Comparar antes e depois'
      b.onclick = () => {
        close()
        restore(after - 1)
        $('hint').innerHTML =
          '<button id="flip">Antes · Ver depois</button><button id="done">Concluir</button>'
        $('hint').className = 'row compare'
        on('flip', () => {
          restore(index === after ? after - 1 : after)
          $('flip').textContent =
            index === after ? 'Depois · Ver antes' : 'Antes · Ver depois'
        })
        on('done', () => {
          restore(after)
          $('hint').className = ''
          $('hint').replaceChildren()
        })
      }
      $('body').append(b)
    }
  }
  on('version', versions)
  on('history', versions)
  s.version = () => ({
    numero: index + 1,
    historico: history.slice(0, index + 1).map((r) => r.label),
  })
  s.onCamera = () => {
    ctrl.camera = s.camera
  }
  s.loaded = (keep) => {
    ctrl.camera = s.camera
    if (!restoring) {
      if (!keep) {
        history = []
        index = -1
      }
      commit('Importação de ' + api.filename)
    }
    selection()
  }
  function resetMeasurements() {
    points = []
    if (tool === 'ruler' && !$('hint').classList.contains('compare'))
      $('hint').textContent = 'Clique em dois pontos da superfície'
    box.box.copy(bounds(object()))
    invalidate()
  }
  function attach() {
    ctrl.detach()
    box.visible = !!api.selected || showDims
    box.box.copy(bounds(object()))
    if (['translate', 'rotate', 'scale'].includes(tool)) {
      if (s.multi || s.mode >= 2) {
        s.multi = false
        active('multi', false)
        api.updateMode(0)
      }
      ctrl.setMode(tool)
      ctrl.attach(object())
    }
  }
  function changeTool(t) {
    tool = t
    tools.forEach((id) => active(id, t === id))
    if (!$('hint').classList.contains('compare'))
      $('hint').textContent =
        t === 'ruler' ? 'Clique em dois pontos da superfície' : ''
    if (t === 'ruler' && s.mode === 4) api.updateMode(0)
    points = []
    attach()
    invalidate()
  }
  tools.forEach((t) => on(t, () => changeTool(t)))
  on('dims', () => {
    showDims = !showDims
    active('dims', showDims)
    attach()
    invalidate()
  })
  ctrl.addEventListener('dragging-changed', (e) => {
    s.controls.enabled = !e.value
    s.busy = e.value
    if (!e.value)
      setTimeout(() => {
        s.busy = false
        invalidate()
      })
  })
  ctrl.addEventListener('objectChange', () => {
    box.box.copy(bounds(object()))
    invalidate()
  })
  ctrl.addEventListener('mouseUp', () => {
    s.busy = true
    setTimeout(() => {
      s.busy = false
      invalidate()
    })
    commit('Transformação de ' + object().name)
    selection()
  })
  s.click = (hit) => {
    if (tool !== 'ruler') return false
    if (hit) {
      if (points.length === 2) points = []
      points.push(hit.point)
      $('hint').textContent =
        points.length === 1
          ? 'Selecione o segundo ponto'
          : 'Distância  ' +
            fmt(points[0].distanceTo(points[1])) +
            ' ' +
            $('unit').value +
            (s.calibration
              ? ' · ' +
                fmt(points[0].distanceTo(points[1]) * s.calibration.mmPerUnit) +
                ' mm calibrados'
              : '')
      invalidate()
    }
    return true
  }
  const oldDraw = s.afterDraw
  s.afterDraw = (c, w, h) => {
    oldDraw(c, w, h)
    if (s.mode === 4) return
    const dx = s.multi || s.mode === 2 ? w / 2 : 0,
      dy = s.multi ? h / 2 : 0
    function project(p) {
      let q = p.clone().project(s.camera)
      return [dx + (1 + q.x) * (w - dx) * 0.5, dy + (1 - q.y) * (h - dy) * 0.5]
    }
    c.save()
    c.strokeStyle = c.fillStyle = '#76f9d1'
    c.lineWidth = 2
    if (points.length === 2) {
      c.beginPath()
      c.moveTo(...project(points[0]))
      c.lineTo(...project(points[1]))
      c.stroke()
    }
    for (let point of points) {
      c.beginPath()
      c.arc(...project(point), 5, 0, Math.PI * 2)
      c.fill()
    }
    if (showDims) {
      const dims = box.box.getSize(v())
      const text =
        'XYZ  ' + dims.toArray().map(fmt).join(' × ') + ' ' + $('unit').value
      c.font = '12px Inter Variable'
      let a = c.measureText(text).width
      c.fillStyle = '#12151be8'
      c.fillRect((w - a) / 2 - 10, h - 79, a + 20, 27)
      c.fillStyle = '#80f4d3'
      c.fillText(text, (w - a) / 2, h - 61)
    }
    c.restore()
  }
  function selection() {
    attach()
    let obj = object(),
      size = bounds(obj).getSize(v()).toArray()
    $('edits').innerHTML =
      '<article><h3 class="truncate"></h3><p>Dimensões XYZ · ' +
      $('unit').value +
      '</p><b>' +
      size.map(fmt).join(' × ') +
      '</b><p>Proporções XYZ</p>' +
      size.map((n) => fmt(n / (Math.max(...size) || 1))).join(' / ') +
      fields
        .map(
          (key, i) =>
            '<p>' +
            ['Posição local', 'Rotação (°)', 'Escala'][i] +
            '</p><div class="row">' +
            axes
              .map(
                (axis) =>
                  '<label>' +
                  axis.toUpperCase() +
                  '<input type="number" step="any" data-key="' +
                  key +
                  '" data-axis="' +
                  axis +
                  '" value="' +
                  Number(
                    (obj[key][axis] * (i === 1 ? rad : 1)).toPrecision(7),
                  ) +
                  '"></label>',
              )
              .join('') +
            '</div>',
        )
        .join('') +
      '<p>Para mudar a forma ou a topologia, gere outra versão na ferramenta de modelagem e reimporte mantendo a câmera e a referência.</p><button class="outline" id="paste">Correções em JSON</button></article>'
    $('edits').querySelector('h3').textContent = obj.name
    all('#edits input').forEach(
      (e) =>
        (e.onchange = () => {
          let { key, axis } = e.dataset,
            n = e.valueAsNumber
          if (!Number.isFinite(n) || (key === 'scale' && n === 0)) {
            toast('Valor inválido.')
            selection()
            return
          }
          obj[key][axis] = n / (key === 'rotation' ? rad : 1)
          commit('Ajuste de ' + obj.name)
          selection()
        }),
    )
    on('paste', () => json())
    api.inspect?.()
    invalidate()
  }
  s.selection = selection
  function json(text = '') {
    modal(
      'Correções em JSON',
      '<p>Use os nomes exatos da árvore. Operações locais disponíveis são escala (fator), mover (valor incremental) e rotacao (graus incrementais).</p><textarea rows="8" id="code" spellcheck="false"></textarea><button class="outline" id="preview">Validar e visualizar</button><div id="review"></div><button id="approve" class="primary" disabled>Aprovar e aplicar</button>',
    )
    const code = $('code')
    code.placeholder = JSON.stringify(
      {
        correcoes: [
          {
            parte: object().name,
            operacao: 'escala',
            eixo: 'y',
            fator: 0.92,
            motivo: 'mais alta que a referência',
            prioridade: 'alta',
          },
        ],
      },
      null,
      2,
    )
    code.value = text
    code.oninput = () => {
      api.assembly.cancel()
      $('approve').disabled = true
      $('review').replaceChildren()
    }
    on('preview', async () => {
      code.oninput()
      try {
        let plan = validate(code.value, api.parts)
        for (let c of plan) {
          let el = document.createElement('p'),
            f = c.key === 'rotation' ? rad : 1
          el.textContent =
            c.parte +
            ' · ' +
            c.operacao +
            ' ' +
            c.eixo.toUpperCase() +
            '   ' +
            fmt(c.before * f) +
            ' → ' +
            fmt(c.after * f) +
            '  ' +
            [c.prioridade, c.motivo].filter(Boolean).join(' · ')
          $('review').append(el)
        }
        const result = await api.assembly.preview(plan, $('review'))
        $('approve').disabled = false
        on('approve', () => {
          applyPlan(plan)
          close()
          commit('JSON · ' + plan.length + ' ajuste(s)')
          api.assembly.approved(result)
          select(plan[0].part)
          tab('settings')
          toast('Correções aplicadas.')
        })
      } catch (err) {
        if (err.name !== 'AbortError' && $('review'))
          $('review').textContent = err.message
      }
    })
  }
  on('jsonEdit', () => json())
  api.receive = (payload) => receiveCorrections(payload, json)
  document.addEventListener('keydown', (e) => {
    if (
      $('modal').open ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)
    )
      return
    if (e.ctrlKey || e.metaKey) {
      if (['z', 'y'].includes(e.key)) {
        e.preventDefault()
        $(e.key === 'y' || e.shiftKey ? 'redo' : 'undo').click()
      }
      return
    }
    const id = {
      g: 'translate',
      r: 'rotate',
      s: 'scale',
      m: 'ruler',
      Escape: 'select',
    }[e.key]
    if (id) changeTool(id)
  })
  refresh()
}
