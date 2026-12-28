import * as T from 'three'
import { segment } from './plan.js'
import { Parts, align, sign } from './parts.js'

const steps = 20,
  tread = 0.2,
  rise = 0.192
const top = 3.55,
  foot = top - steps * tread
export const basementY = -steps * rise
export const stairZ = 1.82
export const lowerOutline = [
  [foot, 0.82],
  [top, 0.82],
  [top, 2.82],
  [foot, 2.82],
  [foot, 4.72],
  [-5.1, 4.72],
  [-5.1, 3.15],
  [-11, 3.15],
  [-11, -5.64],
  [-8.35, -5.64],
  [-8.35, 0.49],
  [-5.1, 0.49],
  [-5.1, -1.08],
  [foot, -1.08],
]
export const lowerWalls = lowerOutline.map(([x, z], i) => {
  const [a, b] = lowerOutline[(i + 1) % lowerOutline.length]
  return segment(x, z, a, b, 0.16)
})
export const rails = [0.82, 2.82].map((z) => segment(0.85, z, top, z, 0.078))

export function onFlight({ x, z }) {
  return x > foot && x < top && Math.abs(z - stairZ) < 1.01
}

// 渲染使用踏步，角色和相机沿踏步棱线连续移动，避免逐级抖动。
export function floorHeight(pos) {
  if (onFlight(pos)) return ((pos.x - top) * rise) / tread
  return pos.y < basementY / 2 ? basementY : 0
}

// 每级朝下楼一侧的上棱，含地上层入口。小物体要同时碰到踏面和立面。
export const stairEdges = Array.from({ length: steps + 1 }, (_, i) => ({
  x: top - i * tread,
  y: i === 0 ? 0 : -(i - 0.5) * rise,
}))

export function lowerRoom(x) {
  return x > foot ? '主楼梯' : x > -5.1 ? '地下楼梯厅' : '连接通道'
}

export function buildBasement(scene) {
  const steel = 0x304249,
    trim = 0xe69933,
    dark = 0x17272c
  const stairs = new Parts()
  for (let i = 0; i < steps; i++) {
    const x = stairEdges[i + 1].x + tread / 2,
      y = stairEdges[i + 1].y
    stairs.box(x, y - rise / 2, stairZ, tread, rise, 2, steel)
    stairs.box(x + 0.07, y + 0.006, stairZ, 0.045, 0.012, 1.88, trim)
    if (i % 4 === 1) stairs.light(x - 0.102, y - 0.089, stairZ, 0.01, 0.028, 0.6, 0xffd290)
  }
  const rail = new T.BoxGeometry(steps * Math.hypot(tread, rise), 0.068, 0.068).rotateZ(
    Math.atan2(rise, tread),
  )
  for (const z of [0.82, 2.82]) {
    for (const x of [1.02, 2.22, 3.48]) stairs.box(x, 0.48, z, 0.061, 0.96, 0.061, steel)
    for (const y of [0.39, 0.96]) stairs.box(2.18, y, z, 2.7, 0.064, 0.07, trim)
    stairs.addPart(
      rail,
      (foot + top) / 2,
      basementY / 2 + 0.85,
      z + Math.sign(stairZ - z) * 0.115,
      1,
      1,
      1,
      trim,
    )
    for (let i = 0; i < steps; i += 3) {
      const x = top - (i + 0.5) * tread,
        y = -(i + 0.5) * rise + 0.85
      stairs.box(x, y - 0.444, z + Math.sign(stairZ - z) * 0.115, 0.033, 0.887, 0.029, dark)
    }
  }
  sign(stairs, 'B1  ↓', 2.2, 0.72, 2.9, 0.83, 0.29, '#ffcc60', '#1a3136')
  scene.add(stairs.build())

  const level = new T.Group()
  level.position.y = basementY
  scene.add(level)
  const p = new Parts()
  const box = p.box.bind(p),
    light = p.light.bind(p)
  for (const b of lowerWalls) {
    const wall = new Parts()
    const w = b.length + 0.16
    wall.box(0, 1.67, 0, w, 3.34, 0.16, 0x6e7878)
    wall.box(0, 0.55, 0, w, 1.1, 0.18, 0x28434b)
    wall.box(0, 1.1, 0, w, 0.086, 0.19, trim)
    wall.box(0, 0.113, 0, w, 0.22, 0.213, dark)
    for (let x = -w / 2 + 0.85; x < w / 2 - 0.15; x += 1.34) wall.box(x, 1.62, 0, 0.03, 3.24, 0.19, steel)
    level.add(align(wall, b).build())
  }
  // 楼梯上半段直接利用地上层板洞，厅和通道另设封闭顶板。
  const zones = [
    [-5.1, foot, -1.08, 4.72],
    [-8.35, -5.1, 0.49, 3.15],
    [-11, -8.35, -5.64, 3.15],
  ]
  for (const [left, right, near, far] of zones) {
    const x = (left + right) / 2,
      z = (near + far) / 2
    box(x, 3.245, z, right - left, 0.185, far - near, 0x39484e)
    for (let i = left; i < right - 0.01; i += 1.02)
      for (let j = near; j < far - 0.01; j += 1.02) {
        const w = Math.min(right - i, 1.02),
          d = Math.min(far - j, 1.02)
        box(i + w / 2, -0.054, j + d / 2, w - 0.011, 0.108, d - 0.011, 0x687679)
      }
    box(x, -0.144, z, right - left, 0.14, far - near, dark)
  }
  // 横梁、导向线和管线沿通道延伸到暂时封闭的尽头。
  box(0.215, 3.245, stairZ, 1.33, 0.185, 2.05, 0x39484e)
  for (let x = -8.05; x < -5.12; x += 1.32) {
    box(x, 2.9, 1.82, 0.16, 0.235, 2.65, steel)
    for (const z of [0.66, 2.98]) box(x, 1.44, z, 0.166, 2.85, 0.141, dark)
  }
  for (let z = -4.82; z < 2.65; z += 1.68) {
    box(-9.67, 2.9, z, 2.64, 0.235, 0.16, steel)
    for (const x of [-10.84, -8.51]) {
      if (x > -9 && z > 0.42) continue
      box(x, 1.44, z, 0.16, 2.85, 0.166, dark)
      light(x, 1.43, z, 0.181, 0.353, 0.178, 0x8af4ed)
    }
  }
  for (const side of [-1, 1]) {
    const color = side === 1 ? 0x905236 : 0x495a61
    box(-6.92, 2.655, 1.82 + side * 1.041, 5.51, 0.152, 0.146, color)
    box(-9.674 + side * 1.04, 2.651, -1.33, 0.147, 0.154, 7.93, color)
    box(-5.801, 0.009, 1.82 + side * 0.799, 7.799, 0.012, 0.061, trim)
    box(-9.674 + side * 0.8, 0.009, -1.465, 0.061, 0.012, 6.55, trim)
  }
  for (const [x, z] of [
    [-2.8, 1.82],
    [-6.3, 1.82],
    [-9.67, 1.82],
    [-9.67, -1.32],
    [-9.67, -4.37],
  ]) {
    box(x, 2.982, z, 1.375, 0.242, 0.328, dark)
    light(x, 2.85, z, 1.2, 0.04, 0.168, 0xc3f8ff)
  }
  box(-9.675, 1.326, -5.478, 2.05, 2.65, 0.131, steel)
  for (let i = 0; i < 15; i++)
    box(-9.675, 0.09 + i * 0.163, -5.396, 1.95, 0.137, 0.074, i === 3 ? trim : dark)
  light(-9.675, 2.536, -5.4, 1.6, 0.066, 0.049, 0xfa8246)
  sign(p, '通道封闭', -9.675, 1.49, -5.34, 1.19, 0.275, '#17242a', '#f1b249')
  sign(p, 'B1', -2.862, 1.803, -0.92, 2.16, 1.382, '#f9c062', '#20393e')
  sign(p, '连接通道  →', -4.978, 1.835, 3.901, 1.269, 0.334, '#f8dfaf', '#21373c', Math.PI / 2)
  sign(p, '↑  地上层', foot - 0.126, 1.77, 3.866, 1.177, 0.372, '#ffd386', '#20393e', -Math.PI / 2)
  sign(p, '←  楼梯厅', -9.62, 1.745, 3.004, 1.441, 0.38, '#f5d6a0', '#20393e', Math.PI)
  level.add(p.build())
  return level
}
