import * as T from 'three'
import { texture } from './parts.js'

import { outline } from './plan.js'

function paintFloor(obstacles) {
  const canvas = document.createElement('canvas')
  const px = 96
  canvas.width = 20 * px
  canvas.height = 27 * px
  const g = canvas.getContext('2d')
  g.scale(px, px)
  g.translate(11, 11)
  let seed = 156
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  function rect(x, z, w, d, c) {
    g.fillStyle = c
    g.fillRect(x, z, w, d)
  }
  function tiles(x, z, w, d, s, t, colors, wood = false) {
    g.save()
    g.beginPath()
    g.rect(x, z, w, d)
    g.clip()
    rect(x, z, w, d, wood ? '#51392c' : '#39484b')
    for (let j = 0; j < d / t; j++) {
      for (let i = wood ? -random() : 0; i < w / s; i++) {
        const a = x + s * i,
          b = z + t * j
        rect(a, b, s - 0.014, t - 0.014, colors[Math.floor(random() * colors.length)])
        rect(a, b, s - 0.02, 0.012, '#ffffff3d')
        if (wood) {
          for (let k = 0; k < 11; k++)
            rect(a + random() * s * 0.7, b + random() * t, s * random() * 0.3, 0.01, '#43200d24')
        } else if (s > 1) {
          for (const dx of [0.055, s - 0.075])
            for (const dz of [0.055, t - 0.075]) rect(a + dx, b + dz, 0.027, 0.027, '#304346')
        }
      }
    }
    g.restore()
  }
  function stencil(x, z, text, size, angle = 0) {
    g.save()
    g.translate(x, z)
    g.rotate(angle)
    g.textAlign = 'center'
    g.font = '900 ' + Math.round(size * 100) + 'px Arial, sans-serif'
    g.scale(0.01, 0.01)
    g.fillStyle = '#f8edcbad'
    g.fillText(text, 0, 0)
    g.restore()
  }
  function stripes(x, z, w) {
    rect(x, z, w, 0.18, '#333d3e')
    for (let i = 0; i < w - 0.17; i += 0.26) {
      g.fillStyle = '#edb147'
      g.beginPath()
      g.moveTo(x + i, z)
      g.lineTo(x + i + 0.12, z)
      g.lineTo(x + i + 0.2, z + 0.18)
      g.lineTo(x + i + 0.08, z + 0.18)
      g.fill()
    }
  }
  const deck = ['#7b8987', '#828e8c', '#778584', '#758380']
  const ceramic = ['#acb9b0', '#b7c0b9', '#adbbb7', '#c1c9be']
  tiles(-11, -11, 20, 27, 1.25, 1.25, deck)
  tiles(-5.2, 3.6, 2.6, 3.5, 0.34, 0.34, ceramic)
  tiles(2.8, -6.87, 5.8, 1.82, 0.34, 0.34, ceramic)
  tiles(0.5, 6.98, 8.1, 6.28, 0.52, 0.52, ceramic)
  tiles(4.7, 10.75, 4, 5.2, 1, 1, deck)
  tiles(
    -10.2,
    6.98,
    10.65,
    9,
    1.68,
    0.235,
    ['#ab7955', '#b27e58', '#b88761', '#bd8f64', '#a37655', '#ae805f'],
    true,
  )
  // 咖啡厅入口地垫，车库泊位线及门前警戒带
  rect(-2.9, 14.38, 2.29, 1.3, '#2c413f')
  for (let i = 0; i < 13; i++) rect(-2.83, 14.45 + i * 0.09, 2.15, 0.028, '#556864')
  stencil(-1.76, 15.18, 'C 1 5 6', 0.33)
  for (const [x, z, w, d] of [
    [-3.65, -9.95, 4.46, 7.53],
    [5.22, 11.48, 2.94, 3.84],
  ]) {
    for (const a of [x, x + w]) rect(a, z, 0.058, d, '#f0bb54')
    rect(x, z, w, 0.058, '#f0bb54')
    rect(x, z + d, w, 0.058, '#f0bb54')
  }
  stencil(-1.38, -6.02, '01', 1.6)
  stencil(6.66, 14.1, '02', 1.1)
  stencil(5.12, 1.85, 'C156', 0.78)
  stripes(-3.88, -9.88, 4.98)
  stripes(2.78, 6.48, 1.38)
  stripes(2.78, 7.32, 1.38)
  stripes(4.15, -9.83, 2.04)
  stripes(5, 15.24, 3.25)
  for (let i = 0; i < 55000; i++) {
    rect(
      random() * 20 - 11,
      random() * 27 - 11,
      random() * 0.036,
      0.015,
      random() > 0.4 ? '#2c221c24' : '#fffbe127',
    )
  }
  // 烘焙接触阴影。开合门不在这里留下永久阴影。
  for (const b of obstacles) {
    if ('open' in b) continue
    g.save()
    g.translate(b.x, b.z)
    g.rotate(Math.atan2(b.sin, b.cos))
    for (let i = 1; i <= 9; i++) {
      const offset = 0.004 * i * i
      rect(
        -b.length / 2 - offset,
        -b.depth / 2 - offset,
        b.length + 2 * offset,
        b.depth + 2 * offset,
        '#1a17130d',
      )
    }
    g.restore()
  }
  return texture(canvas)
}

export function buildFloor(scene, obstacles) {
  const shape = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z)))
  // 主楼梯向下延伸，洞口实切，避免穿过地面。
  shape.holes.push(
    new T.Path(
      [
        [0.88, 0.82],
        [3.55, 0.82],
        [3.55, 2.82],
        [0.88, 2.82],
      ].map(([x, z]) => new T.Vector2(x, -z)),
    ),
  )
  const slab = new T.Mesh(
    new T.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false }),
    new T.MeshStandardMaterial({ color: 0x25323b }),
  )
  slab.rotation.x = -Math.PI / 2
  slab.position.y = -0.51
  slab.castShadow = true
  scene.add(slab)
  const geo = new T.ShapeGeometry(shape)
  const { position, uv } = geo.attributes
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, (position.getX(i) + 11) / 20, (position.getY(i) + 16) / 27)
  const floor = new T.Mesh(geo, new T.MeshStandardMaterial({ map: paintFloor(obstacles), roughness: 0.72 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)
}
