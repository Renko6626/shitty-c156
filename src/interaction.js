import { Vector3 } from 'three'
import { toilets } from './rooms/restroom.js'
import { createSimulation } from './waste/simulation.js'

export function createInteraction(scene, player, level, settings) {
  const pos = player.position
  const simulation = createSimulation(scene, level.obstacles)
  let seat = null,
    squat = false,
    cooldown = 0
  let held = false,
    auto = false,
    pending = false
  let timer = 0,
    count = 0,
    seatedPile = false
  const nearToilet = () =>
    pos.y === 0 && toilets.find((t) => Math.abs(t.x - pos.x) < 0.47 && pos.z > t.z && pos.z - t.z < 1.23)

  function stand() {
    if (seat) {
      pos.z = seat.z + 0.54
      simulation.flush()
      seatedPile = false
      seat = null
    }
    squat = held = auto = pending = false
    cooldown = 0.54
  }
  function crouch() {
    if (timer || cooldown > 0) return
    if (squat || seat) stand()
    else {
      squat = true
      cooldown = 0.54
    }
  }
  function hold(value) {
    held = value
    if (!value) {
      if (auto && !pending && !timer) stand()
      return
    }
    if (!squat && !seat) {
      auto = squat = true
      cooldown = 0.54
    }
    if (!timer) pending = true
  }
  function interact() {
    if (timer || cooldown > 0) return
    if (seatedPile) return stand()
    if (squat || seat) {
      pending = true
      return
    }
    const toilet = nearToilet()
    if (toilet) {
      seat = toilet
      pos.set(seat.x, 0, seat.z)
      player.rotation.y = 0
      cooldown = 0.56
    } else if (pos.y === 0) level.interact(pos)
  }
  function drop() {
    const yaw = player.rotation.y
    const offset = seat ? -0.024 : -0.262
    const origin = new Vector3(
      pos.x + Math.sin(yaw) * offset,
      pos.y + (seat ? 0.45 : 0.208),
      pos.z + Math.cos(yaw) * offset,
    )
    simulation.emit(origin, yaw, !!seat, count + 1, settings)
  }
  function update(dt, feet) {
    simulation.update(dt, feet)
    cooldown = Math.max(0, cooldown - dt)
    if (!timer && !cooldown && (pending || held)) {
      timer = 0.8
      pending = false
    }
    if (!timer) return
    const before = timer
    timer = Math.max(0, timer - dt)
    if (before > 0.6 && timer <= 0.6) drop()
    if (before > 0.11 && timer <= 0.11) {
      count++
      seatedPile = !!seat
    }
    if (!timer && auto && !held) stand()
  }
  function prompt() {
    if (timer) return '排便中…'
    if (seatedPile) return '冲水并起身'
    if (squat || seat) return '排便'
    if (nearToilet()) return '坐上马桶'
    return pos.y === 0 ? level.prompt(pos) : ''
  }
  return {
    interact,
    crouch,
    hold,
    update,
    prompt,
    get pose() {
      return seat ? 'sit' : squat ? 'squat' : 'stand'
    },
    get busy() {
      return !!(seat || squat || cooldown > 0)
    },
    get straining() {
      return timer > 0.34
    },
    get count() {
      return count
    },
    get active() {
      return timer > 0
    },
  }
}
