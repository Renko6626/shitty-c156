import { Box3, Vector3 } from 'three'
import { basementY, floorHeight, lowerWalls, stairEdges, stairZ } from '../basement.js'
import { distanceTo } from '../motion.js'

const cell = 0.22
const bin = (value) => Math.floor(value / cell)
const key = (x, y, z) => (x * 256 + z) * 128 + y

// 每两节之间按变半径胶囊接触。活跃链读取实时位置，冻结后只保留线段。
function segmentContact(point, radius, a, b, normal, depth) {
  const dx = b.position.x - a.position.x,
    dy = b.position.y - a.position.y,
    dz = b.position.z - a.position.z
  const x = point.x - a.position.x,
    y = point.y - a.position.y,
    z = point.z - a.position.z
  const t = Math.max(0, Math.min(1, (x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz + 1e-10)))
  const u = x - t * dx,
    v = y - t * dy,
    w = z - t * dz
  const r = radius + 0.95 * (a.radius + t * (b.radius - a.radius))
  const d2 = u * u + v * v + w * w
  if (r <= depth || d2 >= (r - depth) ** 2) return depth
  const d = Math.sqrt(d2)
  if (d < 1e-6) normal.set(0, 1, 0)
  else normal.set(u / d, v / d, w / d)
  return r - d
}

function solidContact(point, radius, b, normal, depth) {
  if (b.open) return depth
  const dx = point.x - b.x,
    dz = point.z - b.z
  const x = dx * b.cos + dz * b.sin,
    z = dz * b.cos - dx * b.sin
  const a = Math.abs(x) - b.length / 2,
    c = Math.abs(z) - b.depth / 2
  if (a >= radius - depth || c >= radius - depth) return depth
  // 新节点有时恰好从家具边缘内部生成，沿最近的侧面推出。
  const u = (Math.sign(x) || 1) * Math.max(0, a),
    v = (Math.sign(z) || 1) * Math.max(0, c)
  const d = Math.hypot(u, v)
  if (d > 0) {
    if (radius - d <= depth) return depth
    normal.set((u * b.cos - v * b.sin) / d, 0, (v * b.cos + u * b.sin) / d)
    return radius - d
  }
  if (a > c) normal.set(b.cos, 0, b.sin).multiplyScalar(Math.sign(x) || 1)
  else normal.set(-b.sin, 0, b.cos).multiplyScalar(Math.sign(z) || 1)
  return radius - Math.max(a, c)
}

function floorContact(p, r, normal) {
  normal.set(0, 1, 0)
  if (Math.abs(p.z - stairZ) > 1.01 || p.x < stairEdges.at(-1).x - r || p.x > stairEdges[0].x + r)
    return Math.max(0, floorHeight(p) + r - p.y)
  let depth = Math.max(0, basementY + r - p.y)
  // 到台阶棱线的最近点。在立面上向下楼方向挤出，避免高度突变把整条链弹起。
  for (const edge of stairEdges) {
    const dx = edge.x - p.x,
      dy = p.y - edge.y
    if (dx >= r) continue
    if (dy >= r) break
    const x = Math.max(0, dx),
      y = Math.max(0, dy)
    const d = x || y ? Math.sqrt(x * x + y * y) : Math.max(dx, dy)
    if (r - d <= depth) continue
    depth = r - d
    if (d > 0) normal.set(-x / d, y / d, 0)
    else if (dx > dy) normal.set(-1, 0, 0)
    else normal.set(0, 1, 0)
  }
  return depth
}

function bowlContact(origin) {
  // 单独检测座圈内壁和水面，不能直接使用供人物行走的整座阻挡盒。
  return (p, r, normal) => {
    const u = p.x - origin.x,
      v = (p.z - origin.z - 0.024) / 1.32
    const d = Math.hypot(u, v)
    const bottom = 0.278 + r - p.y
    const wall = d + r - 0.137
    if (wall > 0 && wall > bottom) {
      normal.set(-u, 0, -v / 1.32).normalize()
      return wall
    }
    normal.set(0, 1, 0)
    return Math.max(0, bottom)
  }
}

export class ContactField {
  constructor(obstacles) {
    this.obstacles = obstacles
    this.frozen = new Map()
    this.live = new Map()
  }

  freeze(entry) {
    const { strand } = entry
    this.live.delete(strand)
    const { nodes } = strand
    entry.groups = []
    // 每三段共用一个紧包围盒，在密集堆里排除大多数无关的接触测试。
    for (let start = 0; start < Math.max(1, nodes.length - 1); start += 3) {
      const end = Math.min(start + 3, nodes.length - 1)
      const box = new Box3()
      let radius = 0
      for (let i = start; i <= end; i++) {
        box.expandByPoint(nodes[i].position)
        radius = Math.max(radius, nodes[i].radius)
      }
      const { min, max } = box.expandByScalar(radius)
      const item = { nodes, start, end, min, max, entry, keys: [] }
      entry.groups.push(item)
      // 再留出查询节点的半径，查找时只需访问当前格。
      const pad = 0.08
      for (let x = bin(min.x - pad); x <= bin(max.x + pad); x++)
        for (let y = bin(min.y - pad); y <= bin(max.y + pad); y++)
          for (let z = bin(min.z - pad); z <= bin(max.z + pad); z++) {
            const id = key(x, y, z)
            if (!this.frozen.has(id)) this.frozen.set(id, new Set())
            this.frozen.get(id).add(item)
            item.keys.push(id)
          }
    }
  }

  thaw(entry) {
    for (const group of entry.groups)
      for (const id of group.keys) {
        const cell = this.frozen.get(id)
        cell.delete(group)
        if (!cell.size) this.frozen.delete(id)
      }
    entry.groups = null
  }

  // 格子已留出脚掌半径，扫描上帧至本帧经过的格子，跑步时也不会漏过小颗粒。
  nearFeet(feet) {
    const candidates = new Set()
    for (const { from, to } of feet) {
      for (let x = bin(Math.min(from.x, to.x)); x <= bin(Math.max(from.x, to.x)); x++)
        for (let y = bin(Math.min(from.y, to.y)); y <= bin(Math.max(from.y, to.y)); y++)
          for (let z = bin(Math.min(from.z, to.z)); z <= bin(Math.max(from.z, to.z)); z++) {
            const groups = this.frozen.get(key(x, y, z))
            if (groups) for (const group of groups) candidates.add(group.entry)
          }
    }
    return candidates
  }

  contactFor(origin, seat, seed) {
    const bowl = seat ? bowlContact(origin) : null
    const floor = origin.y < basementY / 2 ? basementY : 0
    const center = origin.clone()
    let nearby = seat
      ? []
      : (floor === 0 ? this.obstacles : lowerWalls).filter((b) => distanceTo(origin, b) < 2)
    const contact = (point, radius, normal) => {
      if (center.distanceToSquared(point) > 1.6 ** 2) {
        center.copy(point)
        nearby = (point.y < basementY / 2 ? lowerWalls : this.obstacles).filter(
          (b) => distanceTo(center, b) < 2,
        )
      }
      let depth = bowl ? bowl(point, radius, normal) : floorContact(point, radius, normal)
      for (const b of nearby) depth = solidContact(point, radius, b, normal, depth)
      const cells = !seat && this.frozen.get(key(bin(point.x), bin(point.y), bin(point.z)))
      if (cells)
        for (const group of cells) {
          const { min, max, nodes, start, end } = group
          const margin = radius - depth
          if (
            point.y > max.y + margin ||
            point.y < min.y - margin ||
            point.x > max.x + margin ||
            point.x < min.x - margin ||
            point.z > max.z + margin ||
            point.z < min.z - margin
          )
            continue
          if (start === end)
            depth = segmentContact(point, radius, nodes[start], nodes[start], normal, depth)
          for (let i = start; i < end; i++)
            depth = segmentContact(point, radius, nodes[i], nodes[i + 1], normal, depth)
        }
      // 按生成顺序单向耦合，避免新料反推仍在沉降的旧链。
      for (const [strand, id] of this.live) {
        if (id >= seed || strand.seat !== seat) continue
        const nodes = strand.nodes
        if (nodes.length === 1) depth = segmentContact(point, radius, nodes[0], nodes[0], normal, depth)
        for (let i = 1; i < nodes.length; i++)
          depth = segmentContact(point, radius, nodes[i - 1], nodes[i], normal, depth)
      }
      return depth
    }
    const normal = new Vector3()
    contact.blocked = (point, radius) =>
      floorContact(point, radius, normal) > 0 ||
      nearby.some((b) => !b.open && distanceTo(point, b) < radius)
    return contact
  }
}

// 优先朝身后排出；遇到墙面或旧堆时，往阻力较小的方向偏转。
export function feedDirection(origin, yaw, contact, seed) {
  const normal = new Vector3(),
    point = new Vector3()
  const direction = new Vector3()
  let best = Infinity
  for (let i = -4; i <= 4; i++) {
    const angle = yaw + i * 0.35 + 0.16 * Math.sin(seed * 2.4)
    const x = -Math.sin(angle),
      z = -Math.cos(angle)
    let cost = 0.003 * Math.abs(i)
    for (const d of [0.085, 0.16, 0.245, 0.36]) {
      point.set(origin.x + x * d, origin.y - 0.125, origin.z + z * d)
      cost += contact(point, 0.066, normal)
    }
    if (cost < best) {
      direction.set(x, 0, z)
      best = cost
    }
  }
  return direction
}
