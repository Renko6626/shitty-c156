import { dark, iron, yellow, sage, cushion } from './fixtures.js'

// 北库的履带运输车，车头朝向卷帘门。
function crawler({ p, box, cyl, wheel, light, label, block, crate }) {
  const x = -1.22,
    z = -6.25
  const hull = 0x777f65,
    rubber = 0x202425,
    window = 0x19313b
  block(x, z, 2.68, 4.42, 2.49)
  box(x, 0.72, z, 2.18, 0.65, 3.88, iron)
  p.addPart(cushion, x, 1.07, z, 2.61, 0.52, 4.18, hull)
  for (const side of [-1, 1]) {
    const a = x + side * 1.03
    box(a, 0.5, z, 0.54, 0.71, 3.41, rubber)
    for (let i = 0; i < 6; i++) {
      const b = z - 1.68 + i * 0.672
      wheel(a, 0.51, b, 0.57, 0.84, 0.84, rubber)
      wheel(a, 0.51, b, 0.59, 0.625, 0.625, hull)
      wheel(a, 0.51, b, 0.612, 0.33, 0.33, iron)
      wheel(a, 0.51, b, 0.632, 0.14, 0.14, yellow)
    }
    for (let j = 0; j < 21; j++) {
      const b = z - 1.72 + j * 0.172
      for (const y of [0.065, 0.941]) box(a, y, b, 0.62, 0.101, 0.127, 0x373a35)
    }
    for (const s of [-1, 1])
      for (let j = 1; j < 8; j++) {
        const t = (Math.PI * j) / 8
        box(a, 0.5 + 0.41 * Math.cos(t), z + s * (1.69 + 0.42 * Math.sin(t)), 0.613, 0.136, 0.141, 0x303331)
      }
    box(a, 1.086, z, 0.66, 0.139, 4.29, 0xb97b29)
    box(a, 1.031, z - 2.17, 0.51, 0.24, 0.09, iron)
    light(a, 1.049, z - 2.219, 0.335, 0.116, 0.022, 0xffebac)
    light(a, 1.014, z + 2.114, 0.31, 0.112, 0.085, 0xe75336)
  }
  // 驾驶室、货架、救援信标
  p.addPart(cushion, x, 1.699, z - 0.8, 2.19, 1.21, 2.26, hull)
  box(x, 2.31, z - 0.79, 2.23, 0.119, 2.23, iron)
  for (const side of [-1, 1]) {
    const a = x + side * 1.085
    box(x + side * 0.49, 1.891, z - 1.93, 0.91, 0.61, 0.035, window)
    box(a, 1.902, z - 0.907, 0.059, 0.596, 1.56, window)
    box(a, 1.916, z - 0.74, 0.081, 0.629, 0.063, iron)
    box(a, 1.486, z - 0.036, 0.12, 0.065, 0.305, dark)
    box(a, 1.475, z - 1.082, 0.055, 0.267, 0.79, iron)
    label(
      'C156   /   01',
      a + side * 0.035,
      1.48,
      z - 1.082,
      0.69,
      0.161,
      '#ebce80',
      '#2b3739',
      (side * Math.PI) / 2,
    )
    cyl(x + side * 0.87, 2.42, z - 0.91, 0.156, 0.102, 0.156, dark)
    cyl(x + side * 0.87, 2.51, z - 0.91, 0.126, 0.106, 0.126, yellow)
    box(x + side * 0.994, 1.522, z + 1.216, 0.085, 0.543, 1.663, iron)
    box(x + side * 0.994, 1.798, z + 1.217, 0.101, 0.062, 1.72, yellow)
  }
  for (const y of [1.275, 1.37, 1.465]) box(x, y, z - 1.982, 1.27, 0.044, 0.059, dark)
  box(x, 0.8, z - 2.153, 1.66, 0.159, 0.14, dark)
  box(x, 1.42, z + 2.024, 2.064, 0.38, 0.096, sage)
  label('C156  /  01', x, 1.41, z + 2.077, 0.94, 0.189, '#fff0bc', '#333a36')
  for (const offset of [-0.47, 0.47]) crate(x + offset, z + 1.152, 1.34, 0.81)
}

export function garage(room) {
  const { box, cabinet, crate, label, light } = room
  crawler(room)
  for (const [x, z] of [
    [-3.47, -1.33],
    [-2.6, -1.33],
    [-3.47, -2.18],
  ])
    crate(x, z)
  crate(-3.47, -1.33, 0.68)
  for (const x of [-1.02, -1.91, -2.8]) cabinet(x, -0.59, 0.84, 0.63, 1.18, 0x6a7976)
  // 竖井盖
  box(0.02, 0.035, -0.6, 0.71, 0.065, 0.71, dark)
  for (let i = 0; i < 8; i++) box(-0.29 + i * 0.088, 0.077, -0.6, 0.047, 0.045, 0.65, 0x647579)

  for (let i = 0; i < 4; i++) {
    box(-3.91, 1.324, -6.55 + i * 0.35, 0.184, 1.84, 0.082, iron)
    box(-3.91, 1.332, -6.55 + i * 0.35, 0.19, 0.38, 0.086, yellow)
  }
  box(-3.96, 1.89, -5.32, 0.24, 0.29, 2.86, dark)
  light(-3.827, 1.889, -5.335, 0.024, 0.085, 2.53, 0xffc478)
  label('车辆整备   /   BAY 01', -3.882, 2.324, -6.2, 2.32, 0.321, '#ffd489', '#24373b', Math.PI / 2)
}
