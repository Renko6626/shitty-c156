export const radius = 0.245

// 在障碍物自己的坐标系里，用圆到矩形最近点的距离处理直墙、斜墙和家具。
export function distanceTo(p, b) {
  const dx = p.x - b.x,
    dz = p.z - b.z
  return Math.hypot(
    Math.max(0, Math.abs(dx * b.cos + dz * b.sin) - b.length / 2),
    Math.max(0, Math.abs(dz * b.cos - dx * b.sin) - b.depth / 2),
  )
}

function pushOut(p, b) {
  const dx = p.x - b.x,
    dz = p.z - b.z
  const u = dx * b.cos + dz * b.sin,
    v = dz * b.cos - dx * b.sin
  const a = Math.max(0, Math.abs(u) - b.length / 2) * Math.sign(u)
  const c = Math.max(0, Math.abs(v) - b.depth / 2) * Math.sign(v)
  const d2 = a * a + c * c
  if (d2 >= radius * radius || d2 === 0) return
  const k = radius / Math.sqrt(d2) - 1
  p.x += (a * b.cos - c * b.sin) * k
  p.z += (c * b.cos + a * b.sin) * k
}

export function move(p, dx, dz, obstacles) {
  // 每次推进小于半径，保证不能跨过薄墙。第二轮消除转角推挤。
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.1)
  for (let i = 0; i < steps; i++) {
    p.x += dx / steps
    p.z += dz / steps
    for (let pass = 0; pass < 2; pass++) {
      for (const box of obstacles) if (!box.open) pushOut(p, box)
    }
  }
}
