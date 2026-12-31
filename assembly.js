import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { Vector3 } from 'three'
import { pairKey } from './contacts'
import { bounds, canvas, v } from './render'

export function applyPlan(plan) {
  for (const change of plan) change.part[change.key][change.eixo] = change.after
}
function simulate(s, plan) {
  const copy = clone(s.model)
  const mapped = new Map()
  copy.traverse((p) => mapped.set(p.name, p))
  applyPlan(plan.map((c) => ({ ...c, part: mapped.get(c.part.name) })))
  const group = s.base.clone(false)
  group.add(copy)
  group.updateMatrixWorld(true)
  return { group, mapped }
}
function runWorker(model, mapped, topology, rules, signal) {
  const meshes = [],
    buffers = []
  const info = new Map(topology.map((row) => [row.nome, row]))
  model.updateWorldMatrix(true, true)
  model.traverse((o) => {
    if (!o.isMesh) return
    const positions = o.geometry.attributes.position
    const xyz = new Float32Array(positions.count * 3),
      point = new Vector3()
    for (let i = 0; i < positions.count; i++)
      o.getVertexPosition(i, point).toArray(xyz, 3 * i)
    const index = o.geometry.index?.array.slice()
    buffers.push(xyz.buffer)
    if (index) buffers.push(index.buffer)
    const row = info.get(o.name)
    meshes.push({
      name: o.name,
      xyz,
      index,
      before: o.matrixWorld.toArray(),
      after: mapped.get(o.name).matrixWorld.toArray(),
      closed:
        !row.arestasAbertas &&
        !row.naoManifold &&
        !row.verticesNaoManifold &&
        !row.orientacaoIncoerente,
    })
  })
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL('./assembly.worker.js', import.meta.url),
      { type: 'module' },
    )
    signal.addEventListener(
      'abort',
      () => {
        worker.terminate()
        reject(signal.reason)
      },
      { once: true },
    )
    worker.onmessage = ({ data }) => {
      worker.terminate()
      if (data.error) reject(Error(data.error))
      else resolve(data.results)
    }
    worker.onerror = () => {
      worker.terminate()
      reject(Error('Falha ao calcular os contatos.'))
    }
    worker.postMessage({ meshes, rules }, buffers)
  })
}
function label(parent, text, style = '') {
  const el = document.createElement('p')
  el.className = style
  el.textContent = text
  parent.append(el)
}
export function assembly(api) {
  const { s, $, fmt, on, modal, invalidate } = api
  const rules = new Map()
  let last, session
  $('analysis').insertAdjacentHTML(
    'afterbegin',
    '<article class="relations"><button class="outline" id="rules">Encaixes e folgas</button><div id="ruleCount"></div></article>',
  )
  function update() {
    $('ruleCount').textContent = rules.size
      ? rules.size + ' regra(s) na montagem'
      : ''
  }
  on('rules', () => {
    modal(
      'Encaixes e folgas',
      `<p>Escolha duas malhas. As regras são verificadas na prévia das correções, incluindo peças ocultas.</p>
    <select id="firstPart" aria-label="Primeira peça"></select><select id="otherPart" aria-label="Segunda peça"></select>
    <select id="relation"><option value="contato">Devem se tocar</option><option value="folga">Manter folga mínima</option><option value="sobreposição">Podem se sobrepor</option></select>
    <label id="gapRow" hidden>Folga em unidades do arquivo<input type="number" id="gap" min="0" step="any"></label>
    <button id="saveRule" class="primary">Salvar regra</button><div id="rulesList"></div>`,
    )
    const names = api.parts.filter((p) => p.isMesh).map((p) => p.name)
    for (const id of ['firstPart', 'otherPart'])
      $(id).replaceChildren(...names.map((n) => new Option(n, n)))
    $('otherPart').selectedIndex = 1
    $('relation').onchange = () => {
      $('gapRow').hidden = $('relation').value !== 'folga'
    }
    function list() {
      $('rulesList').replaceChildren()
      for (const [key, rule] of rules) {
        const b = document.createElement('button')
        b.textContent =
          rule.a +
          ' × ' +
          rule.b +
          ' · ' +
          rule.type +
          (rule.min ? ' ≥ ' + fmt(rule.min) : '') +
          ' · Remover'
        b.onclick = () => {
          rules.delete(key)
          list()
        }
        $('rulesList').append(b)
      }
      update()
    }
    list()
    on('saveRule', () => {
      const a = $('firstPart').value,
        b = $('otherPart').value,
        type = $('relation').value
      const min = type === 'folga' ? $('gap').valueAsNumber : 0
      if (
        !a ||
        !b ||
        a === b ||
        !Number.isFinite(min) ||
        (type === 'folga' && min <= 0)
      ) {
        label(
          $('rulesList'),
          'Selecione peças distintas e uma folga positiva se aplicável.',
          'warn',
        )
        return
      }
      rules.set(pairKey(a, b), { a, b, type, min })
      list()
    })
  })
  function cancel() {
    session?.abort()
    session = null
    $('modal').classList.remove('previewing')
  }
  $('modal').addEventListener('close', cancel)
  function ruleSet() {
    return [...rules.values()].map((rule) => ({
      ...rule,
      disponivel: [rule.a, rule.b].every((n) =>
        api.parts.some((o) => o.name === n && o.isMesh),
      ),
    }))
  }
  function shot(view, points) {
    const cam = s.fromPose(view.camera),
      img = canvas(368, 368),
      ctx = img.getContext('2d')
    ctx.fillStyle = '#30343b'
    ctx.fillRect(0, 0, 368, 368)
    ctx.drawImage(s.render(cam, 368, 368, { noShadow: true }), 0, 0)
    for (const [i, point] of points.entries()) {
      if (!point) continue
      const q = v(...point).project(cam)
      const x = (q.x + 1) * 184,
        y = (1 - q.y) * 184
      if (Math.abs(q.z) > 1) continue
      ctx.fillStyle = '#ef684e'
      ctx.beginPath()
      ctx.arc(x, y, 11, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.textAlign = 'center'
      ctx.font = 'bold 12px sans-serif'
      ctx.fillText(i + 1, x, y + 4)
    }
    return img
  }
  async function preview(plan, review) {
    cancel()
    session = new AbortController()
    const signal = session.signal
    const rulesNow = ruleSet()
    if (rulesNow.some((r) => !r.disponivel))
      throw Error('Peça de uma regra ausente. Revise os encaixes e folgas.')
    const simulated = simulate(s, plan)
    const status = document.createElement('p')
    status.textContent = 'Verificando contatos e referências…'
    review.append(status)
    const topology = await api.ensureMesh()
    signal.throwIfAborted()
    const pairs = await runWorker(
      s.model,
      simulated.mapped,
      topology,
      rulesNow,
      signal,
    )
    signal.throwIfAborted()
    status.remove()
    $('modal').classList.add('previewing')
    const keyPairs = pairs.filter((p) => p.mudou || !p.atende || p.regra)
    const before = api.evaluateViews()
    const images = before.map(
      (r) =>
        r.camera &&
        shot(
          r,
          keyPairs.map((p) => p.antes.ponto),
        ),
    )
    const afterImages = []
    let after
    s.scene.add(simulated.group)
    s.previewGroup = simulated.group
    try {
      after = api.evaluateViews()
      for (const r of after)
        afterImages.push(
          r.camera &&
            shot(
              r,
              keyPairs.map((p) => p.depois.ponto),
            ),
        )
    } finally {
      simulated.group.removeFromParent()
      s.previewGroup = null
      s.base.visible = true
      invalidate()
    }
    const sizes = [...new Set(plan.map((c) => c.part))].map((o) => {
      const dim = (obj) => bounds(obj).getSize(v()).toArray()
      return {
        nome: o.name,
        antes: dim(o),
        depois: dim(simulated.mapped.get(o.name)),
      }
    })
    for (const item of sizes)
      label(
        review,
        item.nome +
          ' · XYZ ' +
          item.antes.map(fmt).join(' × ') +
          ' → ' +
          item.depois.map(fmt).join(' × ') +
          ' ' +
          $('unit').value,
      )
    label(
      review,
      'Montagem completa · ' +
        pairs.filter((p) => p.mudou).length +
        ' mudança(s) de contato',
    )
    if (pairs.some((p) => !p.atende))
      label(review, 'Revise os encaixes indicados antes de aplicar.', 'warn')
    const gains = [],
      losses = []
    for (const [i, view] of before.entries()) {
      const from = view.comparacao?.iou,
        to = after[i].comparacao?.iou
      if (from == null || to == null) continue
      if (to > from) gains.push(view.nome)
      if (to < from) losses.push(view.nome)
    }
    if (gains.length && losses.length)
      label(
        review,
        'O IoU melhorou em ' +
          gains.join(', ') +
          ' e piorou em ' +
          losses.join(', ') +
          '. Confira a vista prioritária.',
        'warn',
      )
    const display = (m) =>
      m.estado +
      (m.distancia > 0
        ? ' (' + fmt(m.distancia) + ' ' + $('unit').value + ')'
        : '')
    keyPairs.forEach((p, i) =>
      label(
        review,
        i +
          1 +
          ' · ' +
          p.partes.join(' × ') +
          ' · ' +
          display(p.antes) +
          ' → ' +
          display(p.depois) +
          (p.regra ? ' · ' + p.regra.type : '') +
          (p.atende ? '' : ' · revisar'),
        p.atende ? '' : 'warn',
      ),
    )
    const pct = (n) => (n == null ? '—' : (n * 100).toFixed(2) + '%')
    for (const [i, r] of before.entries()) {
      if (!r.camera) {
        label(review, r.nome + ' · câmera pendente')
        continue
      }
      const a = r.comparacao,
        b = after[i].comparacao
      const el = document.createElement('div')
      el.className = 'comparison'
      label(
        el,
        (r.prioritaria ? '★ ' : '') +
          r.nome +
          ' · ' +
          r.uso +
          ' · IoU ' +
          pct(a.iou) +
          ' → ' +
          pct(b.iou) +
          ' · Desvio ' +
          pct(a.desvioProporcao) +
          ' → ' +
          pct(b.desvioProporcao),
        b.iou == null || b.iou < a.iou || b.desvioProporcao > a.desvioProporcao
          ? 'warn'
          : 'ok',
      )
      el.append(images[i], afterImages[i])
      label(el, 'Antes')
      label(el, 'Proposta')
      review.append(el)
      for (const [j, region] of (a.regioes || []).entries())
        label(
          review,
          region.nome +
            (region.tipo === 'área'
              ? ' · IoU ' + pct(region.iou) + ' → ' + pct(b.regioes[j].iou)
              : ' · Seção ' +
                fmt(region.modeloPx) +
                ' → ' +
                fmt(b.regioes[j].modeloPx) +
                ' px'),
        )
    }
    label(
      review,
      'Círculos numerados marcam pontos aproximados de contato ou proximidade. Contenção de volumes é estimada por amostragem.',
    )
    return {
      vistasComGanhoDeIoU: gains,
      vistasComPerdaDeIoU: losses,
      dimensoes: sizes,
      pares: pairs,
      vistasAntes: before,
      vistasDepois: after,
    }
  }
  async function report() {
    const configured = ruleSet()
    const available = configured.filter((r) => r.disponivel)
    let pairs = []
    if (available.length) {
      const topology = await api.ensureMesh()
      pairs = await runWorker(
        s.model,
        new Map(api.parts.map((o) => [o.name, o])),
        topology,
        available,
        new AbortController().signal,
      )
    }
    return { regras: configured, verificacaoAtual: pairs, ultimaCorrecao: last }
  }
  return {
    preview,
    cancel,
    reset(keep) {
      cancel()
      if (!keep) {
        rules.clear()
        update()
      }
      last = null
    },
    approved(result) {
      last = { ...result, versao: s.version().numero }
    },
    clear() {
      last = null
    },
    report,
  }
}
