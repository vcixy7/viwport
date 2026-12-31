import {measureRegions} from './regions'
import { canvas } from './render'
export const N = 768
function pixels(c) {
  return c.getImageData(0, 0, N, N).data
}
function ratio(mask) {
  let left = N,
    right = -1,
    top = N,
    bottom = -1
  for (let i = 0; i < mask.length; i++)
    if (mask[i]) {
      let x = i % N,
        y = Math.floor(i / N)
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  return right < 0
    ? null
    : {
        largura: right - left + 1,
        altura: bottom - top + 1,
        proporcao: (right - left + 1) / (bottom - top + 1),
        tocaBorda:
          left === 0 || top === 0 || right === N - 1 || bottom === N - 1,
      }
}
export function referenceMask(s,reference,method,tolerance){
  const output = canvas(N, N),
    ctx = output.getContext('2d', { willReadFrequently: true })
  s.drawRef(ctx,N,N,reference.img)
  const ref = pixels(ctx),
    img = reference.img
  const width = (N * img.width) / Math.max(img.width, img.height),
    height = (N * img.height) / Math.max(img.width, img.height)
  const x0 = (N - width) / 2,
    y0 = (N - height) / 2
  const corners = []
  for (let x of [x0 + 2, N - x0 - 3])
    for (let y of [y0 + 2, N - y0 - 3])
      corners.push(4 * (Math.floor(y) * N + Math.floor(x)))
  let transparent = corners.some((i) => ref[i + 3] < 128)
  const bg = [0, 1, 2].map(
    (k) => corners.reduce((sum, i) => sum + ref[i + k], 0) / 4,
  )
  if (method === 'Automático')
    method = transparent ? 'Canal alfa' : 'Cor do fundo'
  const a=new Uint8Array(N*N)
  for(let i=0;i<N*N;i++){
    const j=i*4
    let fg = ref[j + 3] >= 128
    if (fg && method === 'Cor do fundo')
      fg =
        (ref[j] - bg[0]) ** 2 +
          (ref[j + 1] - bg[1]) ** 2 +
          (ref[j + 2] - bg[2]) ** 2 >
        tolerance ** 2
    a[i] = fg ? 1 : 0
  }
  if(reference.strokes.length){
    ctx.clearRect(0,0,N,N)
    ctx.lineCap=ctx.lineJoin='round'
    for(const stroke of reference.strokes){
      ctx.lineWidth=stroke.width
      ctx.strokeStyle=stroke.add?'white':'black'
      ctx.beginPath()
      ctx.moveTo(...stroke.points[0])
      for(const point of stroke.points)ctx.lineTo(...point)
      ctx.stroke()
    }
    const paint=pixels(ctx)
    for(let i=0;i<a.length;i++)if(paint[i*4+3]>=128)a[i]=Number(paint[i*4]>127)
  }
  return {mask:a,method}
}
export function compare(s, method, tolerance, reference=s.reference, camera=s.camera, live=true) {
  const {mask:a,method:usedMethod}=referenceMask(s,reference,method,tolerance)
  const output=canvas(N,N),ctx=output.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(s.render(camera,N,N,{mask:true}),0,0)
  const model=pixels(ctx),diff=ctx.createImageData(N,N),b=new Uint8Array(N*N)
  let union = 0,
    common = 0,
    extra = 0,
    missing = 0
  const palette = [
    [0, 0, 0, 0],
    [101, 162, 255, 255],
    [255, 106, 81, 255],
    [96, 212, 177, 255],
  ]
  for (let i = 0; i < N * N; i++) {
    let j = i * 4
    b[i] = model[j + 3] >= 128 ? 1 : 0
    let code = a[i] + 2 * b[i]
    diff.data.set(palette[code], j)
    if (code) union++
    if (code === 3) common++
    if (code === 2) extra++
    if (code === 1) missing++
  }
  ctx.putImageData(diff, 0, 0)
  const refBox = ratio(a),
    modelBox = ratio(b)
  let iou = refBox ? common / union : null
  let deviation =
    refBox && modelBox
      ? Math.abs(modelBox.proporcao / refBox.proporcao - 1)
      : null
  if(live)s.diff = output
  return {
    resolucao: N,
    metodo: usedMethod,
    retoques:reference.strokes.length,
    regioes:measureRegions(a,b,N,reference.regions,
      s.calibration&&camera.isOrthographicCamera&&reference.purpose==='Técnica'
      ? s.calibration.mmPerUnit*(camera.userData.frame??s.frame)/camera.zoom/N:null),
    tolerancia: tolerance,
    referencia: refBox,
    modelo: modelBox,
    intersecao: common,
    uniao: union,
    sobra: extra,
    falta: missing,
    iou,
    desvioProporcao: deviation,
    meta2D:
      iou !== null &&
      iou >= 0.95 &&
      deviation !== null &&
      deviation <= 0.02 &&
      !modelBox.tocaBorda &&
      !refBox.tocaBorda,
  }
}
