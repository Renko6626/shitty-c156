// 以 Bristol 外形为参考的游戏参数。直径单位为厘米，易弯性、屈服和断裂阈值各自独立。
export const profiles = [
  {
    type: 1,
    name: '硬颗粒',
    diameter: 4,
    pieces: 5,
    nodes: 1,
    bend: 0,
    viscosity: 0,
    friction: 0.32,
    adhesion: 0,
    compression: 0.025,
    fracture: Infinity,
    kick: 1.1,
    moisture: 0.08,
  },
  {
    type: 2,
    name: '硬结块',
    diameter: 7,
    pieces: 1,
    nodes: 15,
    bend: 0.32,
    viscosity: 0.09,
    friction: 0.83,
    adhesion: 0.15,
    compression: 0.22,
    fracture: 0.49,
    kick: 0.92,
    moisture: 0.24,
  },
  {
    type: 3,
    name: '裂纹条',
    diameter: 6,
    pieces: 1,
    nodes: 19,
    bend: 0.56,
    viscosity: 0.12,
    friction: 1.04,
    adhesion: 0.46,
    compression: 0.43,
    fracture: 0.62,
    kick: 0.76,
    moisture: 0.39,
  },
  {
    type: 4,
    name: '柔软条',
    diameter: 9,
    pieces: 1,
    nodes: 19,
    bend: 1,
    viscosity: 0.16,
    friction: 1.3,
    adhesion: 1,
    compression: 0.65,
    fracture: 1.18,
    kick: 0.56,
    moisture: 0.7,
  },
  {
    type: 5,
    name: '软团',
    diameter: 6,
    pieces: 3,
    nodes: 4,
    bend: 2.7,
    viscosity: 0.28,
    friction: 1.74,
    adhesion: 1.6,
    compression: 0.74,
    fracture: Infinity,
    kick: 0.32,
    moisture: 0.93,
  },
]

export function selectType(settings, type) {
  settings.type = type
  settings.diameter = profiles[type - 1].diameter
}

export function adjustDiameter(settings, step) {
  settings.diameter = Math.max(2, Math.min(10, settings.diameter + step))
}
