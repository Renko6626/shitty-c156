<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { createGame } from './game.js'
import { start } from './plan.js'
import WasteControls from './WasteControls.vue'
import { selectType } from './waste/profiles.js'
import FloorMap from './FloorMap.vue'

const canvas = ref(null)
const hud = reactive({
  ...start,
  yaw: 0,
  overview: false,
  firstPerson: false,
  pose: 'stand',
  count: 0,
  room: '咖啡厅主厅',
  prompt: '',
})
selectType(hud, 4)
const failed = ref(false)

const stick = reactive({ x: 0, y: 0 })
const bearing = computed(() => Math.round((-hud.yaw * 180) / Math.PI))
const compass = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
const compassMarks = computed(() => {
  const center = Math.round(bearing.value / 15)
  return Array.from({ length: 13 }, (_, i) => {
    const tick = center + i - 6
    return { x: (tick * 15 - bearing.value) * 1.65, name: compass[(((tick % 24) + 24) % 24) / 3] }
  })
})

let game
onMounted(() => {
  try {
    game = createGame(canvas.value, hud)
  } catch (error) {
    failed.value = true
    console.error(error)
  }
})
onUnmounted(() => game?.dispose())

function adjustStick(e) {
  const pad = e.currentTarget
  if (e.type === 'pointerdown') pad.setPointerCapture(e.pointerId)
  if (!pad.hasPointerCapture(e.pointerId)) return
  const b = pad.getBoundingClientRect()
  const dx = e.clientX - b.left - b.width / 2,
    dy = e.clientY - b.top - b.height / 2
  const scale = 32 / Math.max(32, Math.hypot(dx, dy))
  stick.x = dx * scale
  stick.y = dy * scale
  game.stick.x = stick.x / 32
  game.stick.z = stick.y / 32
}
function releaseStick() {
  stick.x = stick.y = game.stick.x = game.stick.z = 0
}
</script>

<template>
  <main>
    <canvas ref="canvas" aria-label="C156 掩体"></canvas>
    <div class="shade"></div>
    <p v-if="failed" role="alert">三维场景未能启动。请检查浏览器是否支持 WebGL 2 和硬件加速。</p>
    <template v-else>
      <header>
        <svg viewBox="0 0 48 52" width="43" fill="currentColor" aria-hidden="true">
          <path fill-rule="evenodd" d="M24 0 47 13V39L24 52 1 39V13ZM24 6 6 16V36L24 46 42 36V16Z" />
          <path d="M24 11 37 19V25L24 18 11 25V19ZM24 22 37 29V34L28 39V31L24 29 20 31V39L11 34V29Z" />
        </svg>
        <div>
          <div class="id">
            C156 <span>{{ hud.below ? '地下 B1' : '地上层' }}</span>
          </div>
          <strong>{{ hud.room }}</strong>
        </div>
      </header>
      <button
        class="score"
        :class="{ active: hud.active }"
        title="按住空格连续排便"
        @pointerdown="
          (e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            game.hold(true)
          }
        "
        @lostpointercapture="game.hold(false)"
        :disabled="hud.overview"
      >
        <svg viewBox="0 0 40 36" width="34" aria-hidden="true">
          <path
            d="M6 23Q3 17 11 14Q9 9 15 8Q22 7 18 1Q31 3 29 14Q36 15 34 23C43 27 38 35 32 35H8C1 35 -3 27 6 23Z"
            fill="#f1a34e"
          />
          <path
            d="M6 23Q13 26 19 24M11 14Q15 16 21 15"
            fill="none"
            stroke="#b96a29"
            stroke-width="2"
            stroke-linecap="round"
          />
          <circle cx="15" cy="21" r="2" />
          <circle cx="26" cy="21" r="2" />
          <path d="M17 26Q20 31 24 26Z" fill="#402f1a" />
        </svg>
        <b :key="hud.count">{{ hud.count }}</b>
        <span>本局排便</span>
        <i v-if="hud.count" :key="'point' + hud.count">+1</i>
      </button>

      <WasteControls v-if="!hud.overview" :settings="hud" />
      <div v-show="!hud.overview" class="compass" aria-hidden="true">
        <span v-for="(m, i) in compassMarks" :key="i" :style="{ transform: 'translateX(' + m.x + 'px)' }">{{
          m.name
        }}</span>
      </div>

      <FloorMap :hud="hud" :bearing="bearing" @toggle="game.overview()" />

      <button v-if="hud.prompt && !hud.overview" class="action" @click="game.interact()">
        <kbd v-if="hud.actionable">E</kbd>{{ hud.prompt }}
      </button>
      <div v-show="!hud.overview" class="guide">
        <span><kbd>W A S D</kbd>移动</span><span><kbd>Shift</kbd>奔跑</span>
        <span><kbd>C</kbd>{{ hud.pose === 'stand' ? '蹲下' : '起身' }}</span
        ><span><kbd>E</kbd>交互</span><span><kbd>空格</kbd>按住连拉</span><span><kbd>V</kbd>切换视角</span>
        <span
          ><svg
            width="15"
            height="21"
            viewBox="0 0 16 22"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          >
            <rect x="1" y="1" width="14" height="20" rx="7" />
            <path d="M8 4V9" /></svg
          >拖动环视</span
        >
      </div>
      <div
        class="stick"
        @pointerdown="adjustStick"
        @pointermove="adjustStick"
        @lostpointercapture="releaseStick"
      >
        <i :style="{ transform: 'translate(' + stick.x + 'px,' + stick.y + 'px)' }"></i>
      </div>
      <button
        v-if="!hud.overview"
        class="relieve"
        @pointerdown="
          (e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            game.hold(true)
          }
        "
        @lostpointercapture="game.hold(false)"
      >
        按住连拉
      </button>
      <button v-if="!hud.overview" class="posture" @click="game.crouch()">
        {{ hud.pose === 'stand' ? '蹲下' : '起身' }}
      </button>
      <nav aria-label="镜头控制">
        <button class="mode" title="切换第一人称 / 越肩视角 (V)" @click="game.changeView()">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
          >
            <path d="M2 8V3H7M17 3H22V8M22 16V21H17M7 21H2V16" />
            <circle cx="12" cy="12" r="4" />
          </svg>
          {{ hud.firstPerson ? '第一人称' : '越肩' }}
        </button>
        <button title="重置视角 (R)" @click="game.reset()">
          <svg viewBox="0 0 24 24" width="21" fill="none" stroke="currentColor" stroke-width="1.8">
            <circle cx="12" cy="12" r="7" />
            <circle cx="12" cy="12" r="1.5" />
            <path d="M12 1V7M12 17V23M1 12H7M17 12H23" />
          </svg>
        </button>
        <button v-if="!hud.firstPerson" title="缩小" @click="game.zoom(1.2)">−</button>
        <button v-if="!hud.firstPerson" title="放大" @click="game.zoom(1 / 1.2)">+</button>
      </nav>
    </template>
  </main>
</template>

<style>
:root {
  color: #f2f3ed;
  background: #14242a;
  font-family: 'Segoe UI', 'Microsoft YaHei', sans-serif;
  --glass: #0f2026eb;
  --amber: #ffab42;
  --line: #aecac447;
  --gap: clamp(14px, 2vw, 30px);
}
* {
  box-sizing: border-box;
}
body {
  margin: 0;
  overflow: hidden;
}
main,
canvas,
.shade {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
  user-select: none;
}
canvas {
  cursor: grab;
}
canvas:active {
  cursor: grabbing;
}
.shade {
  pointer-events: none;
  background: radial-gradient(ellipse at 50% 48%, transparent 46%, #06121733 80%, #021017a1 117%);
}
header,
.guide,
nav,
button,
.stick {
  display: flex;
  align-items: center;
}
header,
.guide,
nav,
.map,
.action,
.stick {
  position: absolute;
  background: var(--glass);
  border: 1px solid var(--line);
  box-shadow: 0 5px 18px #07121533;
  border-radius: 6px;
}
header {
  top: var(--gap);
  left: var(--gap);
  padding: 13px 22px 13px 14px;
  gap: 13px;
  pointer-events: none;
}
header svg {
  color: var(--amber);
}
.id {
  font: bold 23px/1 Arial;
  letter-spacing: 0.5px;
  display: flex;
  gap: 10px;
  align-items: center;
}
.id span {
  font:
    600 11px 'Microsoft YaHei',
    sans-serif;
  color: var(--amber);
  border-left: 1px solid var(--line);
  padding-left: 10px;
  letter-spacing: 1.5px;
}
strong {
  display: block;
  color: #d5e2de;
  font-size: 14px;
  font-weight: 500;
  margin-top: 4px;
  letter-spacing: 1.4px;
}
button {
  font: inherit;
  color: inherit;
  cursor: pointer;
  justify-content: center;
  background: none;
  border: none;
  padding: 0;
  touch-action: manipulation;
}
button:hover,
button:focus-visible,
.map[aria-pressed='true'] {
  color: var(--amber);
  background-color: #1d3339;
  outline-color: var(--amber);
}

.compass {
  position: absolute;
  width: 280px;
  top: var(--gap);
  left: 50%;
  transform: translateX(-50%);
  height: 48px;
  mask-image: linear-gradient(90deg, transparent, black 22% 78%, transparent);
  pointer-events: none;
  filter: drop-shadow(0 1px 3px #000);
  background: linear-gradient(180deg, #14272a88, transparent);
}
.compass span {
  position: absolute;
  left: 50%;
  top: 19px;
  font-size: 12px;
  width: 40px;
  margin-left: -20px;
  text-align: center;
  font-weight: bold;
  text-shadow: 0 1px 2px #06151c;
}
.compass span:before {
  display: block;
  content: '';
  width: 1px;
  height: 5px;
  margin: -8px auto 4px;
  background: #fff;
}
.compass:after {
  content: '';
  position: absolute;
  top: 0;
  left: calc(50% - 5px);
  border: 5px solid transparent;
  border-top: 8px solid var(--amber);
}
.guide {
  bottom: var(--gap);
  left: var(--gap);
  gap: 20px;
  font-size: 12px;
  color: #d6e2e3;
  padding: 12px 16px;
  pointer-events: none;
}
.guide span {
  display: flex;
  align-items: center;
  gap: 7px;
}
kbd {
  font:
    600 12px/1.5 Consolas,
    monospace;
  color: #fff;
  border: 1px solid #afc5c55e;
  border-radius: 4px;
  box-shadow: 0 1px #afc5c55e;
  min-width: 20px;
  text-align: center;
  padding: 0 5px;
  background: #acc8cf19;
}
nav {
  bottom: var(--gap);
  right: var(--gap);
  overflow: hidden;
}
nav button {
  width: 46px;
  height: 44px;
  font: 22px Arial;
}
nav button + button {
  border-left: 1px solid var(--line);
}
.action {
  left: 50%;
  bottom: 24%;
  transform: translateX(-50%);
  white-space: nowrap;
  gap: 10px;
  padding: 9px 15px;
  font-size: 14px;
  border-color: #ffad41aa;
}
.action kbd {
  color: #192124;
  background: var(--amber);
  border: none;
}
.stick {
  display: none;
}
p {
  position: absolute;
  top: 40%;
  text-align: center;
  width: 100%;
}
@media (pointer: coarse), (max-width: 720px) {
  .guide,
  .compass {
    display: none;
  }
  .stick {
    display: flex;
    justify-content: center;
    bottom: 24px;
    left: 24px;
    width: 108px;
    height: 108px;
    border-radius: 50%;
    background: #10212577;
    touch-action: none;
    border: 2px solid #dae9e491;
  }
  .stick i {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: #fff9;
    border: 2px solid #fff;
  }

  header {
    padding: 9px 10px;
    gap: 8px;
  }
  header svg {
    width: 30px;
    height: 36px;
  }
  .id {
    font-size: 17px;
  }
  strong {
    font-size: 12px;
  }
  .action {
    bottom: 29%;
    left: auto;
    right: var(--gap);
    transform: none;
  }
}
@media (max-height: 530px) {
  .action {
    bottom: 22%;
  }
}
nav .mode {
  width: auto;
  padding: 0 14px;
  gap: 7px;
  font:
    600 13px 'Microsoft YaHei',
    sans-serif;
  color: var(--amber);
}

@media (max-width: 820px) {
  .guide span:last-child {
    display: none;
  }
  nav button {
    width: 36px;
  }
  nav .mode {
    padding: 0 8px;
  }
}
.posture {
  display: none;
}
@media (pointer: coarse), (max-width: 720px) {
  .posture {
    display: flex;
    position: absolute;
    bottom: calc(var(--gap) + 58px);
    right: var(--gap);
    padding: 9px 14px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--glass);
    font-size: 14px;
  }
  .action {
    bottom: calc(var(--gap) + 112px);
  }
}
@media (max-width: 900px) {
  .guide span:last-child {
    display: none;
  }
}
.score {
  position: absolute;
  top: calc(var(--gap) + 91px);
  left: var(--gap);
  gap: 10px;
  padding: 8px 14px;
  border-radius: 6px;
  background: var(--glass);
  border: 1px solid var(--line);
  touch-action: none;
}
.score.active {
  border-color: #ffbd5a;
}
.score b {
  font:
    bold 24px/1 Consolas,
    monospace;
  color: var(--amber);
  animation: pop 0.24s ease-out;
}
.score span {
  font-size: 12px;
  color: #dae2db;
}
.score i {
  position: absolute;
  left: 100%;
  padding-left: 8px;
  color: var(--amber);
  font-weight: 700;
  text-shadow: 0 1px 3px #121212;
  animation: up 0.75s both;
}
@keyframes pop {
  from {
    transform: scale(1.45);
  }
  to {
    transform: scale(1);
  }
}
@keyframes up {
  0% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translateY(-25px);
  }
}
.relieve {
  display: none;
}
@media (max-width: 980px) {
  .guide span:last-child {
    display: none;
  }
}
@media (pointer: coarse), (max-width: 720px) {
  .score {
    top: calc(var(--gap) + 64px);
    padding: 5px 10px;
    gap: 6px;
  }
  .score svg {
    width: 24px;
  }
  .score span {
    display: none;
  }
  .relieve {
    display: flex;
    position: absolute;
    right: calc(var(--gap) + 71px);
    bottom: calc(var(--gap) + 58px);
    touch-action: none;
    padding: 9px 14px;
    border-radius: 6px;
    font-weight: bold;
    background: var(--amber);
    color: #12202a;
    border: 1px solid #ffe3b7;
    font-size: 14px;
  }
}
</style>
