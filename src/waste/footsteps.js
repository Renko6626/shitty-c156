import { Vector3, MathUtils } from 'three'

const motion = new Vector3(),
  delta = new Vector3(),
  push = new Vector3()
const { clamp } = MathUtils

// 用脚底三个球的扫掠体找最深接触。一次落脚即使同时碰到多个探针也只施力一次。
export function strike(strand, feet) {
  if (strand.feeding) return false
  const { nodes, profile } = strand
  let hit = -1,
    deepest = 0,
    pressure = 0
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]
    let compression = 0
    for (const foot of feet) {
      motion.subVectors(foot.to, foot.from)
      const t = clamp(
        delta.subVectors(node.position, foot.from).dot(motion) / (motion.lengthSq() + 1e-10),
        0,
        1,
      )
      delta.addScaledVector(motion, -t)
      const reach = 0.064 + node.radius
      const d2 = delta.lengthSq()
      if (d2 >= reach * reach) continue
      const overlap = 1 - Math.sqrt(d2) / reach
      const v = foot.velocity
      const load = clamp(0.5 + overlap - (0.48 * delta.y) / reach - v.y * 0.16, 0, 1)
      compression = Math.max(compression, load * Math.min(1, overlap * 3))
      if (overlap <= deepest) continue
      hit = i
      deepest = overlap
      // 脚掌着地时相对地面几乎静止，仍会受到向前的体重和惯性。
      push.set(v.x, 0, v.z).multiplyScalar(0.23).addScaledVector(foot.travel, 0.44)
      push.addScaledVector(delta.setY(0).normalize(), 0.54)
      push.clampLength(0.35, 0.8 * foot.travel.length() + 0.45)
    }
    if (compression > 0) {
      node.flatten = Math.max(node.flatten, compression * profile.compression)
      pressure = Math.max(pressure, compression)
    }
  }
  // 落脚期间持续施压，但不重复给同一块施加踢击冲量。
  if (hit < 0 || strand.footCooldown > 0) return false
  const power = push.length()
  push.multiplyScalar(profile.kick * (0.58 + 0.42 * deepest))
  push.y = (0.28 + 0.21 * power) * profile.kick
  for (let i = 0; i < nodes.length; i++) {
    const weight = 0.38 + 0.62 / (1 + 0.35 * Math.abs(i - hit))
    nodes[i].velocity.addScaledVector(push, weight)
  }
  strand.wake()
  strand.footCooldown = 0.21
  // 受压点附近发生剪切才会断裂。软条要有较大的侧向冲量，碎段至少留两个节点。
  const stress = pressure * (0.46 + 0.19 * power) + deepest * 0.24
  if (nodes.length >= 5 && stress > profile.fracture) {
    strand.cut = clamp(hit, 2, nodes.length - 2)
  }
  return true
}
