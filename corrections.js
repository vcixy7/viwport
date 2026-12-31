const axes = ['x', 'y', 'z']
function check(condition, message) {
  if (!condition) throw Error(message)
}
export function validate(text, parts) {
  let doc
  try {
    doc = JSON.parse(text)
  } catch {
    throw Error('JSON inválido. Confira a sintaxe.')
  }
  check(
    doc &&
      Object.keys(doc).length === 1 &&
      Array.isArray(doc.correcoes) &&
      doc.correcoes.length > 0 &&
      doc.correcoes.length <= 200,
    'Informe uma lista de 1 a 200 correções.',
  )
  let changes = new Map()
  return doc.correcoes.map((c, i) => {
    const e = 'Correção ' + (i + 1) + ' — '
    check(c && typeof c === 'object', e + 'item inválido.')
    let part = parts.find((p) => p.name === c.parte)
    check(part, e + 'parte desconhecida. Use o nome exato da árvore.')
    const field = { escala: 'fator', rotacao: 'graus', mover: 'valor' }[
      c.operacao
    ]
    check(
      typeof field === 'string' && axes.includes(c.eixo),
      e + 'operação ou eixo inválido.',
    )
    check(
      Object.keys(c).every((k) =>
        ['parte', 'operacao', 'eixo', 'motivo', 'prioridade', field].includes(
          k,
        ),
      ),
      e + 'campo desconhecido.',
    )
    check(
      c.motivo === undefined || typeof c.motivo === 'string',
      e + 'motivo inválido.',
    )
    check(
      c.prioridade === undefined ||
        ['alta', 'media', 'média', 'baixa'].includes(c.prioridade),
      e + 'prioridade inválida.',
    )
    check(
      Number.isFinite(c[field]) && (field !== 'fator' || c.fator > 0),
      e + 'revise ' + field + '.',
    )
    const key = { escala: 'scale', rotacao: 'rotation', mover: 'position' }[
      c.operacao
    ]
    let path = JSON.stringify([c.parte, key, c.eixo]),
      before = changes.get(path) ?? part[key][c.eixo]
    const after =
      field === 'fator'
        ? before * c.fator
        : before + c[field] * (field === 'graus' ? Math.PI / 180 : 1)
    check(
      Number.isFinite(after) &&
        Math.abs(after) < 1e12 &&
        (field !== 'fator' || after > 1e-10),
      e + 'resultado fora do intervalo.',
    )
    changes.set(path, after)
    return { part, key, before, after, ...c }
  })
}
// Adapter boundary. Incoming payloads have no mutation capability.
export function receiveCorrections(payload, preview) {
  preview(
    typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2),
  )
}
