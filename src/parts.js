import * as T from 'three'
import { bunkerMaterial } from './surface.js'

const cube = new T.BoxGeometry()
const round = new T.CylinderGeometry(0.5, 0.5, 1, 24)
const solid = bunkerMaterial()
const lit = new T.MeshBasicMaterial()
const matrix = new T.Object3D()

// 按可独立运动的部件批量绘制。同一批实例共享材质与几何体。
export class Parts extends T.Group {
  batches = new Map()

  addPart(geometry, x, y, z, w, h, d, color, rotation = 0, glow = false) {
    const key = glow ? lit : geometry
    if (!this.batches.has(key)) this.batches.set(key, [])
    matrix.position.set(x, y, z)
    matrix.scale.set(w, h, d)
    matrix.rotation.set(0, rotation, 0)
    matrix.updateMatrix()
    this.batches.get(key).push([matrix.matrix.clone(), new T.Color(color)])
  }

  box(...args) {
    this.addPart(cube, ...args)
  }
  cylinder(x, y, z, w, h, d, color) {
    this.addPart(round, x, y, z, w, h, d, color)
  }
  light(x, y, z, w, h, d, color) {
    this.addPart(cube, x, y, z, w, h, d, color, 0, true)
  }

  build() {
    for (const [key, parts] of this.batches) {
      const mesh = new T.InstancedMesh(key === lit ? cube : key, key === lit ? lit : solid, parts.length)
      parts.forEach(([m, color], i) => {
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, color)
      })
      mesh.castShadow = mesh.receiveShadow = key !== lit
      this.add(mesh)
    }
    this.batches.clear()
    return this
  }
}

export function align(group, segment) {
  group.position.set(segment.x, 0, segment.z)
  group.rotation.y = -Math.atan2(segment.sin, segment.cos)
  return group
}

export function texture(canvas) {
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// 墙面上的珐琅标识与灯箱
export function sign(parent, text, x, y, z, w, h, color, bg, rotation = 0) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(256, Math.round(w * 410))
  canvas.height = Math.round((canvas.width * h) / w)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = color
  const lines = text.split('\n')
  const lineHeight = canvas.height / lines.length
  ctx.font = 'bold ' + Math.round(lineHeight * 0.72) + 'px Arial, Microsoft YaHei, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  lines.forEach((line, i) =>
    ctx.fillText(line, canvas.width / 2, lineHeight * (i + 0.54), canvas.width * 0.91),
  )
  const panel = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: texture(canvas) }))
  panel.position.set(x, y, z)
  panel.rotation.y = rotation
  parent.add(panel)
}
