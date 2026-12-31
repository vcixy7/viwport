import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { zipSync, strToU8 } from 'fflate'
export async function exportModel(model, ext) {
  // Exclude the display-only centring and up-axis conversion.
  let root = clone(model)
  root.updateMatrixWorld(true)
  let data
  if (ext === 'glb') {
    const { GLTFExporter } =
      await import('three/addons/exporters/GLTFExporter.js')
    data = await new GLTFExporter().parseAsync(root, {
      binary: true,
      onlyVisible: false,
    })
  } else if (ext === 'obj') {
    const { OBJExporter } =
      await import('three/addons/exporters/OBJExporter.js')
    data = new OBJExporter().parse(root)
  } else {
    const { STLExporter } =
      await import('three/addons/exporters/STLExporter.js')
    data = new STLExporter().parse(root, { binary: true })
  }
  return new Blob([data], {
    type:
      ext === 'glb'
        ? 'model/gltf-binary'
        : ext === 'obj'
          ? 'text/plain'
          : 'model/stl',
  })
}
export function serialize(report) {
  return JSON.stringify(
    report,
    (_, n) => (typeof n === 'number' ? Number(n.toPrecision(9)) : n),
    2,
  )
}
export async function bundle(png, report) {
  return new Blob(
    [
      zipSync(
        {
          'prancha.png': new Uint8Array(await png.arrayBuffer()),
          'relatorio.json': strToU8(serialize(report)),
        },
        { level: 1 },
      ),
    ],
    { type: 'application/zip' },
  )
}
