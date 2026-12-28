import * as T from 'three'
import { basementY } from './basement.js'
import { Parts, texture } from './parts.js'

const warm = 0xffb568,
  cool = 0xadeaff
const fixtures = [
  // x, z, color, luminous intensity
  [-7.6, 8.9, warm, 13],
  [-3.14, 10.24, 0xffddaa, 10],
  [-6.7, 13.85, warm, 10],
  [-1.85, 14.05, warm, 7],
  [2.5, 8.72, cool, 12],
  [6.5, 9.05, cool, 10],
  [2.43, 11.9, 0xffe8c1, 8],
  [6.2, 13.42, 0xffc988, 15],
  [2.2, 14.45, warm, 8],
  [-3.86, 5.48, cool, 8],
  [-1.3, 5.55, warm, 4],
  [4.01, 5.21, warm, 14],
  [4.7, 1.32, cool, 14],
  [5.79, -3.23, cool, 14],
  [2.15, -2.3, 0xffcb89, 9],
  [5.8, -8.71, warm, 12],
  [6.53, -5.95, cool, 7],
  [-1.49, -7.77, 0xb4e1fa, 19],
  [-1.89, -3.31, warm, 15],
]

function glowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const r = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, '#ffffffa0')
  r.addColorStop(0.18, '#ffffff45')
  r.addColorStop(1, '#ffffff00')
  ctx.fillStyle = r
  ctx.fillRect(0, 0, 128, 128)
  return texture(canvas)
}

export function buildLighting(scene) {
  const roof = new Parts()
  const steel = 0x26353a
  roof.box(-0.75, 3.16, 2.8, 19.6, 0.23, 26.9, 0x48585c)
  for (let i = 0; i < 22; i++) {
    const z = -10.45 + i * 1.25
    roof.box(-0.75, 3.015, z, 19.6, 0.065, 0.063, steel)
  }
  for (let x = -9.2; x < 8.6; x += 2.67) roof.box(x, 3, 2.8, 0.13, 0.105, 26.9, steel)
  // 压型风管、双路管线与检修箍
  for (const [x, z, d] of [
    [-5.15, 11.38, 8.36],
    [1, 10.16, 5.96],
    [6.78, -1.5, 16.41],
    [-2.1, -5.08, 9.9],
  ]) {
    roof.box(x, 2.85, z, 0.41, 0.302, d, 0x626f72)
    roof.box(x + 0.36, 2.86, z, 0.092, 0.1, d, 0x8e442b)
    roof.box(x + 0.48, 2.86, z, 0.078, 0.086, d, 0x324249)
    for (let a = 0.25; a < d - 0.12; a += 1.14) {
      roof.box(x, 2.85, z - d / 2 + a, 0.449, 0.325, 0.058, steel)
      roof.box(x + 0.42, 2.855, z - d / 2 + a, 0.242, 0.14, 0.055, steel)
    }
  }
  const glow = glowTexture()
  for (const [x, z, color] of fixtures) {
    const w = x === -1.3 ? 0.8 : 1.18
    roof.box(x, 2.916, z, w + 0.12, 0.2, 0.34, steel)
    roof.box(x, 2.806, z, w + 0.05, 0.046, 0.28, 0x758483)
    for (const s of [-1, 1])
      roof.light(x, 2.772, z + s * 0.062, w, 0.032, 0.082, color === cool ? 0xd7faff : 0xffe6ba)
    const halo = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color,
        opacity: 0.28,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    halo.position.set(x, 2.733, z)
    halo.scale.set(2.24, 1.02, 1)
    scene.add(halo)
  }
  roof.build()
  roof.traverse((m) => (m.castShadow = false))
  scene.add(roof)

  scene.add(new T.HemisphereLight(0xb8d2e6, 0xa89986, 0.68))
  const key = new T.DirectionalLight(0xffe3bb, 1.14)
  key.position.set(-7, 17, 6)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -18, right: 18, bottom: -18, top: 18, near: 0.5, far: 52 })
  key.shadow.normalBias = 0.018
  key.shadow.bias = -0.00015
  key.shadow.radius = 3
  scene.add(key)
  // 只有人物附近的灯参与逐像素计算，远处保留灯管本身。
  const lamps = Array.from({ length: 7 }, () => new T.PointLight(0, 0, 5.8))
  scene.add(...lamps)
  const sources = fixtures.map(([x, z, color, power]) => ({ x, z, color, power, y: 2.47 }))
  for (const [x, z] of [
    [-2.8, 1.82],
    [-6.3, 1.82],
    [-9.67, 1.82],
    [-9.67, -1.32],
    [-9.67, -4.37],
  ])
    sources.push({ x, z, y: basementY + 2.54, color: cool, power: 12 })
  sources.push({ x: 0.62, y: -0.86, z: 1.82, color: warm, power: 5 })
  return {
    update(pos) {
      for (const f of sources) f.distance = Math.hypot(f.x - pos.x, f.z - pos.z, (f.y - pos.y - 2.12) * 1.6)
      sources.sort((a, b) => a.distance - b.distance)
      lamps.forEach((lamp, i) => {
        const f = sources[i]
        lamp.position.set(f.x, f.y, f.z)
        lamp.color.setHex(f.color)
        lamp.intensity = f.power * Math.min(1, (sources[lamps.length].distance - f.distance) * 0.78)
      })
    },
  }
}
