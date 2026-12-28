import * as T from 'three'
import { floorHeight, onFlight, stairEdges } from '../basement.js'

// 环境光占比很高，只投射主灯阴影时，贴地的部分也显得悬空。
// 每个节点投一片柔和暗斑，整批共用一次绘制，沉降后不再更新。
export function createContactShadows(scene) {
  const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const shade = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 offset;
      void main(){
        offset=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 offset;
      void main(){
        float fade=max(0.,1.-dot(offset,offset));
        gl_FragColor=vec4(.065,.032,.015,.29*fade*fade);
      }`,
  })
  const matrix = new T.Matrix4()
  const capacity = 1024
  let batch

  return (strand) => {
    const slots = strand.capacity
    if (!batch || batch.count + slots > capacity) {
      batch = new T.InstancedMesh(plane, shade, capacity)
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      batch.count = 0
      batch.frustumCulled = false
      scene.add(batch)
    }
    const target = batch,
      start = batch.count
    batch.count += slots
    return (part, offset) => {
      for (let i = 0; i < part.capacity; i++) {
        const node = part.nodes[i]
        matrix.makeScale(0, 0, 0)
        if (node) {
          const p = node.position
          const stair = onFlight(p) && stairEdges.find((e) => p.x >= e.x)
          const y = stair ? stair.y : floorHeight(p)
          const fade = 1 - T.MathUtils.smoothstep(p.y - y - node.radius, 0, 0.085)
          const width = node.base * 5.3 * fade
          // 踏面上靠近棱边的投影收窄，避免伸到下一阶上方。
          const xWidth = stair ? Math.min(width, 2 * (p.x - stair.x)) : width
          matrix.makeScale(xWidth, 1, width).setPosition(p.x, y + 0.001, p.z)
        }
        target.setMatrixAt(start + offset + i, matrix)
      }
      target.instanceMatrix.addUpdateRange((start + offset) * 16, part.capacity * 16)
      target.instanceMatrix.needsUpdate = true
    }
  }
}
