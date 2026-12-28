import * as T from 'three'
import { Parts, align, sign } from './parts.js'
import { walls, windows, openings, shutters, hatches } from './plan.js'
import { radius, distanceTo } from './motion.js'

const steel = 0x344652,
  edge = 0x1e2e34,
  amber = 0xf39b37
const height = 3.1

function makeWall(b, index) {
  const w = b.length,
    d = b.depth,
    thick = d > 0.2
  const p = new Parts()
  p.box(0, 1.5, 0, w, 3, d, thick ? 0x899697 : 0xb7c5be)
  p.box(0, 0.53, 0, w, 1.04, d + 0.018, thick ? 0x466769 : 0x628384)
  p.box(0, 0.12, 0, w, 0.22, d + 0.05, edge)
  p.box(0, 1.06, 0, w, 0.055, d + 0.033, thick ? 0xe5a143 : steel)
  p.box(0, 2.81, 0, w, 0.22, d + 0.04, steel)
  p.box(0, height - 0.05, 0, w, 0.1, d + 0.075, edge)
  p.box(0, height + 0.006, 0, w - 0.03, 0.012, d * 0.66, 0x435359)
  const panels = Math.ceil(w / 1.65)
  for (let i = 0; i < panels; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / panels
    if (i) p.box(x - w / panels / 2, 1.45, 0, 0.027, 2.8, d + 0.05, steel)
    if (thick && w / panels > 1) {
      for (const k of [-1, 1]) {
        const a = x + k * ((w / panels) * 0.5 - 0.09)
        p.box(a, 2.45, 0, 0.055, 0.055, d + 0.02, 0x52615f)
        p.box(a, 1.31, 0, 0.055, 0.055, d + 0.02, 0x52615f)
      }
      if ((i + index) % 3 === 1) {
        p.box(x, 2.55, 0, 1, 0.18, d + 0.14, edge)
        p.light(x, 2.55, 0, 0.86, 0.081, d + 0.152, 0xfff2c0)
      }
    }
  }
  if (thick && w > 2.1) {
    for (const x of [-1, 1]) {
      p.box(x * (w / 2 - 0.102), 1.53, 0, 0.18, 3.06, d + 0.098, steel)
      p.box(x * (w / 2 - 0.102), height + 0.018, 0, 0.19, 0.035, d + 0.092, 0x627074)
      p.box(x * (w / 2 - 0.102), 0.87, 0, 0.182, 0.14, d + 0.106, amber)
    }
  }
  if (thick && w > 3) {
    for (const side of [-1, 1]) {
      const z = side * (d / 2 + 0.07)
      p.box(0, 2.88, z, w, 0.078, 0.082, 0x9a5437)
      p.box(0, 2.76, z, w, 0.047, 0.049, 0x151f29)
      for (let j = 0; j < panels; j++) {
        const x = ((j + 0.5) * w) / panels - w / 2
        p.box(x, 2.83, z, 0.086, 0.23, 0.117, 0x657a7b)
      }
    }
  }
  if (b.z === 6.98 && b.x < -6) {
    p.box(0, 1.92, 0.27, 3.62, 0.65, 0.11, edge)
    p.light(0, 1.92, 0.33, 3.54, 0.58, 0.012, 0xffad51)
    sign(p, 'C156   /   COFFEE', 0, 1.92, 0.34, 3.49, 0.53, '#ffcf87', '#253a39')
  }
  if (b.z === 6.98 && b.x > 4.1)
    sign(p, '01   /   COMMONS', 0, 1.77, 0.23, 2.42, 0.42, '#ffda8b', '#2a3a3e')
  if (b.z === 10.75) sign(p, '02   /   SERVICE', 0, 1.86, 0.23, 2.35, 0.42, '#ffcf87', '#263a39')
  if (b.z === -10.24 && b.x > 6) sign(p, 'C156', 0, 1.87, 0.213, 1.62, 0.55, '#ffcf87', '#162928')
  return p
}

function makeWindow(b) {
  const p = new Parts(),
    w = b.length
  p.box(0, 0.47, 0, w, 0.94, 0.39, 0x557578)
  p.box(0, 0.935, 0, w, 0.11, 0.5, edge)
  p.box(0, 2.84, 0, w, 0.48, 0.42, steel)
  p.box(0, 3.055, 0, w, 0.09, 0.475, edge)
  const n = Math.ceil(w / 1.1)
  for (let i = 0; i <= n; i++) p.box(-w / 2 + (i * w) / n, 1.77, 0, 0.065, 1.72, 0.22, edge)
  p.box(0, 2.31, 0, w, 0.065, 0.14, steel)
  p.light(0, 2.605, 0, w, 0.045, 0.32, 0x9df9ff)
  // 外侧遮光百叶和内侧玻璃分开，侧视时能看出窗洞进深。
  const outside = b.x < 0 ? 1 : -1
  for (let i = 0; i < 10; i++) p.box(0, 1.05 + i * 0.16, outside * 0.156, w, 0.068, 0.066, steel)
  p.light(0, 1.78, outside * 0.222, w, 1.63, 0.01, 0x96b8bb)
  const glass = new T.Mesh(
    new T.BoxGeometry(w, 1.65, 0.04),
    new T.MeshStandardMaterial({
      color: 0x60c8de,
      transparent: true,
      opacity: 0.45,
      roughness: 0.19,
      depthWrite: false,
    }),
  )
  glass.position.y = 1.78
  p.add(glass)
  return p
}

function frame(b, armored = false) {
  const p = new Parts(),
    w = b.length,
    d = b.depth + 0.08
  for (const s of [-1, 1]) {
    p.box(s * (w / 2 - 0.028), 1.2, 0, 0.056, 2.4, d, steel)
    p.box(s * (w / 2 - 0.03), 0.3, 0, 0.076, 0.6, d + 0.04, edge)
    p.light(s * (w / 2 - 0.03), 1.53, 0, 0.06, 0.32, d + 0.02, armored ? 0xff9433 : 0x86fff3)
  }
  p.box(0, 2.49, 0, w, 0.2, d, edge)
  p.box(0, 2.85, 0, w, 0.5, b.depth, steel)
  p.box(0, 3.06, 0, w, 0.08, d, edge)
  p.light(0, 2.49, 0, w * 0.53, 0.057, d + 0.02, armored ? 0xffbd63 : 0x90ffed)
  if (b.z === 7.13) sign(p, 'WC', 0, 2.49, 0.137, 0.55, 0.165, '#d5fff6', '#234745')
  return p
}

function rollingDoor(b) {
  const p = frame(b, true)
  p.box(0, 1.2, 0, b.length, 2.4, 0.15, edge)
  for (let j = 0; j < 14; j++)
    p.box(0, j * 0.17 + 0.09, 0, b.length - 0.12, 0.155, 0.19, j === 3 ? amber : 0x60777a)
  p.box(0, 0.065, 0, b.length, 0.13, 0.25, edge)
  return p
}

function blastDoor(b, locked) {
  const p = frame(b, true),
    w = b.length
  const panel = new Parts()
  panel.box(0, 1.2, 0, w - 0.08, 2.4, 0.2, edge)
  for (const s of [-1, 1]) {
    panel.box(s * w * 0.222, 1.2, 0, w * 0.41, 2.24, 0.228, 0x667373)
    panel.box(s * w * 0.32, 1.2, 0, 0.055, 2.21, 0.26, steel)
    panel.box(0, 0.65 * s + 1.2, 0, w - 0.1, 0.115, 0.25, amber)
  }
  panel.box(0, 1.23, 0, w - 0.08, 0.35, 0.263, steel)
  panel.light(0, 1.23, 0, 0.26, 0.062, 0.27, locked ? 0xff5737 : 0xffca69)
  for (const s of [-1, 1]) {
    const side = s === 1 ? 0 : Math.PI
    sign(
      panel,
      locked ? '外门锁定' : '防护门  /  D-01',
      0,
      1.61,
      s * 0.138,
      0.68,
      0.135,
      '#ffce81',
      '#2b3636',
      side,
    )
    for (const x of [-1, 1]) {
      panel.box(x * w * 0.32, 1.15, s * 0.17, 0.043, 0.32, 0.042, edge)
      for (const y of [0.98, 1.32]) panel.box(x * w * 0.32, y, s * 0.149, 0.056, 0.048, 0.089, steel)
    }
  }
  p.add(panel.build())
  return { p, panel }
}

export function buildStructure(scene) {
  function place(b, p) {
    align(p, b).build()
    scene.add(p)
  }
  walls.forEach((b, i) => place(b, makeWall(b, i)))
  windows.forEach((b) => place(b, makeWindow(b)))
  shutters.forEach((b) => place(b, rollingDoor(b)))
  openings.forEach((b) => place(b, frame(b)))

  const doors = hatches.map((spec, i) => {
    const b = { ...spec, open: false }
    const { p, panel } = blastDoor(b, i === 1)
    place(b, p)
    return { b, panel, locked: i === 1, progress: 0, target: 0 }
  })
  const obstacles = [...walls, ...windows, ...shutters, ...doors.map((d) => d.b)]
  const nearby = (pos) => doors.find((d) => distanceTo(pos, d.b) < 1.42)
  function prompt(pos) {
    const door = nearby(pos)
    if (!door) return ''
    if (door.locked) return '外门已锁定'
    if (door.target && distanceTo(pos, door.b) < radius + 0.04) return '请先离开门口'
    return door.target ? '关闭防护门' : '打开防护门'
  }
  function interact(pos) {
    const d = nearby(pos)
    if (!d || d.locked || (d.target && distanceTo(pos, d.b) < radius + 0.04)) return
    d.target = 1 - d.target
    if (!d.target) d.b.open = false
  }
  function update(dt) {
    for (const d of doors) {
      if (d.progress === d.target) continue
      d.progress = T.MathUtils.clamp(d.progress + (d.target ? 1 : -1) * dt * 1.85, 0, 1)
      d.panel.position.x = -d.b.length * d.progress
      d.b.open = d.progress === 1
    }
  }
  return { obstacles, update, prompt, interact }
}
