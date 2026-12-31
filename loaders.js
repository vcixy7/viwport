import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
export async function readModel(files) {
  const main = files.find((f) => /\.(glb|gltf|obj|stl|fbx)$/i.test(f.name))
  if (!main) throw Error('Selecione um GLB, GLTF, OBJ, STL ou FBX.')
  const urls = new Map(files.map((f) => [f.name, URL.createObjectURL(f)]))
  const manager = new T.LoadingManager()
  manager.setURLModifier((path) => {
    if (/^(data|blob):/.test(path)) return path
    let key = decodeURIComponent(path.split(/[\\/]/).pop())
    if (!urls.has(key)) throw Error('Inclua também o arquivo ' + key)
    return urls.get(key)
  })
  let model,
    missing = false
  manager.onError = () => (missing = true)
  try {
    let ext = main.name.toLowerCase().split('.').pop()
    let buffer = await main.arrayBuffer()
    if (ext === 'glb' || ext === 'gltf')
      model = (
        await new GLTFLoader(manager)
          .setMeshoptDecoder(MeshoptDecoder)
          .parseAsync(buffer, '')
      ).scene
    if (ext === 'fbx') model = new FBXLoader(manager).parse(buffer, '')
    if (ext === 'obj') {
      let loader = new OBJLoader(manager),
        mtl = files.find((f) => /\.mtl$/i.test(f.name))
      if (mtl)
        loader.setMaterials(new MTLLoader(manager).parse(await mtl.text(), ''))
      model = loader.parse(new TextDecoder().decode(buffer))
    }
    if (ext === 'stl') {
      let geo = new STLLoader(manager).parse(buffer)
      model = new T.Mesh(
        geo,
        new T.MeshStandardMaterial({ color: 0xd5d8e0, side: T.DoubleSide }),
      )
    }
    let count = 0
    model.traverse((o) => {
      if (o.isMesh && o.geometry.attributes.position?.count) count++
    })
    if (
      !count ||
      !Number.isFinite(
        new T.Box3().setFromObject(model).getSize(new T.Vector3()).length(),
      )
    )
      throw Error('Geometria inválida.')
    return { model, name: main.name, missing }
  } finally {
    setTimeout(() => urls.forEach((u) => URL.revokeObjectURL(u)), 30000)
  }
}
