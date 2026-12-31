import { BufferAttribute, BufferGeometry, Matrix4 } from 'three'
import { MeshBVH } from 'three-mesh-bvh'

export function makeTree(xyz,index) {
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new BufferAttribute(ArrayBuffer.isView(xyz)?xyz:Float64Array.from(xyz),3))
  if(index) geometry.setIndex(new BufferAttribute(ArrayBuffer.isView(index)?index:Uint32Array.from(index),1))
  return new MeshBVH(geometry,{indirect:true,maxLeafSize:4})
}

// Exclude incident faces. Their shared edge or vertex is expected to touch.
export function crossings(xyz,index,welded,valid) {
  const pairs=[]
  if(valid.length<2)return pairs
  const tree=makeTree(xyz,index)
  const corner=i=>welded[index?index[i]:i]
  tree.bvhcast(tree,new Matrix4(),{
    intersectsTriangles(a,b,i,j){
      if(i>=j||!valid[i]||!valid[j]) return false
      for(let k=0;k<3;k++){
        const id=corner(3*i+k)
        if(id===corner(3*j)||id===corner(3*j+1)||id===corner(3*j+2))return false
      }
      if(a.intersectsTriangle(b))pairs.push([i,j])
      return false
    }
  })
  return pairs
}
