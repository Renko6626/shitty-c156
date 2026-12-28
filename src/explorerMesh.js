import * as T from 'three'

// Catmull-Clark on a closed cage. Subdivide the bone weights with the positions.
function subdivide({ points, faces }) {
  const next = points.map(p => p.slice()), quads = [], edges = new Map()
  const sum = points.map(p => new Array(p.length).fill(0))
  const degree = new Uint8Array(points.length)
  for (const face of faces) {
    const center = new Array(points[0].length).fill(0)
    for (const i of face) {
      const p = points[i]
      for (let j = 0; j < p.length; j++) center[j] += p[j] / face.length
    }
    const mid = next.push(center) - 1
    const n = face.length
    const border = face.map((a, i) => {
      const b = face[(i + 1) % n]
      const key = Math.min(a, b) * points.length + Math.max(a, b)
      let edge = edges.get(key)
      if (edge === undefined) {
        const midpoint = points[a].slice()
        for (let j = 0; j < center.length; j++) midpoint[j] = (midpoint[j] + points[b][j]) / 4
        edge = next.push(midpoint) - 1
        edges.set(key, edge)
      }
      for (let j = 0; j < center.length; j++) {
        next[edge][j] += center[j] / 4
        sum[a][j] += center[j] + points[b][j]
      }
      degree[a]++
      return edge
    })
    face.forEach((a, i) => quads.push([a, border[i], mid, border[(i + n - 1) % n]]))
  }
  for (const [i, p] of points.entries()) {
    const n = degree[i]
    for (let j = 0; j < p.length; j++) next[i][j] = p[j] * (1 - 2 / n) + sum[i][j] / (n * n)
  }
  return { points: next, faces: quads }
}

const ring = (count, make) => Array.from({ length: count }, (_, i) => {
  const angle = i * Math.PI * 2 / count
  return make(Math.sin(angle), Math.cos(angle), i)
})

// Dimensions in millimetres. Each ring starts at the front (+Z).
function controlMesh({ bones, pelvis, chest, head, sides }) {
  const points = [], faces = []
  function vertex(x, y, z, bone, target = bone, weight = 0) {
    const p = new Array(3 + bones.length).fill(0)
    p[0] = x
    p[1] = y
    p[2] = z
    p[3 + bone.slot] = 1 - weight
    p[3 + target.slot] += weight
    return points.push(p) - 1
  }
  function strip(bottom, top, side = 1) {
    for (let i = 0; i < bottom.length; i++) {
      const j = (i + 1) % bottom.length
      if (bottom[i] == null || bottom[j] == null || top[i] == null || top[j] == null) continue
      const face = [bottom[i], bottom[j], top[j], top[i]]
      faces.push(side > 0 ? face : face.reverse())
    }
  }
  function cap(loop, side) {
    faces.push(side > 0 ? loop.slice().reverse() : loop)
  }

  // A flatter arc at the hips lets the same contour flow into both thighs.
  const hips = ring(16, (u, v) => vertex(211 * u, 795 - 23 * v ** 12, -20 + 144 * v + 53 * u * u * v, pelvis))
  let last = hips
  function torso(y, width, front, back, bone, target, weight, gap = 0) {
    const row = ring(16, (u, v, i) => {
      if (Math.abs(i % 8 - 4) < gap) return null
      const z = (front + back + (front - back) * v) / 2
      return vertex(width * u, y, z + 33 * u * u * v * (1 - T.MathUtils.smoothstep(y, 822, 908)), bone, target, weight)
    })
    strip(last, row)
    last = row
    return row
  }
  torso(829, 213, 137, -177, pelvis)
  torso(868, 211, 146, -166, pelvis)
  torso(918, 204, 159, -138, pelvis, chest, .08)
  torso(976, 195, 181, -116, pelvis, chest, .3)
  torso(1042, 183, 174, -111, pelvis, chest, .66)
  torso(1120, 177, 135, -121, pelvis, chest, .93)
  const underarm = torso(1184, 179, 135, -132, chest)
  const ribs = torso(1262, 211, 137, -133, chest, chest, 0, 2)
  const shoulder = torso(1350, 179, 100, -104, chest)
  torso(1375, 113, 79, -79, chest)
  torso(1396, 75, 70, -62, chest, head, .28)
  torso(1426, 70, 75, -55, chest, head, .73)
  torso(1433, 83, 138, -65, head)
  torso(1450, 101, 149, -82, head)
  const lobe = torso(1494, 123, 148, -109, head)
  const temple = torso(1536, 130, 147, -125, head, head, 0, 1)
  const earTop = torso(1578, 132, 144, -130, head)
  torso(1625, 137, 145, -127, head)
  torso(1686, 125, 122, -109, head)
  torso(1730, 91, 88, -75, head)
  torso(1749, 48, 49, -36, head)
  cap(torso(1754, 17, 21, -8, head), -1)

  const bridge = [vertex(0, 741, -75, pelvis), vertex(0, 734, -8, pelvis), vertex(0, 734, 51, pelvis)]
  for (const { side, arm, elbow, hand, fingers, thigh, knee, ankle } of sides) {
    // Walk the rim of an opening in three consecutive rings, then extrude it.
    function opening(low, middle, high, center, radius, sign = side) {
      const at = (row, i) => row[(row.length + sign * i) % row.length]
      const loop = [at(middle, center - radius)]
      for (let i = -radius; i <= radius; i++) loop.push(at(high, center + i))
      loop.push(at(middle, center + radius))
      for (let i = radius; i >= -radius; i--) loop.push(at(low, center + i))
      return loop
    }
    function extend(next) {
      strip(next, loop, side)
      loop = next
      return next
    }
    let loop = opening(lobe, temple, earTop, 4, 1)
    for (const [x, z, h, d] of [[130, 1, 40, 26], [142, 4, 46, 26], [149, 13, 45, 24], [150, 17, 32, 16], [138, 9, 25, 12]]) {
      extend(ring(8, (u, v) => vertex(side * (x - v * d * .72 + u * 6), 1533 + u * h, z + v * d * .78 - u * 6, head)))
    }
    cap(loop, side)

    loop = opening(underarm, ribs, shoulder, 4, 2)
    function sleeve(x, y, width, slope, radius, z, bone, target, weight) {
      return extend(ring(12, (u, v) => vertex(side * (x + width * u), y + slope * u, z + radius * v, bone, target, weight)))
    }
    sleeve(200, 1266, 16, 84, 94, 0, chest, arm, .27)
    sleeve(225, 1238, 46, 65, 89, 0, chest, arm, .56)
    sleeve(240, 1192, 65, 23, 78, 0, chest, arm, .86)
    sleeve(249, 1128, 60, 10, 70, 1, arm)
    sleeve(256, 1060, 55, 6, 62, 0, arm, elbow, .06)
    sleeve(261, 1015, 48, 1, 53, -4, arm, elbow, .27)
    sleeve(263, 991, 46, 0, 53, -5, arm, elbow, .56)
    sleeve(265, 965, 49, 0, 54, -3, arm, elbow, .86)
    sleeve(267, 927, 52, 0, 57, 1, elbow)
    sleeve(268, 886, 48, 0, 52, 3, elbow)
    sleeve(268, 808, 33, 0, 39, 3, elbow, hand, .12)
    sleeve(268, 783, 31, 0, 38, 4, elbow, hand, .54)

    const wrist = sleeve(268, 760, 31, 0, 46, 4, elbow, hand, .95)
    const palm = extend(ring(12, (u, v, i) => i ? vertex(side * (268 + 32 * u), 732, 5 + 55 * v, hand) : null))
    const base = sleeve(268, 707, 29, 0, 54, 4, hand)
    loop = opening(base, palm, wrist, 0, 1, 1)
    for (const [x, y, z, r] of [[260, 729, 61, 20], [251, 710, 75, 17], [246, 687, 80, 15], [246, 678, 79, 9]]) {
      extend(ring(8, (u, v) => vertex(side * (x - r * v), y + r * u * .6, z + r * u * .9, hand)))
    }
    cap(loop, side)

    const knuckles = [base[0], ...[28, 4, -20].map(z => vertex(side * 268, 697, z, hand)), base[6]]
    for (const [i, length] of [76, 84, 79, 64].entries()) {
      loop = [knuckles[i], base[1 + i], base[2 + i], knuckles[i + 1], base[10 - i], base[11 - i]]
      for (const [curl, t, r] of [[0, .17, 15], [2, .55, 14], [13, .93, 12], [18, 1, 7]]) {
        extend(ring(6, (u, v) => vertex(
          side * (268 - curl + r * u), 698 - length * t - curl * .4 * u,
          40 - i * 24 + r * v, hand, fingers, T.MathUtils.smoothstep(t, .17, .77),
        )))
      }
      cap(loop, side)
    }

    // The inner leg loops share three points beneath the pelvis.
    loop = [...Array.from({ length: 8 }, (_, i) => hips[((i + 1) * side + 16) % 16]), ...bridge, hips[0]]
    extend(ring(12, (u, v) => vertex(
      side * (103 + 104 * u), 752 + 13 * u, -15 + 130 * v, pelvis, thigh, .44 + .18 * u,
    )))
    sleeve(105, 716, 101, 13, 114, -7, pelvis, thigh, .76)
    sleeve(106, 672, 98, 10, 109, 0, pelvis, thigh, .95)
    sleeve(107, 621, 92, 4, 104, 6, thigh)
    sleeve(107, 544, 82, 2, 90, 11, thigh)
    sleeve(106, 470, 63, 1, 70, 12, thigh, knee, .07)
    sleeve(106, 435, 59, 0, 67, 12, thigh, knee, .27)
    sleeve(106, 409, 59, 0, 67, 11, thigh, knee, .57)
    sleeve(106, 379, 57, 0, 62, 6, thigh, knee, .89)
    sleeve(108, 340, 63, 0, 69, -6, knee)
    sleeve(110, 290, 65, 0, 71, -13, knee)
    sleeve(108, 242, 57, 0, 64, -15, knee)
    sleeve(106, 152, 39, 0, 47, -9, knee, ankle, .04)
    sleeve(106, 110, 39, 0, 49, -7, knee, ankle, .28)
    sleeve(106, 83, 44, 0, 66, 7, knee, ankle, .77)
    for (const [y, width, radius, z] of [[61, 53, 109, 43], [44, 62, 129, 61], [20, 66, 132, 62], [1, 59, 126, 62], [0, 46, 115, 63]]) {
      extend(ring(12, (u, v) => vertex(
        side * (106 + (1 + v) * 7 + width * u * (1 + v * .24)),
        y, z + radius * v + Math.max(0, v) ** 2 * (33 * u * u - 11 * u), ankle,
      )))
    }
    cap(loop, side)
  }
  return { points, faces }
}

export function buildExplorerMesh(rig) {
  const { points, faces } = subdivide(subdivide(controlMesh(rig)))
  const position = new T.BufferAttribute(new Float32Array(3 * points.length), 3)
  const seated = new T.BufferAttribute(new Float32Array(3 * points.length), 3)
  const color = new T.BufferAttribute(new Float32Array(3 * points.length), 3)
  const skinIndex = new T.BufferAttribute(new Uint16Array(4 * points.length), 4)
  const skinWeight = new T.BufferAttribute(new Float32Array(4 * points.length), 4)
  for (const [index, p] of points.entries()) {
    let [x, y, z] = p
    const rear = T.MathUtils.smoothstep(-z, 55, 122)
    x *= 1 - rear * .62 * (1 - T.MathUtils.smoothstep(Math.abs(x), 0, 116)) * Math.exp(-(((y - 800) / 135) ** 2))
    const a = Math.abs(x)
    const bump = (cx, cy, w, h) => Math.exp(-(((a - cx) / w) ** 2 + ((y - cy) / h) ** 2))
    const front = T.MathUtils.smoothstep(z, 45, 110)
    const groove = bump(0, 795, 18, 84)
    const spine = bump(0, 1145, 30, 195)
    const nose = bump(0, 1523, 33, 26)
    const cheek = bump(73, 1521, 31, 23)
    z += front * (41 * nose ** .82 + 11 * bump(0, 1550, 19, 35) + 6 * cheek
      + 8 * bump(78, 1200, 73, 54) + 5 * bump(106, 420, 42, 42))
    z += rear * (26 * groove + 19 * bump(0, 793, 46, 81) - 30 * bump(94, 807, 79, 93)
      + 9 * spine - 8 * bump(82, 1260, 53, 71))
    if (y < 60 && z > 132) {
      const toes = Math.cos((a - 89) * Math.PI / 12)
      const tip = T.MathUtils.smoothstep(z, 132, 185)
      z += tip * (3 + 4 * toes)
      y *= 1 - tip * (.18 - .07 * toes)
    }
    const flush = front * (.49 * nose + .32 * cheek + .15 * bump(105, 415, 44, 45))
      + .36 * bump(153, 1533, 23, 58) + .13 * bump(261, 693, 51, 83) + .12 * bump(264, 993, 46, 45)
    const shade = 1 - rear * (.58 * groove + .06 * spine) - .21 * bump(0, 1400, 81, 45)
    color.setXYZ(index, shade, shade * (1 - flush), shade * (1 - flush * .85))
    position.setXYZ(index, x / 1000, y / 1000, z / 1000)
    // Seated corrective shape. The rear bears weight on the rim, while
    // the back of each bent thigh compresses against the front of the seat.
    const cushion = T.MathUtils.smoothstep(-z, 0, 82) * (1 - T.MathUtils.smoothstep(a, 130, 208))
    const sink = cushion * (.058 * bump(79, 781, 193, 61) + .009 * bump(132, 762, 40, 24))
    const press = cushion * .056 * bump(106, 556, 150, 125)
    seated.setXYZ(index, x / 1000, y / 1000 - sink, z / 1000 + press)
    let offset = 4 * index
    for (let i = 3; i < p.length; i++) {
      if (p[i] <= 0) continue
      skinIndex.array[offset] = i - 3
      skinWeight.array[offset++] = p[i]
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(faces.flatMap(([a, b, c, d]) => [a, b, c, a, c, d]))
  geometry.setAttribute('position', seated)
  geometry.computeVertexNormals()
  geometry.morphAttributes.position = [seated]
  geometry.morphAttributes.normal = [geometry.attributes.normal]
  geometry.deleteAttribute('normal')
  geometry.setAttribute('position', position)
  geometry.setAttribute('color', color)
  geometry.setAttribute('skinIndex', skinIndex)
  geometry.setAttribute('skinWeight', skinWeight)
  geometry.computeVertexNormals()
  return geometry
}
