import { Vector3, MathUtils } from 'three'

import { profiles } from './profiles.js'

const { clamp } = MathUtils
const step = 1 / 120
const iterations = 4
const stretch = 0.000002 / (step * step)
const bend = 0.00007 / (step * step)
const delta = new Vector3(),
  normal = new Vector3(),
  tangent = new Vector3(),
  outlet = new Vector3()

// XPBD 的乘子只在同一子步的迭代之间累积。跨一个节点的弦长控制弯曲。
function constrain(a, b, rest, compliance, lambda) {
  delta.subVectors(a.position, b.position)
  const d = delta.length()
  if (d < 1e-7) return lambda
  const dl = (rest - d - compliance * lambda) / (2 + compliance)
  a.position.addScaledVector(delta, dl / d)
  b.position.addScaledVector(delta, -dl / d)
  return lambda + dl
}

function selfContact(nodes, i) {
  const a = nodes[i]
  for (let j = 0; j <= i - 3; j++) {
    const b = nodes[j]
    const r = (a.radius + b.radius) * 0.96
    delta.subVectors(a.position, b.position)
    const d2 = delta.lengthSq()
    if (d2 >= (r + 0.0015) ** 2 || d2 < 1e-12) continue
    const d = Math.sqrt(d2)
    delta.divideScalar(d)
    // 两层接触时阻碍相对滑动，让落下的尾尖能挂在前一圈上。
    tangent.subVectors(a.position, a.previous).sub(b.position).add(b.previous)
    tangent.addScaledVector(delta, -delta.dot(tangent))
    const push = Math.max(-0.00008, 0.45 * (r - d))
    const friction = Math.min(0.2, (0.0002 + Math.abs(push)) / (tangent.length() + 1e-8))
    a.position.addScaledVector(delta, push).addScaledVector(tangent, -friction)
    b.position.addScaledVector(delta, -push).addScaledVector(tangent, friction)
  }
}

// 连续堆积没过出口时，沿背后扇形寻找最近的空隙，让新料从旧堆边上挤出来。
function freeOutlet(origin, direction, radius, contact) {
  const point = origin.clone()
  const best = origin.clone()
  const ray = new Vector3()
  // 背贴家具时，出口可能刚好在阻挡盒边缘，先沿最近法向退出。
  if (contact.blocked?.(best, radius)) {
    const d = contact(best, radius, normal)
    best.addScaledVector(normal, d + 0.001)
  }
  const start = best.clone()
  let distance = Infinity
  for (const angle of [0, 0.55, -0.55, 1.1, -1.1, 1.6, -1.6]) {
    const c = Math.cos(angle),
      s = Math.sin(angle)
    ray.set(direction.x * c - direction.z * s, 0, direction.z * c + direction.x * s)
    for (let d = 0; d < Math.min(distance, 0.8); d += radius) {
      point.copy(start).addScaledVector(ray, d)
      point.y -= radius * 0.6
      if (contact.blocked?.(point, radius)) break
      // 连续堆得很高时，可以在侧面已有的料上继续沉积。
      for (let lift = 0; lift < (d > 0.15 ? 1 : 0.01) && d + 2 * lift < distance; lift += radius) {
        point.y = start.y - radius * 0.6 + lift
        if (contact(point, radius * 1.35, normal) > 0) continue
        best.copy(point)
        best.y += radius * 0.6
        if (!d) return best
        distance = d + 2 * lift
        break
      }
    }
  }
  return best
}

export class Strand {
  constructor({
    origin,
    direction,
    seed,
    seat,
    contact,
    profile = profiles[3],
    diameter = profile.diameter,
    nodes,
  }) {
    this.profile = profile
    this.seed = seed
    this.diameter = diameter
    this.seat = seat
    this.interval = profile.type === 2 ? 4 : 3
    this.origin = origin.clone()
    this.direction = direction.clone()
    this.side = new Vector3(-direction.z, 0, direction.x)
    this.phase = seed * 2.4
    this.hand = seed % 2 ? 1 : -1
    this.size = diameter * 0.005 * (1 + 0.05 * Math.sin(seed * 11.1 + 1))
    this.spacing = this.size * (0.89 + 0.065 * Math.sin(this.phase))
    this.contact = contact
    this.source = seat || nodes ? this.origin : freeOutlet(origin, direction, this.size, contact)
    this.nodes = nodes ?? []
    // 座圈内的空间较小，保留选定口径，限制整条长度。
    this.capacity = nodes ? nodes.length : seat ? Math.min(11, profile.nodes) : profile.nodes
    this.feedTicks = (this.capacity - 1) * this.interval
    this.ticks = nodes ? this.feedTicks + 1 : 0
    this.footCooldown = nodes ? 0.21 : 0
    this.wake()
    if (!nodes) this.emit()
  }

  get feeding() {
    return this.ticks <= this.feedTicks
  }

  wake() {
    this.accumulator = 0
    this.still = 0
    this.age = 0
    this.settled = false
  }

  split() {
    const index = this.cut
    this.cut = 0
    const tail = this.nodes.splice(index)
    this.capacity = this.nodes.length
    const left = this.nodes.at(-1),
      right = tail[0]
    delta.subVectors(right.position, left.position).setY(0).normalize()
    for (const [node, sign] of [
      [left, -1],
      [right, 1],
    ]) {
      node.base *= 0.68
      node.radius *= 0.68
      node.velocity.addScaledVector(delta, sign * 1.12)
      node.cut = true
    }
    return new Strand({ ...this, origin: right.position, nodes: tail })
  }

  emit() {
    const i = this.nodes.length
    const end = this.capacity - 1
    const t = i / Math.max(1, end)
    const type = this.profile.type
    const angle = this.phase + this.hand * t * 12
    const launch = this.direction.clone().multiplyScalar(0.42 + 0.5 * Math.cos(angle))
    launch.addScaledVector(this.side, 0.58 * Math.sin(angle))
    launch.y = -1
    launch.setLength(type === 1 ? 0.89 : this.spacing / (step * this.interval))
    this.launch = launch
    // 收尾减小流量，细颈更容易被先落下的较粗部分拉长。
    let taper = 1
    if (type === 2) taper = 0.87 + 0.22 * Math.cos(i * 2.05 + this.phase)
    if (type === 3) taper = 0.96 - 0.22 * Math.abs(2 * t - 1) ** 6
    if (type === 4) taper = i === 0 ? 0.83 : t < 0.8 ? 1 : 1 - (t - 0.8) * 4
    if (type === 5) taper = 0.78 + 0.24 * Math.sin(t * Math.PI)
    const base = this.size * taper * (1 + 0.055 * Math.sin(this.phase + i * 0.82))
    this.nodes.push({
      position: this.source.clone(),
      previous: this.source.clone(),
      velocity: launch.clone(),
      normal: new Vector3(0, 1, 0),
      base,
      radius: base,
      squash: 1,
      flatten: 0,
      chord: this.spacing * 2,
      lengthLambda: 0,
      bendLambda: 0,
      pressure: 0,
    })
  }

  update(dt) {
    this.accumulator += dt
    while (this.accumulator >= step && !this.settled) {
      this.accumulator -= step
      this.simulate()
    }
  }

  simulate() {
    const nodes = this.nodes
    const spacing = this.spacing
    for (const node of nodes) {
      node.previous.copy(node.position)
      node.velocity.y -= 9.81 * step
      node.position.addScaledVector(node.velocity, step)
      node.pressure = node.lengthLambda = node.bendLambda = 0
    }
    this.ticks++
    this.age++
    this.footCooldown = Math.max(0, this.footCooldown - step)
    if (this.feeding) {
      if (this.ticks % this.interval === 0) this.emit()
      outlet.copy(this.source).addScaledVector(this.launch, (this.ticks % this.interval) * step)
    }

    for (let pass = 0; pass < iterations; pass++) {
      for (let i = nodes.length - 1; i > 0; i--) {
        const a = nodes[i]
        if (i > 1) {
          a.bendLambda = constrain(a, nodes[i - 2], a.chord, bend * this.profile.bend, a.bendLambda)
        }
        a.lengthLambda = constrain(a, nodes[i - 1], spacing, stretch / (a.base / this.size), a.lengthLambda)
        selfContact(nodes, i)
      }
      if (this.feeding) nodes.at(-1).position.lerp(outlet, 0.85)
      for (const node of nodes) {
        // 贴住时保留一层很薄的黏附区，拉出这段范围就完全松开。
        const glue = node.squash < 0.98 ? 0.002 * this.profile.adhesion : 0
        const depth = this.contact(node.position, node.radius + glue, normal)
        if (depth <= 0) continue
        const push = clamp(depth - glue, -0.00014, this.size * 0.45)
        node.position.addScaledVector(normal, push)
        node.normal.copy(normal)
        node.pressure += Math.max(0, push)
      }
    }

    let speed = 0
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i]
      a.velocity.subVectors(a.position, a.previous).multiplyScalar(1 / step)
      if (a.pressure > 0) {
        // 法向不回弹，切向摩擦受压力限制，仍允许后来的料推开旧弯。
        const vn = a.velocity.dot(a.normal)
        tangent.copy(a.velocity).addScaledVector(a.normal, -vn)
        const slip = Math.min(1, (a.pressure * this.profile.friction) / (step * tangent.length() + 1e-8))
        a.velocity.addScaledVector(tangent, -slip).addScaledVector(a.normal, -vn)
      }
      if (i > 0) {
        const b = nodes[i - 1]
        delta.subVectors(a.velocity, b.velocity).multiplyScalar(this.profile.viscosity)
        a.velocity.sub(delta)
        b.velocity.add(delta)
      }
      a.velocity.clampLength(0, this.feeding ? 2.8 : 5.5)
      speed += a.velocity.lengthSq()

      if (i >= 2) {
        const d = a.position.distanceTo(nodes[i - 2].position)
        const excess = d - a.chord
        const yieldLength = (spacing * 0.045) / this.profile.bend
        a.chord += (excess - clamp(excess, -yieldLength, yieldLength)) * 0.2
        a.chord = clamp(a.chord, spacing * 1.66, spacing * 2)
      }
      const load = a.pressure > 0 ? (0.24 + Math.min(0.18, a.pressure * 8)) * this.profile.compression : 0
      const target = 1 - Math.max(load, a.flatten)
      a.squash += (target - a.squash) * (target < a.squash ? 0.13 : 0.025)
      // 圆柱的 V = π r² L，拉长时变细。受压时截面的横向补偿由表面网格完成。
      const length = i ? a.position.distanceTo(nodes[i - 1].position) : spacing
      a.radius = a.base * a.squash * clamp(Math.sqrt(spacing / Math.max(length, 1e-6)), 0.72, 1.12)
    }
    this.still = speed < 0.0006 * nodes.length ? this.still + 1 : 0
    this.settled =
      this.footCooldown === 0 && ((this.age > this.feedTicks && this.still > 20) || this.age >= 240)
  }
}
