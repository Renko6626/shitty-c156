import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Sphere, Vector3 } from 'three'

const sides = 12
const circle = Array.from({ length: sides }, (_, j) => {
  const angle = (j * 2 * Math.PI) / sides
  return [Math.cos(angle), Math.sin(angle)]
})
const center = new Vector3(),
  tangent = new Vector3(),
  side = new Vector3(),
  up = new Vector3()
const normal = new Vector3(),
  offset = new Vector3()

// 色带跟着材料走。收尖处逐渐去掉环向差异，让极点和相邻纬圈连续。
function addDetail(geometry, rings, strand) {
  const { phase, profile: material } = strand
  const count = rings * sides + 2
  const profile = new Float32Array(count)
  const finish = new BufferAttribute(new Float32Array(count * 2), 2)
  const color = new BufferAttribute(new Float32Array(count * 3), 3)
  for (let i = 0; i < count; i++) {
    const ring = Math.floor((i - 1) / sides) + 1
    const t = ring / (rings + 1)
    const angle = ((i - 1) * 2 * Math.PI) / sides
    const band = Math.sin(phase + 18 * t)
    const around = Math.sin(angle + 7 * t) + 0.5 * Math.cos(3 * angle - phase + 13 * t)
    const ends = Math.min(1, Math.min(t, 1 - t) * 8)
    // 松散团块略微撑开轮廓，避免挤压后的截面仍然是光整的椭圆。
    const lump =
      0.041 * Math.sin(phase + ring * 1.36 + 0.7 * Math.cos(angle)) +
      0.039 * Math.sin(2 * angle + phase - 0.42 * ring) +
      0.026 * Math.sin(3 * angle - phase + 0.8 * ring) +
      0.021 * Math.sin(5 * angle + 2.33 * ring)
    const cut = (strand.nodes[0].cut && ring <= 3) || (strand.nodes.at(-1).cut && ring >= rings - 2)
    profile[i] = 1 + (cut ? 1.65 : ends) * lump
    finish.setXY(i, material.moisture, material.type === 3 ? 1 : 0)
    const shade = 0.98 + 0.11 * band + 0.07 * around * ends + lump - 0.17 * (1 - ends)
    color.setXYZ(i, shade * (cut ? 1.42 : 1), shade + 0.018 * band, shade + 0.035 * band)
  }
  geometry.userData.profile = profile
  geometry.setAttribute('color', color)
  geometry.setAttribute('finish', finish)
}

// 每个节点和每段中点各一个截面，两端分别加两个纬圈和极点。
export function createSurface(strand) {
  const rings = 2 * strand.capacity + 3
  const geometry = new BufferGeometry()
  const count = (rings * sides + 2) * 3
  for (const key of ['position', 'normal']) {
    const attribute = new BufferAttribute(new Float32Array(count), 3)
    geometry.setAttribute(key, attribute.setUsage(DynamicDrawUsage))
  }
  addDetail(geometry, rings, strand)
  geometry.setAttribute('grainCoord', new BufferAttribute(new Float32Array(count), 3))
  geometry.setIndex(new BufferAttribute(new Uint16Array(rings * sides * 6), 1).setUsage(DynamicDrawUsage))
  geometry.boundingSphere = new Sphere(strand.origin.clone(), 0)
  updateSurface(geometry, strand)
  return geometry
}

function connect(geometry, rings, strand) {
  const count = rings * sides * 6
  if (geometry.drawRange.count === count) return
  // 原始圆柱坐标随新截面延伸。挤压、弯折和沉降期间不重新投影纹理。
  const rest = geometry.attributes.grainCoord
  const { size, spacing, phase } = strand
  const shift = Math.sin(phase)
  const length = (rings - 5) * spacing * 0.5
  const index = geometry.index.array
  const end = rings * sides + 1
  rest.setXYZ(0, 0, 0, shift - size)
  rest.setXYZ(end, 0, 0, shift + length + size)
  let k = 0
  for (let i = 0; i < rings; i++) {
    const cap = Math.min(0, i - 2) + Math.max(0, i - rings + 3)
    const radius = size * Math.cos((cap * Math.PI) / 6)
    const z =
      shift + Math.min(length, Math.max(0, (i - 2) * spacing * 0.5)) + size * Math.sin((cap * Math.PI) / 6)
    for (let j = 0; j < sides; j++) {
      const a = 1 + i * sides + j
      rest.setXYZ(a, circle[j][0] * radius, circle[j][1] * radius, z)
      const b = 1 + i * sides + ((j + 1) % sides)
      if (!i) {
        index[k++] = 0
        index[k++] = b
        index[k++] = a
      }
      index[k++] = a
      index[k++] = b
      if (i === rings - 1) {
        index[k++] = end
      } else {
        index[k++] = a + sides
        index[k++] = b
        index[k++] = b + sides
        index[k++] = a + sides
      }
    }
  }
  rest.needsUpdate = true
  geometry.index.needsUpdate = true
  geometry.setDrawRange(0, count)
}

export function updateSurface(geometry, strand) {
  const attr = geometry.attributes.position
  const nodes = strand.nodes
  const last = (nodes.length - 1) * 2
  connect(geometry, last + 5, strand)
  const profile = geometry.userData.profile
  side.copy(strand.side)
  let vertex = 0
  let bound = 0
  for (let i = 0; i <= last; i++) {
    const j = Math.floor(i / 2)
    const a = nodes[j],
      b = nodes[Math.min(nodes.length - 1, j + 1)]
    const p = nodes[Math.max(0, j - 1)]
    const mix = i % 2 ? 0.5 : 0
    center.copy(a.position).lerp(b.position, mix)
    tangent.subVectors(b.position, mix ? a.position : p.position)
    if (!mix && i && i < last) {
      center.multiplyScalar(0.75).addScaledVector(p.position, 0.125).addScaledVector(b.position, 0.125)
    }
    if (tangent.lengthSq() < 1e-10) tangent.set(0, -1, 0)
    tangent.normalize()
    // 沿中心线平行移动截面方向，避免在反曲点翻转。
    side.addScaledVector(tangent, -side.dot(tangent))
    if (side.lengthSq() < 1e-8) {
      side.set(Math.abs(tangent.x) < 0.8 ? 1 : 0, 0, Math.abs(tangent.x) < 0.8 ? 0 : 1)
      side.addScaledVector(tangent, -side.dot(tangent))
    }
    side.normalize()
    up.crossVectors(tangent, side)
    normal.copy(a.normal).lerp(b.normal, mix)
    normal.addScaledVector(tangent, -normal.dot(tangent)).normalize()
    const radius = a.radius + (b.radius - a.radius) * mix
    const squash = a.squash + (b.squash - a.squash) * mix
    const width = Math.min(radius / (squash * squash), 1.62 * strand.size)
    bound = Math.max(bound, center.distanceToSquared(strand.origin))
    if (!i) {
      offset.copy(center).addScaledVector(tangent, a.cut ? -radius * 0.33 : -radius)
      attr.setXYZ(vertex++, offset.x, offset.y, offset.z)
    }
    for (let cap = i ? 0 : -2; cap <= (i === last ? 2 : 0); cap++) {
      const scale = Math.cos((cap * Math.PI) / 6)
      const axial = radius * Math.sin((cap * Math.PI) / 6) * (a.cut ? 0.33 : 1)
      for (const [x, y] of circle) {
        offset.copy(side).multiplyScalar(x).addScaledVector(up, y)
        const along = offset.dot(normal)
        offset.multiplyScalar(width).addScaledVector(normal, (radius - width) * along)
        offset
          .multiplyScalar(scale * profile[vertex])
          .addScaledVector(tangent, axial)
          .add(center)
        attr.setXYZ(vertex++, offset.x, offset.y, offset.z)
      }
    }
    if (i === last) {
      offset.copy(center).addScaledVector(tangent, a.cut ? radius * 0.33 : radius)
      attr.setXYZ(vertex++, offset.x, offset.y, offset.z)
    }
  }
  attr.needsUpdate = true
  geometry.computeVertexNormals()
  geometry.boundingSphere.radius = Math.sqrt(bound) + strand.size * 2
}
