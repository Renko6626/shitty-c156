import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { sign } from '../parts.js'
import { segment } from '../plan.js'

export const iron = 0x33434a,
  dark = 0x202f34,
  sage = 0x72908a,
  yellow = 0xf2a03d
export const oak = 0xd79758,
  leather = 0x9f442c,
  cream = 0xffe8b7,
  porcelain = 0xdee6dc

export const cushion = new RoundedBoxGeometry(1, 1, 1, 2, 0.16)
const blade = new T.SphereGeometry(0.5, 10, 12)
const points = blade.attributes.position
for (let i = 0; i < points.count; i++) {
  const t = points.getY(i) + 0.5
  points.setXYZ(
    i,
    points.getX(i) * (1.06 - t * 0.7),
    1.6 * t - 0.65 * t * t,
    points.getZ(i) * 0.24 + t * t * 0.58,
  )
}
blade.computeVertexNormals()

const axle = new T.CylinderGeometry(0.5, 0.5, 1, 24).rotateZ(Math.PI / 2)
const dial = new T.CylinderGeometry(0.5, 0.5, 1, 24).rotateX(Math.PI / 2)

// 每个房间拥有自己的绘制批次。block 只登记落地物的占地和挡镜头的高度。
export function fixtures(p, obstacles) {
  const label = (...args) => sign(p, ...args)
  const light = p.light.bind(p)
  const wheel = (...args) => p.addPart(axle, ...args)
  const disk = (...args) => p.addPart(dial, ...args)
  const box = p.box.bind(p),
    cyl = p.cylinder.bind(p)
  function block(x, z, w, d, height = 1.07) {
    obstacles.push({ ...segment(x - w / 2, z, x + w / 2, z, d), height })
  }
  function cabinet(x, z, w, d, h = 1, color = sage, height = h) {
    block(x, z, w, d, height)
    box(x, h / 2, z, w, h, d, iron)
    box(x, h, z, w + 0.04, 0.065, d + 0.035, color)
    for (const s of [-1, 1]) {
      box(x, h * 0.51, z + s * d * 0.5, w - 0.065, h * 0.88, 0.036, color)
      box(x, h * 0.8, z + s * (d * 0.5 + 0.03), w * 0.35, 0.055, 0.055, dark)
    }
  }
  function pot(x, y, z, size) {
    cyl(x, y + size * 0.24, z, size * 0.61, size * 0.48, size * 0.61, 0xa95331)
    cyl(x, y + size * 0.46, z, size * 0.68, size * 0.12, size * 0.68, 0xd9824e)
    cyl(x, y + size * 0.53, z, size * 0.59, size * 0.018, size * 0.59, 0x392b20)
    for (let j = 0; j < 19; j++) {
      const angle = j * 2.4 + x,
        t = j / 19
      p.addPart(
        blade,
        x,
        y + size * 0.51,
        z,
        size * (0.27 - 0.08 * t),
        size * (1.04 - 0.67 * t),
        size * (0.08 + 0.75 * t),
        [0x42633b, 0x6e9448, 0x98ac64, 0x395d40][j % 4],
        angle,
      )
    }
  }
  function seat(x, z, w, d, side) {
    block(x, z, w, d)
    const back = z + side * (d / 2 - 0.057)
    if (w < 1) {
      for (const a of [-1, 1]) {
        cyl(x + a * w * 0.39, 0.2, z - side * 0.18, 0.043, 0.4, 0.043, iron)
        cyl(x + a * w * 0.39, 0.45, back, 0.043, 0.9, 0.043, iron)
      }
      box(x, 0.386, z, w - 0.02, 0.065, d - 0.04, iron)
      p.addPart(cushion, x, 0.46, z, w, 0.111, d, leather)
      p.addPart(cushion, x, 0.82, back, w, 0.305, 0.092, 0x873a27)
      for (const a of [-1, 1]) box(x + a * w * 0.39, 0.81, back, 0.037, 0.038, 0.099, 0xb89d6f)
    } else {
      box(x, 0.19, z, w - 0.08, 0.38, d - 0.12, dark)
      box(x, 0.53, back, w, 0.96, 0.111, 0x693e30)
      box(x, 1.026, back, w, 0.039, 0.142, oak)
      const count = Math.round(w / 0.28)
      for (let i = 0; i < count; i++)
        p.addPart(
          cushion,
          x - w / 2 + ((i + 0.5) * w) / count,
          0.746,
          back - side * 0.083,
          w / count - 0.004,
          0.49,
          0.115,
          leather,
        )
      p.addPart(cushion, x, 0.445, z - side * 0.053, w, 0.158, d - 0.087, leather)
    }
  }
  let tableIndex = 0
  function table(x, z, w, d) {
    const style = tableIndex++ % 4
    block(x, z, w, d)
    cyl(x, 0.046, z, 0.54, 0.078, 0.49, iron)
    cyl(x, 0.389, z, 0.103, 0.7, 0.103, dark)
    cyl(x, 0.104, z, 0.148, 0.078, 0.148, 0x916749)
    box(x, 0.752, z, w, 0.084, d, 0x874525)
    box(x, 0.797, z, w + 0.015, 0.052, d + 0.015, oak)
    if (style !== 3) {
      cyl(x - 0.24, 0.845, z - 0.1, 0.19, 0.034, 0.19, cream)
      cyl(x - 0.24, 0.91, z - 0.1, 0.108, 0.105, 0.108, porcelain)
      cyl(x - 0.24, 0.965, z - 0.1, 0.082, 0.008, 0.082, 0x56281a)
    }
    if (style === 0 || style === 2) pot(x + 0.27, 0.83, z + 0.09, 0.23)
    if (style === 1 || style === 3) {
      box(x + 0.16, 0.84, z, 0.32, 0.028, 0.42, 0x364e4e, 0.24)
      box(x + 0.17, 0.861, z, 0.28, 0.016, 0.36, cream, 0.24)
      for (let i = 0; i < 4; i++)
        box(x + 0.15 + i * 0.014, 0.871, z - 0.08 + i * 0.053, 0.17, 0.006, 0.012, 0x977453, 0.24)
    }
  }
  function crate(x, z, y = 0, w = 0.77) {
    if (y === 0) block(x, z, w, w * 0.91, 1.39)
    box(x, y + w * 0.42, z, w, w * 0.84, w * 0.91, 0x786448)
    for (const s of [-1, 1]) {
      box(x + s * w * 0.34, y + w * 0.43, z, 0.075, w * 0.88, w * 0.93, dark)
      box(x, y + w * 0.42, z + s * w * 0.46, w * 0.36, 0.115, 0.022, yellow)
    }
  }

  function bottle(x, y, z, h, color) {
    cyl(x, y + 0.34 * h, z, 0.36 * h, 0.68 * h, 0.36 * h, color)
    cyl(x, y + 0.8 * h, z, 0.17 * h, 0.28 * h, 0.17 * h, color)
    cyl(x, y + 0.955 * h, z, 0.2 * h, 0.09 * h, 0.2 * h, cream)
    cyl(x, y + 0.37 * h, z, 0.369 * h, 0.265 * h, 0.369 * h, 0xd9be89)
  }

  function rack(x, z, w, d, levels) {
    const top = levels.at(-1)
    block(x, z, w, d, top + 0.4)
    for (const side of [-1, 1])
      for (const end of [-1, 1])
        box(x + side * (w / 2 - 0.03), top / 2, z + end * (d / 2 - 0.03), 0.054, top + 0.06, 0.054, iron)
    for (const y of levels) {
      box(x, y - 0.032, z, w, 0.064, d, iron)
      box(x, y - 0.032, z, w + 0.005, 0.022, d + 0.01, yellow)
    }
  }

  return { p, box, cyl, light, wheel, disk, block, label, cabinet, pot, seat, table, crate, bottle, rack }
}
