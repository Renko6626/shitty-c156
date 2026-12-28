import * as T from 'three'
import {
  buildBasement,
  basementY,
  floorHeight,
  lowerRoom,
  lowerWalls,
  onFlight,
  rails,
} from './basement.js'
import { selectType, adjustDiameter } from './waste/profiles.js'
import { createInteraction } from './interaction.js'
import { start, roomAt, openings, hatches } from './plan.js'
import { move, distanceTo } from './motion.js'
import { buildStructure } from './structure.js'
import { buildFloor } from './floor.js'
import { furnish } from './interior.js'
import { createExplorer } from './character.js'
import { buildLighting } from './lighting.js'

const defaultView = { yaw: 0.28, pitch: 0.228, distance: 2.32 }
const { clamp, damp } = T.MathUtils

export function createGame(canvas, hud) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.setClearColor(0x304347)
  const scene = new T.Scene()
  scene.fog = new T.FogExp2(0x506060, 0.032)
  const camera = new T.PerspectiveCamera(63, 1, 0.045, 58)
  const lighting = buildLighting(scene)
  const ground = new T.Group()
  scene.add(ground)
  const level = buildStructure(ground)
  furnish(ground, level.obstacles)
  level.obstacles.push(...rails)
  buildFloor(ground, level.obstacles)
  const basement = buildBasement(scene)
  const { player, animate } = createExplorer()
  scene.add(player)
  const actions = createInteraction(scene, player, level, hud)
  const pos = player.position
  pos.set(start.x, 0, start.z)
  player.rotation.y = Math.PI + defaultView.yaw
  const view = { ...defaultView },
    target = { ...defaultView }
  let arm = view.distance
  let aspect = 1
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    aspect = w / h
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8))
    renderer.setSize(w, h, false)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  const keys = new Set()
  const stick = { x: 0, z: 0 }
  const listeners = new AbortController()
  function listen(element, type, fn) {
    element.addEventListener(type, fn, { signal: listeners.signal })
  }
  function reset() {
    hud.overview = false
    Object.assign(target, defaultView)
    if (hud.firstPerson) target.pitch = 0.04
    view.yaw = Math.atan2(Math.sin(view.yaw), Math.cos(view.yaw))
  }
  function overview() {
    hud.overview = !hud.overview
    actions.hold(false)
  }
  function changeView() {
    hud.overview = false
    hud.firstPerson = !hud.firstPerson
    target.pitch = hud.firstPerson ? 0.04 : defaultView.pitch
  }
  function zoom(factor) {
    if (hud.overview || hud.firstPerson) return
    target.distance = clamp(target.distance * factor, 1.05, 3.6)
  }
  function interact() {
    if (hud.overview) return
    actions.interact()
    if (actions.pose === 'sit' && !hud.firstPerson) {
      target.yaw = 0
      target.pitch = 0.21
    }
  }
  function crouch() {
    if (!hud.overview) actions.crouch()
  }
  listen(window, 'keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    keys.add(e.code)
    if (e.repeat) return
    if (!hud.overview) {
      if (/^(Digit|Numpad)[1-5]$/.test(e.code)) selectType(hud, Number(e.code.at(-1)))
      if (e.code === 'BracketLeft') adjustDiameter(hud, -1)
      if (e.code === 'BracketRight') adjustDiameter(hud, 1)
      if (e.code === 'Space') actions.hold(true)
    }
    if (e.code === 'KeyE') interact()
    if (e.code === 'KeyC') crouch()
    if (e.code === 'KeyR') reset()
    if (e.code === 'KeyM') overview()
    if (e.code === 'Escape') hud.overview = false
    if (e.code === 'KeyV') changeView()
  })
  listen(window, 'keyup', (e) => {
    keys.delete(e.code)
    if (e.code === 'Space') actions.hold(false)
  })
  const pointers = new Map()
  listen(window, 'blur', () => {
    keys.clear()
    actions.hold(false)
    pointers.clear()
    stick.x = stick.z = 0
  })
  listen(canvas, 'wheel', (e) => {
    e.preventDefault()
    zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 0.04 : 0.0011), -0.3, 0.3)))
  })
  listen(canvas, 'pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
  })
  listen(canvas, 'lostpointercapture', (e) => pointers.delete(e.pointerId))
  listen(canvas, 'contextmenu', (e) => e.preventDefault())
  listen(canvas, 'pointermove', (e) => {
    const old = pointers.get(e.pointerId)
    if (!old) return
    pointers.set(e.pointerId, e)
    const other = [...pointers.values()].find((p) => p !== e)
    if (other) {
      const distance = (p) => Math.max(1, Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY))
      zoom(distance(old) / distance(e))
    } else if (!hud.overview) {
      target.yaw -= (e.clientX - old.clientX) * 0.005
      target.pitch = clamp(target.pitch + (e.clientY - old.clientY) * 0.004, -1.12, 1.23)
    }
  })

  const probe = new T.Vector3()
  const headers = [...openings, ...hatches]
  let eye = 1.56,
    squatFocus = 0
  function cameraBlocked(point) {
    const floor = onFlight(point) ? floorHeight(point) : point.y < 0 ? basementY : 0
    if (point.y > 2.58 || point.y < floor + 0.135) return true
    if (point.y < 0) {
      if (!onFlight(point) && point.y > -0.64) return true
      return lowerWalls.some((b) => distanceTo(point, b) < 0.145)
    }
    if (point.y > 2.24 && headers.some((b) => distanceTo(point, b) < 0.16)) return true
    return level.obstacles.some(
      (b) => !b.open && point.y < (b.height ?? 3.1) + 0.13 && distanceTo(point, b) < 0.155,
    )
  }
  function updateView(dt) {
    view.yaw = damp(view.yaw, target.yaw, 26, dt)
    view.pitch = damp(view.pitch, target.pitch, 26, dt)
    view.distance = damp(view.distance, target.distance, 12, dt)
    const { yaw } = view
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const seated = actions.pose === 'sit'
    eye = damp(eye, seated ? 1.29 : actions.pose === 'squat' ? 0.945 : 1.56, 10, dt)
    // 蹲下时把构图重心移向落点，起身后平滑退回越肩距离。
    squatFocus = damp(squatFocus, actions.pose === 'squat' ? 1 : 0, 6, dt)
    const focus = hud.firstPerson ? 0 : squatFocus
    const distance = Math.max(1.05, view.distance * (1 - 0.31 * focus))
    const pitch = Math.min(view.pitch + (hud.firstPerson ? 0.23 : 0.045) * squatFocus, 1.32)
    const shoulder = seated ? -0.13 : Math.min(0.59, 0.38 * aspect) * (1 - 0.36 * focus)
    const lowering = seated ? 0.28 : 0.46 + 0.07 * focus
    const pivot = pos.y + eye - lowering
    const back = Math.cos(pitch)
    const dx = s * back + (c * shoulder) / distance
    const dz = c * back - (s * shoulder) / distance
    const dy = Math.sin(pitch)

    // 从人物向右肩后方探测。靠墙立即缩短镜头，离墙时平滑恢复。
    let limit = distance
    if (!hud.firstPerson) {
      const steps = Math.ceil(distance / 0.06)
      for (let i = 1; i <= steps; i++) {
        const t = (distance * i) / steps
        probe.set(pos.x + dx * t, pivot + dy * t, pos.z + dz * t)
        if (cameraBlocked(probe)) {
          limit = (distance * (i - 1)) / steps
          break
        }
      }
    }
    arm = Math.min(limit, damp(arm, limit, 9, dt))
    const mix = hud.firstPerson ? 0 : T.MathUtils.smoothstep(arm, 0.55, 0.98)
    player.visible = mix > 0.68
    camera.position.set(
      pos.x + dx * arm * mix,
      pos.y + eye + (dy * arm - lowering) * mix,
      pos.z + dz * arm * mix,
    )
    camera.rotation.set(-pitch, yaw, 0, 'YXZ')
    camera.aspect = aspect
    camera.fov = aspect < 0.85 ? 78 : 63
    camera.updateProjectionMatrix()
    lighting.update(pos)
  }

  let previous = performance.now()
  function render(now) {
    const dt = clamp((now - previous) * 0.001, 0.0001, 0.06)
    previous = now
    const oldX = pos.x,
      oldZ = pos.z
    const down = (a, b) => Number(keys.has(a) || keys.has(b))
    const x = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + stick.x
    const z = down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp') + stick.z
    const step =
      hud.overview || actions.busy
        ? 0
        : (dt * (down('ShiftLeft', 'ShiftRight') ? 4.55 : 2.53)) / Math.max(1, Math.hypot(x, z))
    const c = Math.cos(view.yaw),
      s = Math.sin(view.yaw)
    const below = pos.y < basementY / 2
    move(pos, (x * c + z * s) * step, (z * c - x * s) * step, below ? lowerWalls : level.obstacles)
    pos.y = floorHeight(pos)
    ground.visible = pos.y > basementY || pos.x > -3
    basement.visible = pos.y < 0 || Math.hypot(pos.x - 2, pos.z - 1.82) < 6
    const feet = animate(dt, pos.x - oldX, pos.z - oldZ, now * 0.001, actions.pose, actions.straining)
    actions.update(dt, feet)
    level.update(dt)
    updateView(dt)
    hud.below = pos.y < basementY / 2
    hud.room = onFlight(pos) ? '主楼梯' : hud.below ? lowerRoom(pos.x) : roomAt(pos.x, pos.z)
    hud.pose = actions.pose
    hud.count = actions.count
    hud.active = actions.active
    hud.prompt = actions.prompt()
    hud.actionable = hud.prompt && !actions.active && !['外门已锁定', '请先离开门口'].includes(hud.prompt)
    hud.x = pos.x
    hud.z = pos.z
    hud.yaw = view.yaw
    renderer.render(scene, camera)
  }
  renderer.setAnimationLoop(render)
  function dispose() {
    renderer.setAnimationLoop(null)
    listeners.abort()
    observer.disconnect()
    const resources = new Set()
    scene.traverse((obj) => {
      if (obj.isInstancedMesh) obj.dispose()
      if (obj.isSkinnedMesh) resources.add(obj.skeleton)
      if (obj.shadow) obj.shadow.dispose()
      if (!obj.isMesh && !obj.isSprite) return
      if (obj.isMesh) resources.add(obj.geometry)
      resources.add(obj.material)
      if (obj.material.map) resources.add(obj.material.map)
    })
    resources.forEach((r) => r.dispose())

    renderer.dispose()
  }
  return { dispose, zoom, reset, overview, changeView, interact, crouch, hold: actions.hold, stick }
}
