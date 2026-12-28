import * as T from 'three'
import { ContactField, feedDirection } from './contacts.js'
import { strike } from './footsteps.js'
import { createWasteMaterial } from './material.js'
import { profiles } from './profiles.js'
import { createContactShadows } from './shadows.js'
import { Strand } from './solver.js'
import { createSurface, updateSurface } from './surface.js'
import { createBatches } from './batches.js'

export function createSimulation(scene, obstacles) {
  const material = createWasteMaterial()
  const addShadow = createContactShadows(scene)
  const batches = createBatches(scene, material)
  const field = new ContactField(obstacles)
  const active = new Set(),
    toilet = new Set()
  const pending = []
  let order = 0

  function flush() {
    for (const entry of toilet) {
      field.live.delete(entry.strand)
      active.delete(entry)
      entry.mesh.removeFromParent()
      entry.mesh.geometry.dispose()
    }
    toilet.clear()
    for (let i = pending.length - 1; i >= 0; i--) if (pending[i].seat) pending.splice(i, 1)
    if (!active.size && !field.frozen.size) material.dispose()
  }

  function activate(entry) {
    const { mesh, strand } = entry
    field.live.set(strand, order)
    active.add(entry)
    scene.add(mesh)
  }

  function createEntry(strand, shadow, offset = 0) {
    const mesh = new T.Mesh(createSurface(strand), material)
    mesh.frustumCulled = false
    mesh.castShadow = mesh.receiveShadow = true
    const entry = { strand, mesh, shadow, offset }
    if (strand.seat) toilet.add(entry)
    shadow?.(strand, offset)
    activate(entry)
  }

  function spawn({ origin, yaw, seat, seed, profile, diameter }) {
    const contact = field.contactFor(origin, seat, ++order)
    const direction = seat ? new T.Vector3(0, 0, 1) : feedDirection(origin, yaw, contact, seed)
    const strand = new Strand({ origin, direction, seat, seed, contact, profile, diameter })
    createEntry(strand, seat ? null : addShadow(strand))
  }

  function emit(origin, yaw, seat, seed, settings) {
    if (seat) flush()
    const profile = profiles[(settings?.type ?? 4) - 1]
    const diameter = settings?.diameter ?? profile.diameter
    // 分次排出的颗粒同属一个动作，后续切换类型不会改变已经开始的这一批。
    for (let i = 0; i < profile.pieces; i++) {
      const part = {
        origin,
        yaw,
        seat,
        seed: seed + i * 1.73,
        profile,
        diameter,
        delay: (i * 0.42) / profile.pieces,
      }
      if (i === 0) spawn(part)
      else pending.push(part)
    }
  }

  function footsteps(feet) {
    for (const { strand } of active) if (!strand.seat) strike(strand, feet)
    for (const entry of field.nearFeet(feet)) {
      // 大堆中只激活脚实际碰到的局部，限制同一时刻参与求解的数量。
      if (active.size >= 10) break
      const { strand } = entry
      if (!strike(strand, feet)) continue
      field.thaw(entry)
      batches.remove(entry)
      strand.contact = field.contactFor(strand.nodes[0].position, false, ++order)
      activate(entry)
    }
    for (const entry of active) {
      const { strand, mesh, shadow, offset } = entry
      if (!strand.cut) continue
      const tail = strand.split()
      mesh.geometry.dispose()
      mesh.geometry = createSurface(strand)
      tail.contact = field.contactFor(tail.origin, false, ++order)
      createEntry(tail, shadow, offset + strand.capacity)
    }
  }

  function update(dt, feet) {
    for (let i = pending.length - 1; i >= 0; i--) {
      pending[i].delay -= dt
      if (pending[i].delay <= 0) spawn(pending.splice(i, 1)[0])
    }
    if (feet) footsteps(feet)
    for (const entry of active) {
      const { strand, mesh } = entry
      strand.update(dt)
      updateSurface(mesh.geometry, strand)
      entry.shadow?.(strand, entry.offset)
      if (!strand.settled) continue
      active.delete(entry)
      if (strand.seat) continue
      field.freeze(entry)
      batches.add(entry)
    }
    batches.rebuild()
  }
  return { emit, update, flush }
}
