import { maskEditor } from './mask-editor'
import { findings } from './findings'
import { compare } from './silhouette'
import { bounds, v } from './render'
import { serialize, bundle, exportModel } from './export'
import * as T from 'three'

const warning =
  'Partes não visíveis são inferidas. São necessárias outras imagens para validá-las. A proporção avaliada é largura/altura da silhueta 2D.'
const labels = {
  verticesNaoManifold: 'Vértices não manifold',
  autointersecoes: 'Autointerseções entre faces sem vértice comum',
  arestasAbertas: 'Arestas abertas (possíveis buracos)',
  naoManifold: 'Arestas não manifold',
  orientacaoIncoerente: 'Arestas com orientação conflitante',
  componentesInvertidos: 'Volumes possivelmente invertidos',
  normaisOpostas: 'Faces com normais opostas',
  ilhasExtras: 'Ilhas possivelmente soltas',
  degenerados: 'Triângulos degenerados',
}
const sum = (rows, k) => rows.reduce((total, o) => total + o[k], 0)
const percent = (x) =>
  x === null ? 'Indisponível' : (100 * x).toFixed(2).replace('.', ',') + '%'
function geometryInfo(object) {
  const size = bounds(object).getSize(v()).toArray()
  let vertices = 0,
    triangulos = 0
  object.traverse((o) => {
    if (!o.isMesh) return
    vertices += o.geometry.attributes.position.count
    triangulos += Math.floor(
      (o.geometry.index || o.geometry.attributes.position).count / 3,
    )
  })
  let visible = true
  object.traverseAncestors((p) => {
    if (!p.visible) visible = false
  })
  return {
    nome: object.name,
    pai: object.parent.name || null,
    visivel: visible && object.visible,
    dimensoesXYZ: size,
    proporcoes: size.map((x) => x / (Math.max(...size) || 1)),
    posicaoLocal: object.position.toArray(),
    rotacaoLocalGraus: object.rotation
      .toArray()
      .slice(0, 3)
      .map((x) => (x * 180) / Math.PI),
    escala: object.scale.toArray(),
    vertices,
    triangulos,
    facesTrianguladas: triangulos,
  }
}
function meshWorker(model, signal) {
  let data = [],
    buffers = []
  function copy(attr) {
    if (!attr) return null
    let array = new Float32Array(attr.count * 3)
    for (let i = 0; i < attr.count; i++) {
      array[i * 3] = attr.getX(i)
      array[i * 3 + 1] = attr.getY(i)
      array[i * 3 + 2] = attr.getZ(i)
    }
    buffers.push(array.buffer)
    return array
  }
  model.traverse((o) => {
    if (!o.isMesh) return
    let g = o.geometry,
      index = g.index?.array.slice()
    if (index) buffers.push(index.buffer)
    data.push({
      name: o.name,
      index,
      xyz: copy(g.attributes.position),
      normals: copy(g.attributes.normal),
    })
  })
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.js', import.meta.url), {
      type: 'module',
    })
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
      reject(Error('Falha na análise de malha.'))
    }
    worker.postMessage(data, buffers)
  })
}
export function analysis(api) {
  const {
    s,
    $,
    btn,
    icon,
    on,
    tab,
    modal,
    close,
    toast,
    fmt,
    save,
    board,
    updateMode,
    refresh,
    invalidate,
  } = api
  const alerts = findings(api, labels)
  let metrics,
    cache = '',
    rows,
    worker,
    source,
    pending
  $('mode').add(new Option('Silhuetas'))
  $('analysis').innerHTML =
    '<article><h3>Fidelidade da vista</h3><div id="scores"></div><p>Metas de IoU ≥ 95% e desvio ≤ 2%.</p><div class="field">Máscara<select id="method"><option>Automático</option><option>Canal alfa</option><option>Cor do fundo</option></select></div><div class="field">Tolerância<input id="threshold" type="range" min="0" max="300" value="55"><output>55</output></div><p>Confira a máscara. Para fundos complexos, use um PNG recortado. A cor de fundo é estimada pelos quatro cantos.</p><button class="outline" id="showDiff">Comparar silhuetas</button><p>' +
    warning +
    '</p></article><article><h3 id="partTitle" class="truncate"></h3><div id="counts"></div><div id="diagnostics"></div></article><article><h3>Correções</h3><p>Gere o pacote, envie à IA e cole a resposta para aprovar os ajustes.</p><button class="outline" id="receive">Receber JSON</button></article>'
  $('scores').insertAdjacentHTML(
    'afterend',
    '<button class="outline" id="compareAll">Avaliar todas as vistas</button>',
  )
  function evaluateViews() {
    api.refs.capture()
    return api.refs.views.map((r) => {
      const pose = r.pose
      const comparison = pose
        ? compare(s, r.method, r.tolerance, r, s.fromPose(pose), false)
        : null
      return {
        id: r.id,
        nome: r.name,
        uso: r.purpose,
        prioritaria: r.priority,
        camera: pose,
        pontos: r.anchors.map((p) => p.toArray()),
        edicoesMascara: r.strokes,
        erroReencaixe: r.residual,
        comparacao: comparison,
      }
    })
  }
  api.evaluateViews = evaluateViews
  on('compareAll', () => {
    const scores = evaluateViews()
    modal(
      'Comparação por referência',
      '<p>Use as vistas prioritárias para decidir entre proporções conflitantes. Cada resultado usa a câmera e a máscara da respectiva imagem.</p>',
    )
    for (const r of scores) {
      const el = document.createElement('div'),
        m = r.comparacao
      el.className = 'finding'
      el.textContent =
        (r.prioritaria ? '★ ' : '') +
        r.nome +
        ' · ' +
        r.uso +
        ' · ' +
        (m
          ? 'IoU ' + percent(m.iou) + ' · Desvio ' + percent(m.desvioProporcao)
          : 'Alinhe a câmera desta versão')
      $('body').append(el)
    }
    invalidate()
  })
  const localScores = maskEditor(api)
  on('receive', () => api.receive(''))
  $('method').onchange = () => {
    cache = ''
    calculate()
    invalidate()
  }
  $('threshold').oninput = (e) => {
    e.target.nextSibling.textContent = e.target.value
    cache = ''
    calculate()
    invalidate()
  }
  on('showDiff', () => updateMode(s.mode === 4 ? 0 : 4))
  function calculate(fast = false) {
    s.unit = $('unit').value
    const k = JSON.stringify([s.pose(), fast])
    if (k !== cache || s.ref !== source || !s.diff || s.busy) {
      source = s.ref
      metrics = compare(
        s,
        $('method').value,
        +$('threshold').value,
        s.reference,
        s.camera,
        true,
        fast,
      )
      cache = k
      if (fast) {
        $('scores').innerHTML =
          '<p data-pending>Prévia · IoU ' + percent(metrics.iou) + '</p>'
        $('localScores').replaceChildren()
        return metrics
      }
      localScores(metrics)
      const m = metrics
      s.score = percent(m.iou)
      $('scores').innerHTML =
        '<div class="field">IoU <b>' +
        percent(m.iou) +
        '</b></div><div class="field">Desvio de proporção <b>' +
        percent(m.desvioProporcao) +
        '</b></div><p class="' +
        (m.meta2D ? 'ok' : 'warn') +
        '">' +
        (!m.referencia
          ? 'Referência sem silhueta detectável'
          : !m.modelo
            ? 'Modelo fora da vista ou oculto'
            : m.modelo.tocaBorda || m.referencia.tocaBorda
              ? 'Silhueta toca o limite da imagem'
              : m.meta2D
                ? 'Metas atingidas nesta projeção'
                : 'Metas ainda não atingidas') +
        '</p>'
    }
    return metrics
  }
  let request
  function ensureMesh() {
    if (worker !== s.model) {
      worker = s.model
      rows = null
      const current = worker
      request?.abort()
      request = new AbortController()
      const { signal } = request
      pending = meshWorker(current, signal).then((result) => {
        signal.throwIfAborted()
        if (current === s.model) {
          rows = result
          inspect()
        }
        return result
      })
    }
    return pending
  }
  api.ensureMesh = ensureMesh
  function inspect() {
    if ($('analysis').hidden) {
      alerts.clear()
      return
    }
    const obj = api.selected || s.model,
      stats = geometryInfo(obj)
    $('partTitle').textContent = stats.nome
    $('counts').innerHTML = [
      ['Vértices', stats.vertices],
      ['Faces trianguladas', stats.triangulos],
      ['Triângulos', stats.triangulos],
    ]
      .map(
        ([n, x]) => '<div class="field">' + n + '<b>' + fmt(x) + '</b></div>',
      )
      .join('')
    if (!rows || worker !== s.model) {
      $('diagnostics').innerHTML = '<p>Analisando malha…</p>'
      ensureMesh().catch((err) => {
        if (err.name === 'AbortError') return
        $('diagnostics').textContent = err.message
        worker = null
      })
      return
    }
    const names = new Set()
    obj.traverse((o) => names.add(o.name))
    let subset = rows.filter((x) => names.has(x.nome))
    $('diagnostics').innerHTML =
      '<p>Alertas geométricos</p>' +
      Object.entries(labels)
        .map(([key, label]) => {
          let n = sum(subset, key)
          return (
            '<div class="field">' +
            label +
            '<b class="' +
            (n ? 'warn' : 'ok') +
            '">' +
            fmt(n) +
            '</b></div>'
          )
        })
        .join('') +
      '<p>Verificação por malha. Aberturas e componentes separados podem ser intencionais. Os formatos são triangulados ao carregar.</p>'
    alerts.render(subset)
  }
  api.inspect = inspect
  api.changed = () => {
    alerts.clear()
    if (worker !== s.model) {
      request?.abort()
      worker = null
      rows = null
      pending = null
    }
    cache = ''
    s.diff = null
    inspect()
  }
  const originalDraw = s.draw
  s.draw = () => {
    if (s.mode === 4 || !$('analysis').hidden)
      calculate(Boolean(s.moving || s.busy))
    $('showDiff').textContent =
      s.mode === 4 ? 'Voltar ao modelo' : 'Comparar silhuetas'
    if (s.mode === 4) {
      $('meter').innerHTML =
        '<span class="ok">Interseção</span> · <span style="color:#ff866f">Sobra</span> · <span style="color:#80afff">Falta</span>　IoU ' +
        percent(metrics.iou) +
        (metrics.resolucao === 256 ? ' · prévia' : '')
    } else
      $('meter').textContent = s.grid
        ? 'Grade  ' + fmt(s.step) + ' ' + $('unit').value
        : ''
    originalDraw()
  }
  document
    .querySelector('[data-tab=analysis]')
    .addEventListener('click', () => {
      inspect()
      invalidate()
    })
  async function report() {
    const version = s.version()
    const current = s.model
    let results = await ensureMesh()
    const assembly = await api.assembly.report()
    if (s.model !== current || version.numero !== s.version().numero)
      throw Error(
        'A versão mudou durante a análise. Gere o relatório novamente.',
      )
    const comparison = calculate(),
      model = geometryInfo(s.model)
    const out = {
      arquivo: api.filename,
      versao: s.version(),
      unidade: $('unit').value,
      eixoVertical: s.up,
      camera: s.pose(),
      grade: s.step,
      referencia: $('refname').textContent,
      vistas: evaluateViews(),
      montagem: assembly,
      calibracao: s.calibration ?? null,
      transformacaoExibicao: s.base.matrix.toArray(),
      referenciaSintetica: s.ref instanceof HTMLCanvasElement,
      modelo: model,
      partes: api.parts.map(geometryInfo),
      malha: {
        porParte: results,
        indices:
          'Cada ocorrência aponta para faces locais após triangulação, numeradas a partir de zero.',
        aberturasIntencionais: alerts.accepted(),
        alertas: Object.fromEntries(
          Object.keys(labels).map((k) => [k, sum(results, k)]),
        ),
      },
      comparacao: comparison,
      diferencasRestantes: {
        pixelsExcedentes: comparison.sobra,
        pixelsAusentes: comparison.falta,
        iouAbaixoDaMeta:
          comparison.iou === null ? null : Math.max(0, 0.95 - comparison.iou),
        desvioAcimaDaMeta:
          comparison.desvioProporcao === null
            ? null
            : Math.max(0, comparison.desvioProporcao - 0.02),
      },
      ressalvas: [
        warning,
        'Geometria completa na análise e na exportação. A silhueta considera somente as partes visíveis. Transformações locais, dimensões globais na orientação da tela.',
        'Para alterações de forma ou topologia, gere outra versão e reimporte com a mesma câmera.',
      ],
      formatoResposta: {
        correcoes: [
          {
            parte: 'nome exato da parte',
            operacao: 'escala',
            eixo: 'y',
            fator: 1,
            motivo: 'justificativa',
            prioridade: 'alta',
          },
        ],
      },
      operacoes:
        'escala com fator positivo, mover com valor incremental, rotacao com graus incrementais. Eixos locais x, y ou z.',
    }
    invalidate()
    return out
  }
  async function download(type) {
    let file = api.filename.replace(/\.[^.]+$/, '') + '-v' + s.version().numero
    modal(
      'Preparando arquivo',
      '<p>Processando ' + type.toUpperCase() + '…</p>',
    )
    $('close').disabled = true
    try {
      let result
      if (type === 'zip') {
        const summary = await report()
        result = await bundle(await board(), summary)
      } else if (type === 'json')
        result = new Blob([serialize(await report())], {
          type: 'application/json',
        })
      else if (type === 'png') {
        calculate()
        result = await board()
      } else result = await exportModel(s.model, type)
      save(result, file + '.' + type)
      close()
      toast('Arquivo gerado · ' + file + '.' + type)
    } catch (err) {
      modal('Não foi possível exportar', '<p id="err"></p>')
      $('err').textContent = err.message
    } finally {
      $('close').disabled = false
      invalidate()
    }
  }

  on('package', () => download('zip'))
  on('export', () => {
    modal(
      'Exportar',
      ['glb', 'obj', 'stl', 'png', 'json']
        .map(
          (t, i) =>
            '<button class="outline" id="' +
            t +
            '">' +
            icon(i < 3 ? 'box' : i === 3 ? 'image' : 'file-json') +
            [
              'Modelo GLB',
              'Geometria OBJ',
              'Geometria STL',
              'Prancha PNG',
              'Relatório final JSON',
            ][i] +
            '</button>',
        )
        .join('') +
        '<p>O modelo inclui todas as partes, inclusive as ocultas. OBJ e STL contêm geometria sem texturas. A prancha mostra a visibilidade atual.</p>',
    )
    for (let t of ['glb', 'obj', 'stl', 'png', 'json']) on(t, () => download(t))
  })
}
