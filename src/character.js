import * as T from 'three'
import { buildExplorerMesh } from './explorerMesh.js'

const { clamp, damp, lerp, smoothstep } = T.MathUtils
const { sin, cos, PI } = Math
const hipHeight = .83, hipWidth = .106, kneeHeight = .415, ankleHeight = .084

function makeRig() {
  const bones = []
  function joint(parent, x, y, z) {
    const bone = new T.Bone()
    bone.slot = bones.push(bone) - 1
    bone.position.set(x, y, z)
    parent?.add(bone)
    return bone
  }
  const pelvis = joint(null, 0, hipHeight, 0)
  const chest = joint(pelvis, 0, 1 - hipHeight, 0)
  const head = joint(chest, 0, .425, .01)
  const sides = [-1, 1].map(side => {
    const arm = joint(chest, side * .216, .266, 0)
    const elbow = joint(arm, side * .047, -.271, 0)
    const hand = joint(elbow, side * .005, -.212, .004)
    const fingers = joint(hand, 0, -.111, 0)
    const thigh = joint(pelvis, side * hipWidth, 0, 0)
    const knee = joint(thigh, 0, kneeHeight - hipHeight, 0)
    const ankle = joint(knee, 0, ankleHeight - kneeHeight, 0)
    return { side, arm, elbow, hand, fingers, thigh, knee, ankle }
  })
  return { bones, pelvis, chest, head, sides }
}

function makeFace(head) {
  const white = new T.MeshStandardMaterial({ color: 0xfff8eb, roughness: .47 })
  const ink = new T.MeshStandardMaterial({ color: 0x331f20, roughness: .58 })
  const sphere = new T.SphereGeometry(1, 20, 14)
  function oval(parent, x, y, z, w, h, d, material) {
    const mesh = new T.Mesh(sphere, material)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    parent.add(mesh)
    return mesh
  }
  function line(points, thickness) {
    const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z).multiplyScalar(.001)))
    const stroke = new T.Mesh(new T.TubeGeometry(curve, 12, thickness, 8), ink)
    head.add(stroke)
    return stroke
  }
  const smile = line([[-34, 55, 127], [-25, 55, 135], [-12, 53, 138], [11, 54, 139], [24, 60, 138], [29, 63, 132]], .0045)
  const grimace = new T.Group()
  grimace.position.set(0, .051, .139)
  head.add(grimace)
  oval(grimace, 0, 0, 0, .034, .015, .009, ink)
  oval(grimace, 0, .002, .005, .029, .009, .006, white)
  grimace.visible = false
  const eyes = [-1, 1].map(side => {
    const eye = new T.Group()
    eye.position.set(side * .049, .137, .12)
    eye.rotation.y = side * .37
    head.add(eye)
    oval(eye, 0, 0, 0, .031, .027, .016, white)
    const pupil = new T.Group()
    eye.add(pupil)
    oval(pupil, 0, -.002, .014, .012, .014, .005, ink)
    oval(pupil, -.003, .003, .019, .003, .003, .001, white)
    const h = side < 0 ? 186 : 173
    const brow = line([[side * 16, h, 124], [side * 24, h, 131], [side * 44, h + 5, 124],
      [side * 66, h + 5, 113], [side * 82, h - 2, 101], [side * 88, h - 6, 88]], .007)
    const squint = line([[side * 82, 148, 94], [side * 50, 138, 125],
      [side * 30, 131, 138], [side * 50, 127, 126], [side * 75, 123, 104]], .004)
    squint.visible = false
    return { eye, pupil, brow, squint, side }
  })
  return (time, stride, effort) => {
    const look = .0045 * Math.tanh(3 * sin(time * 1.49)) * (1 - stride)
    const blink = 1 - .96 * Math.max(0, cos(1.91 * time + .48 * sin(time))) ** 165
    smile.visible = effort < .24
    grimace.visible = !smile.visible
    grimace.scale.y = .45 + .55 * effort
    for (const { eye, pupil, brow, squint, side } of eyes) {
      eye.visible = effort < .62
      squint.visible = !eye.visible
      eye.scale.y = blink * (1 - effort)
      pupil.position.x = -side * .005 + look
      brow.position.y = .003 * sin(time * 2 + side) + .004 * stride * side - .018 * effort
    }
  }
}

// One cycle per foot. During stance the sole rolls from heel to toe, then
// the ankle swings through under the hip before the next contact.
function stepTarget(limb, phase, stride, run) {
  const contact = lerp(.5, .282, run)
  const t = phase / contact
  const u = Math.max(0, (phase - contact) / (1 - contact))
  const reach = lerp(.27, .25, run)
  const travel = lerp(1.36, 2.52, run) * contact
  const heel = lerp(-.24, -.12, run), toe = lerp(.64, 1.02, run)
  const pitch = stride * (t < 1
    ? heel * (1 - smoothstep(t, 0, .26)) + toe * smoothstep(t, .59, 1)
    : lerp(toe, heel, smoothstep(u, .18, .88)))
  const roll = ankleHeight * cos(pitch) + (pitch > 0 ? .189 : -.052) * sin(pitch)
  const lift = sin(PI * u) * (1 + .33 * cos(PI * u)) * lerp(.063, .265, run)
  limb.height = roll + lift * stride
  limb.pitch = pitch
  const sweep = u * (1 - u) * (2 * u - 1) * lerp(.68, 1.21, run)
  limb.forward = stride * (reach - travel * (t < 1 ? t : 1 - smoothstep(u, 0, 1)) + sweep)
}

const upper = hipHeight - kneeHeight, lower = kneeHeight - ankleHeight
function bendLeg(limb, pelvis, spread) {
  const { thigh, knee, ankle, height, forward, pitch } = limb
  const down = pelvis.position.y + thigh.position.x * sin(pelvis.rotation.z) - height
  const bend = Math.acos(clamp((down ** 2 + forward ** 2 - upper ** 2 - lower ** 2) / (2 * upper * lower), -1, 1))
  const flex = -Math.atan2(forward, down) - Math.atan2(lower * sin(bend), upper + lower * cos(bend))
  thigh.rotation.set(flex, spread - pelvis.rotation.y, -pelvis.rotation.z, 'ZYX')
  knee.rotation.x = bend
  ankle.rotation.x = pitch - bend - flex
}

export function createExplorer() {
  const player = new T.Group()
  const rig = makeRig()
  const { bones, pelvis, chest, head, sides } = rig
  const geometry = buildExplorerMesh(rig)
  const skin = new T.MeshStandardMaterial({ color: 0xf1ae87, vertexColors: true, roughness: .7 })
  const complexion = skin.color.clone()
  const body = new T.SkinnedMesh(geometry, skin)
  body.add(pelvis)
  body.bind(new T.Skeleton(bones))
  body.boundingSphere = new T.Sphere(new T.Vector3(0, .87, 0), 1.1)
  body.castShadow = true
  player.add(body)
  const expression = makeFace(head)

  // 从踝骨取脚跟、足弓和前掌的轨迹，第一人称隐藏网格时仍然有效。
  const travel = new T.Vector3()
  const soles = sides.flatMap(({ ankle, side }) => [-.01, .064, .139].map(z => ({
    ankle, local: new T.Vector3(side * .009, -.034, z),
    from: new T.Vector3(), to: new T.Vector3(), velocity: new T.Vector3(), travel,
  })))
  let sampled = false
  let phase = 0, stride = 0, run = 0, sitting = 0, squatting = 0, strain = 0
  function animate(dt, dx, dz, time, pose = 'stand', straining = false) {
    sitting += clamp(Number(pose === 'sit') - sitting, -dt / .45, dt / .54)
    squatting += clamp(Number(pose === 'squat') - squatting, -dt / .44, dt / .44)
    const sit = smoothstep(sitting, 0, 1)
    const squat = smoothstep(squatting, 0, 1)
    const low = sit + squat
    strain = clamp(strain + (straining ? dt / .32 : -dt / .21), 0, 1)
    const effort = low * smoothstep(strain, 0, 1)
    const brace = effort * (.11 + .012 * sin(time * 42))
    skin.color.g = complexion.g * (1 - .21 * effort)
    skin.color.b = complexion.b * (1 - .11 * effort)
    body.morphTargetInfluences[0] = sit + .14 * squat
    const spread = .19 * sit + .37 * squat
    const lean = .3 * sit + .62 * squat + brace
    const distance = Math.hypot(dx, dz)
    const speed = dt > 0 && pose === 'stand' ? distance / dt : 0
    stride = damp(stride, clamp(speed / 2.53, 0, 1), 17, dt)
    run = damp(run, clamp((speed - 2.53) / (4.55 - 2.53), 0, 1), 12, dt)
    phase = (phase + distance / lerp(1.36, 2.52, run)) % 1
    if (distance > .0001 && pose === 'stand') {
      const turn = Math.atan2(dx, dz) - player.rotation.y
      player.rotation.y += Math.atan2(sin(turn), cos(turn)) * (1 - Math.exp(-dt * 24))
    }

    const angle = 2 * PI * phase
    const breath = sin(time * 2.6)
    const swing = cos(angle + .32 * run) * stride
    const sway = sin(angle) * stride
    const idle = (1 - stride) * (1 - low)
    const bob = lerp(-.027 - .021 * cos(2 * angle), -.043 - .044 * cos(2 * angle - 1.77), run)
    // The game switches the root between the seat and its approach point
    // immediately. Offset the hips by the same distance during the transition.
    const approach = pose === 'sit' ? .54 : 0
    pelvis.position.set(.018 * sway + .009 * idle * sin(time * 1.64),
      hipHeight + stride * bob - .237 * sit - .51 * squat, approach - .516 * sit - .212 * squat)
    pelvis.rotation.set(0, -.14 * swing, .048 * sway, 'YXZ')
    chest.rotation.set(lean + .055 * stride + .14 * run + .012 * breath, .27 * swing, -.078 * sway, 'YXZ')
    chest.scale.z = 1 + .013 * breath + .04 * effort
    head.rotation.set(-chest.rotation.x * .8 + .024 * sin(time * 2.12) + 1.8 * brace,
      -.115 * swing + idle * .12 * sin(time * 1.11), .025 * sway + idle * .042 * sin(time * 1.45))
    expression(time, stride, effort)

    for (const limb of sides) {
      const { side, thigh, arm, elbow, hand, fingers } = limb
      stepTarget(limb, (phase + (side > 0 ? 0 : .5)) % 1, stride, run)
      limb.forward += thigh.position.x * sin(pelvis.rotation.y)
      limb.forward += (.405 * sit + .212 * squat) / cos(spread)
      const limit = Math.sqrt((upper + lower) ** 2 - limb.forward ** 2)
      pelvis.position.y = Math.min(pelvis.position.y, limb.height + limit - thigh.position.x * sin(pelvis.rotation.z))
      const pump = side * stride * cos(angle + .57 * run)
      arm.rotation.set(.115 + .11 * run + pump * (.49 + .26 * run) - lean - .43 * sit - .82 * squat,
        0, side * (.025 + .04 * run + .012 * breath - .20 * low))
      elbow.rotation.x = -.28 - .16 * stride - .66 * run + .16 * pump - .57 * sit - .65 * squat - 2 * brace
      elbow.rotation.y = -side * .26 * low
      hand.rotation.z = -side * (.07 + .17 * low)
      hand.rotation.x = .09 * pump + .33 * low
      fingers.rotation.z = -side * (.15 + .16 * stride + 1.2 * run + 1.47 * effort)
    }
    for (const limb of sides) bendLeg(limb, pelvis, limb.side * spread)

    const walking = pose === 'stand' && low === 0
    if (walking) {
      travel.set(dx, 0, dz).divideScalar(dt).clampLength(0, 4.55)
      for (const { ankle } of sides) ankle.updateWorldMatrix(true, false)
      for (const foot of soles) {
        foot.from.copy(foot.to)
        foot.to.copy(foot.local).applyMatrix4(foot.ankle.matrixWorld)
        if (!sampled || foot.from.distanceToSquared(foot.to) > .8 ** 2) foot.from.copy(foot.to)
        foot.velocity.subVectors(foot.to, foot.from).divideScalar(dt).clampLength(0, 8)
      }
    }
    sampled = walking
    return walking && stride > .04 ? soles : null
  }
  return { player, animate }
}
