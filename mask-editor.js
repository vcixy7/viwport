import { N, referenceMask } from './silhouette'
import { canvas } from './render'

export function maskEditor(api) {
  const { s, $, on, modal, close, invalidate, fmt } = api
  $('showDiff').insertAdjacentHTML(
    'afterend',
    '<button id="maskEditor" class="outline">Editar máscara e regiões</button><div id="localScores"></div>',
  )
  on('maskEditor', () => {
    api.refs.capture()
    const ref = s.reference
    const draft = {
      ...ref,
      strokes: structuredClone(ref.strokes),
      regions: structuredClone(ref.regions),
    }
    modal(
      'Máscara e detalhes',
      `
      <div class="maskLayout">
        <canvas id="drawing" width="768" height="768"></canvas>
        <div class="maskTools">
          <h3 class="truncate"></h3>
          <p>O verde mostra a máscara. Arraste para delimitar uma região ou medir uma seção.</p>
          <select id="brush" aria-label="Ferramenta">
            <option value="área">Área de comparação</option>
            <option value="seção">Seção de espessura</option>
            <option value="add">Incluir na máscara</option>
            <option value="erase">Apagar da máscara</option>
          </select>
          <input id="detailName" placeholder="Nome do detalhe">
          <label hidden id="brushRow">Pincel<input id="pen" type="range" min="2" max="90" value="20"></label>
          <p id="brushHelp"></p>
          <button id="undoStroke" class="outline">Desfazer traço</button>
          <div id="features"></div>
          <button id="applyMask" class="primary">Salvar e comparar</button>
        </div>
      </div>`,
    )
    $('modal').classList.add('maskDialog')
    $('modal').addEventListener(
      'close',
      () => $('modal').classList.remove('maskDialog'),
      { once: true },
    )
    document.querySelector('.maskTools h3').textContent = ref.name
    const drawing = $('drawing'),
      c = drawing.getContext('2d')
    const backdrop = canvas(N, N),
      bg = backdrop.getContext('2d')
    const overlay = canvas(N, N),
      ctx = overlay.getContext('2d')
    let start, stroke
    function update() {
      bg.fillStyle = '#24282c'
      bg.fillRect(0, 0, N, N)
      s.drawRef(bg, N, N, ref.img)
      const { mask } = referenceMask(s, draft, ref.method, ref.tolerance)
      const tint = ctx.createImageData(N, N)
      for (let i = 0; i < mask.length; i++)
        if (mask[i]) tint.data.set([64, 245, 184, 100], i * 4)
      ctx.putImageData(tint, 0, 0)
      bg.drawImage(overlay, 0, 0)
      $('undoStroke').disabled = !draft.strokes.length
      $('features').replaceChildren()
      draft.regions.forEach((r, i) => {
        const button = document.createElement('button')
        button.textContent = i + 1 + ' · ' + r.nome + ' ×'
        button.title = 'Remover ' + r.nome
        button.onclick = () => {
          draft.regions.splice(i, 1)
          update()
        }
        $('features').append(button)
      })
      draw()
    }
    function shape([x, y, u, v], kind, label) {
      c.strokeStyle = '#ffce68'
      c.lineWidth = 3
      if (kind === 'área') c.strokeRect(x, y, u - x, v - y)
      else {
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(u, v)
        c.stroke()
      }
      c.fillStyle = '#ffce68'
      c.font = 'bold 22px sans-serif'
      c.fillText(label, x + 4, Math.max(24, y - 6))
    }
    function draw(end) {
      c.drawImage(backdrop, 0, 0)
      draft.regions.forEach((r, i) => shape(r.pontos, r.tipo, i + 1))
      if (stroke) {
        c.strokeStyle = stroke.add ? '#67e5bb' : '#ff785c'
        c.lineWidth = stroke.width
        c.lineCap = 'round'
        c.lineJoin = 'round'
        c.beginPath()
        c.moveTo(...start)
        for (const p of stroke.points) c.lineTo(...p)
        c.stroke()
      } else if (start && end) shape([...start, ...end], $('brush').value, '')
    }
    function point(e) {
      const rect = drawing.getBoundingClientRect()
      return [
        (e.clientX - rect.left) / rect.width,
        (e.clientY - rect.top) / rect.height,
      ].map((t) => Math.max(0, Math.min(N - 1, Math.round(t * N))))
    }
    $('brush').onchange = () => {
      const kind = $('brush').value
      const painting = ['add', 'erase'].includes(kind)
      $('brushRow').hidden = !painting
      $('detailName').hidden = painting
      $('brushHelp').textContent = painting
        ? 'Pinte sobre a imagem. O laranja marca a área a apagar.'
        : kind === 'área'
          ? 'O retângulo mede o IoU local e as distâncias entre contornos.'
          : 'Trace um segmento atravessando a peça. A medida soma os trechos preenchidos.'
    }
    $('brush').onchange()
    drawing.onpointerdown = (e) => {
      if (start) return
      drawing.setPointerCapture(e.pointerId)
      start = point(e)
      const kind = $('brush').value
      if (kind === 'add' || kind === 'erase')
        stroke = {
          points: [start],
          add: kind === 'add',
          width: +$('pen').value,
        }
    }
    drawing.onpointermove = (e) => {
      if (!start || !drawing.hasPointerCapture(e.pointerId)) return
      const p = point(e)
      if (stroke) stroke.points.push(p)
      draw(p)
    }
    drawing.onpointercancel = () => {
      stroke = start = null
      draw()
    }
    drawing.onpointerup = (e) => {
      if (!start || !drawing.hasPointerCapture(e.pointerId)) return
      const end = point(e)
      if (stroke) {
        stroke.points.push(end)
        draft.strokes.push(stroke)
      } else if (Math.hypot(end[0] - start[0], end[1] - start[1]) > 2) {
        draft.regions.push({
          nome:
            $('detailName').value.trim() ||
            'Detalhe ' + (draft.regions.length + 1),
          tipo: $('brush').value,
          pontos: [...start, ...end],
        })
        $('detailName').value = ''
      }
      stroke = start = null
      update()
    }
    on('undoStroke', () => {
      draft.strokes.pop()
      update()
    })
    on('applyMask', () => {
      ref.regions = draft.regions
      ref.strokes = draft.strokes
      s.diff = null
      close()
      api.updateMode(4)
      invalidate()
    })
    update()
  })
  return function renderRegions(metrics) {
    const host = $('localScores')
    host.replaceChildren()
    for (const r of metrics.regioes) {
      const el = document.createElement('p')
      const mm = (x) => (x == null ? '' : ' · ' + fmt(x) + ' mm na projeção')
      const px = (x) => fmt(Math.round(100 * x) / 100) + ' px'
      if (r.tipo === 'área') {
        el.textContent =
          r.nome +
          ' · ' +
          (r.iou == null
            ? 'Região vazia'
            : 'IoU ' + fmt(Math.round(r.iou * 10000) / 100) + '%') +
          ' · Sobra ' +
          r.sobra +
          ' · Falta ' +
          r.falta +
          (r.contornoMaxPx == null
            ? ' · Contorno indisponível'
            : ' · Erro médio ' +
              px(r.contornoMedioPx) +
              ' · Máximo ' +
              px(r.contornoMaxPx) +
              mm(r.contornoMaxMm))
        if (r.iou !== null && r.iou < 0.95) el.className = 'warn'
      } else
        el.textContent =
          r.nome +
          ' · Referência ' +
          px(r.referenciaPx) +
          ' · Modelo ' +
          px(r.modeloPx) +
          ' · Diferença ' +
          px(r.desvioPx) +
          mm(r.desvioMm)
      host.append(el)
    }
  }
}
