// Squared Euclidean distance transform. Each row/column is the lower
// envelope of parabolas centred on its samples (Felzenszwalb & Huttenlocher).
function distanceField(mask, n) {
  const field = new Float64Array(n * n)
  const values = new Float64Array(n),
    sites = new Int32Array(n),
    bounds = new Float64Array(n + 1)
  function scan(start, step) {
    let k = 0
    sites[0] = 0
    bounds[0] = -Infinity
    bounds[1] = Infinity
    values[0] = field[start]
    for (let x = 1; x < n; x++) {
      values[x] = field[start + x * step]
      let split
      do {
        const q = sites[k]
        split = (values[x] + x * x - values[q] - q * q) / (2 * (x - q))
        if (split > bounds[k]) break
        k--
      } while (k >= 0)
      sites[++k] = x
      bounds[k] = split
      bounds[k + 1] = Infinity
    }
    k = 0
    for (let x = 0; x < n; x++) {
      while (bounds[k + 1] < x) k++
      const q = sites[k]
      field[start + x * step] = (x - q) ** 2 + values[q]
    }
  }
  let edges = 0
  for (let i = 0; i < mask.length; i++) {
    const border =
      mask[i] &&
      (!(i % n) ||
        i % n === n - 1 ||
        !mask[i - 1] ||
        !mask[i + 1] ||
        !mask[i + n] ||
        !mask[i - n])
    field[i] = border ? 0 : 4 * n * n
    if (border) edges++
  }
  if (edges === 0) return null
  for (let i = 0; i < n; i++) scan(i * n, 1)
  for (let i = 0; i < n; i++) scan(i, n)
  return field
}
function section(mask, n, [x, y, u, v]) {
  const length = Math.hypot(u - x, v - y)
  if (!length) return 0
  const steps = Math.ceil(length * 2)
  let count = 0
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps
    const index = Math.round(y + t * (v - y)) * n + Math.round(x + t * (u - x))
    count += mask[index]
  }
  return (count * length) / steps
}

export function measureRegions(a, b, n, regions, mmPerPixel) {
  if (!regions.length) return []
  const hasArea = regions.some((r) => r.tipo === 'área')
  const left = hasArea && distanceField(a, n),
    right = hasArea && distanceField(b, n)
  return regions.map((region) => {
    const { pontos } = region
    if (region.tipo === 'seção') {
      const ref = section(a, n, pontos),
        model = section(b, n, pontos)
      return {
        ...region,
        referenciaPx: ref,
        modeloPx: model,
        desvioPx: model - ref,
        desvioMm: mmPerPixel ? (model - ref) * mmPerPixel : null,
      }
    }
    const [x, y, u, v] = pontos
    let union = 0,
      common = 0,
      extra = 0,
      missing = 0,
      count = 0,
      total = 0,
      max = 0
    for (let j = Math.min(y, v); j <= Math.max(y, v); j++)
      for (let i = Math.min(x, u); i <= Math.max(x, u); i++) {
        const k = j * n + i
        if (a[k] || b[k]) union++
        if (a[k] && b[k]) common++
        else if (a[k]) missing++
        else if (b[k]) extra++
        if (left && right && (left[k] === 0 || right[k] === 0)) {
          const d = Math.sqrt(Math.max(left[k], right[k]))
          total += d
          max = Math.max(max, d)
          count += Number(left[k] === 0) + Number(right[k] === 0)
        }
      }
    return {
      ...region,
      iou: union ? common / union : null,
      sobra: extra,
      falta: missing,
      contornoMedioPx: count ? total / count : null,
      contornoMaxPx: count ? max : null,
      contornoMaxMm: count && mmPerPixel ? max * mmPerPixel : null,
    }
  })
}
