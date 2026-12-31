import * as T from 'three'

export function findings(api, labels) {
  const { s, $, select, updateMode, syncCamera, invalidate } = api
  const accepted = new WeakMap()
  let marker, focused
  function clear() {
    focused = null
    if (!marker) return
    marker.removeFromParent()
    marker.geometry.dispose()
    marker.material.dispose()
    marker = null
    invalidate()
  }
  function focus(part, faces) {
    clear()
    $('select').click()
    updateMode(0)
    if (s.multi) $('multi').click()
    api.reveal(part)
    select(part)
    focused = part
    const points = []
    for (const face of faces)
      for (let j = 0; j < 3; j++) {
        const i = face * 3 + j
        const index = part.geometry.index?.getX(i) ?? i
        points.push(
          part.localToWorld(part.getVertexPosition(index, new T.Vector3())),
        )
      }
    const box = new T.Box3().setFromPoints(points)
    const target = box.getCenter(new T.Vector3())
    const span = Math.max(box.getSize(new T.Vector3()).length(), s.span * 0.01)
    const dir = s.camera.position.clone().sub(s.controls.target).normalize()
    const p = s.pose()
    p.target = target.toArray()
    p.pos = target
      .clone()
      .addScaledVector(dir, (p.frame * p.focal) / 35)
      .toArray()
    p.zoom = Math.min(1000, p.frame / (span * 1.6))
    s.setAngle(7, p)
    syncCamera()
    marker = new T.Mesh(
      new T.BufferGeometry().setFromPoints(points),
      new T.MeshBasicMaterial({
        color: 0xff493c,
        depthTest: false,
        transparent: true,
        opacity: 0.84,
        side: T.DoubleSide,
      }),
    )
    marker.renderOrder = 1000
    s.helpers.add(marker)
    api.inspect()
    invalidate()
  }
  function render(rows) {
    if (focused && focused !== api.selected) clear()
    const host = $('diagnostics')
    for (const [key, label] of Object.entries(labels)) {
      const affected = rows.filter((r) => r[key])
      if (!affected.length) continue
      const details = document.createElement('details')
      const summary = document.createElement('summary')
      summary.textContent = label
      details.append(summary)
      for (const row of affected) {
        const part = api.parts.find((o) => o.name === row.nome)
        const list = row.ocorrencias[key]
        const group = document.createElement('div')
        group.className = 'finding'
        group.innerHTML =
          '<strong></strong><div class="row"><input type="number" min="1" value="1" aria-label="Ocorrência"><button class="outline">Localizar</button></div>'
        group.firstChild.textContent = part.name + ' · ' + list.length
        const input = group.querySelector('input')
        input.max = list.length
        group.querySelector('button').onclick = () => {
          if (!input.checkValidity() || !input.value)
            return input.reportValidity()
          const num = input.valueAsNumber
          focus(part, list[num - 1])
          api.toast(
            'Ocorrência ' + num + ' · Faces ' + list[num - 1].join(', '),
          )
        }
        if (key === 'arestasAbertas') {
          const flag = document.createElement('label')
          flag.innerHTML =
            '<input type="checkbox">Aberturas intencionais nesta peça'
          flag.firstChild.checked = accepted.has(part)
          flag.firstChild.onchange = (e) =>
            e.target.checked ? accepted.set(part, true) : accepted.delete(part)
          group.append(flag)
        }
        details.append(group)
      }
      host.append(details)
    }
    if (marker) {
      const b = document.createElement('button')
      b.textContent = 'Limpar destaque'
      b.onclick = () => {
        clear()
        b.remove()
      }
      host.append(b)
    }
  }
  return {
    clear,
    render,
    accepted: () => api.parts.filter((p) => accepted.has(p)).map((o) => o.name),
  }
}
