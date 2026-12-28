import * as T from 'three'
import { iron, porcelain, dark, cushion } from './fixtures.js'

const rim = new T.TorusGeometry(0.405, 0.095, 8, 36).rotateX(Math.PI / 2)
const bowl = new T.LatheGeometry(
  [
    [0.116, 0],
    [0.102, 0.132],
    [0.126, 0.207],
    [0.193, 0.285],
    [0.197, 0.383],
    [0.152, 0.383],
    [0.132, 0.319],
    [0.064, 0.2],
    [0, 0.185],
  ].map(([r, y]) => new T.Vector2(r, y)),
  32,
)

export const toilets = [-4.39, -3.15].map((x) => ({ x, z: 4.31 }))

export function restroom({ p, block, box, cyl, wheel, cabinet, light, bottle }) {
  for (const { x } of toilets) {
    block(x, 4.23, 0.49, 0.71, 0.84)
    p.addPart(cushion, x, 0.608, 3.988, 0.443, 0.458, 0.199, porcelain)
    cyl(x, 0.851, 3.988, 0.068, 0.023, 0.068, iron)
    p.addPart(bowl, x, 0, 4.31, 1, 1, 1.32, porcelain)
    p.addPart(rim, x, 0.417, 4.31, 0.438, 0.348, 0.56, 0xf2ead6)
    cyl(x, 0.27, 4.31, 0.205, 0.02, 0.238, 0x5b8d91)
    for (const side of [-1, 1]) box(x + side * 0.127, 0.441, 4.063, 0.054, 0.04, 0.074, iron)
    wheel(x + 0.365, 0.694, 4.167, 0.15, 0.147, 0.147, porcelain)
    box(x + 0.489, 0.694, 4.167, 0.112, 0.171, 0.168, iron)
    box(x + 0.367, 0.602, 4.232, 0.142, 0.18, 0.013, porcelain)
  }
  // 折叠的隔间门靠中隔板收起，留下两条通路。
  for (const side of [-1, 1]) {
    const x = -3.81 + side * 0.103
    for (let i = 0; i < 3; i++)
      box(x + side * i * 0.034, 1.163, 4.92, 0.029, 1.989, 0.247, 0x557779, side * (i % 2 ? 0.24 : -0.24))
    block(x + side * 0.031, 4.92, 0.129, 0.247, 2.16)
  }
  cabinet(-2.94, 6.35, 0.47, 1.42, 0.84, porcelain)
  for (const z of [6.06, 6.61]) {
    p.addPart(rim, -2.979, 0.919, z, 0.389, 0.372, 0.448, porcelain)
    cyl(-2.979, 0.881, z, 0.329, 0.014, 0.387, 0x81a3a2)
    cyl(-2.979, 0.895, z, 0.051, 0.023, 0.051, iron)
    cyl(-2.771, 1.031, z, 0.035, 0.347, 0.035, iron)
    box(-2.871, 1.189, z, 0.212, 0.035, 0.035, iron)
  }
  bottle(-2.853, 0.883, 5.754, 0.248, 0x3d8f82)
  box(-2.714, 1.689, 6.398, 0.074, 0.854, 1.273, dark)
  box(-2.758, 1.689, 6.398, 0.022, 0.777, 1.207, 0x90acb3)
  light(-2.767, 2.156, 6.398, 0.056, 0.071, 1.28, 0xc2f3f5)
}
