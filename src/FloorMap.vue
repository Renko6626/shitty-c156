<script setup>
import { walls, windows, shutters, hatches, outline } from './plan.js'
import { lowerOutline, lowerWalls } from './basement.js'
import { computed } from 'vue'
const props = defineProps({ hud: Object, bearing: Number })
defineEmits(['toggle'])
const footprint = computed(() =>
  (props.hud.below ? lowerOutline : outline).map((point) => point.join(',')).join(' '),
)
const lowerLabels = [
  [-2.89, 1, '楼梯厅'],
  [-6.72, 1.89, '通道'],
  [1.6, 1.8, '上楼'],
]
const labels = [
  [-0.8, -7.2, '北侧车库'],
  [5.65, -8.6, '准备间'],
  [5.65, -5.86, '冲淋'],
  [2.23, -2.4, '水电间'],
  [2.18, 1.82, '楼梯'],
  [5.36, 3.32, '休息室'],
  [-3.86, 5.78, '厕所'],
  [-1.45, 5.55, '楼梯'],
  [-5.1, 10.1, '咖啡厅'],
  [3.24, 9.62, '后厨'],
  [2.5, 14.58, '工具间'],
  [6.62, 13.35, '汽修库'],
]
const mapLines = computed(() =>
  (props.hud.below ? lowerWalls : [...walls, ...windows, ...shutters, ...hatches]).map((b) => ({
    stroke: hatches.includes(b) ? '#ffb454' : windows.includes(b) ? '#7acedc' : '#d9e6dd',
    x1: b.x - (b.cos * b.length) / 2,
    y1: b.z - (b.sin * b.length) / 2,
    x2: b.x + (b.cos * b.length) / 2,
    y2: b.z + (b.sin * b.length) / 2,
  })),
)
</script>
<template>
  <button
    class="map"
    :class="{ expanded: hud.overview }"
    :title="hud.overview ? '收起地图 (M)' : '展开地图 (M)'"
    :aria-pressed="hud.overview"
    @click="$emit('toggle')"
  >
    <svg :viewBox="hud.below ? '-12 -10 17 20' : '-12 -12 23 30'" fill="none" aria-hidden="true">
      <polygon :points="footprint" fill="#405657" />
      <line v-for="(line, i) in mapLines" :key="i" v-bind="line" stroke-width=".24" />
      <g v-if="hud.overview" fill="#fff8e6" font-size=".79" text-anchor="middle">
        <text v-for="[x, z, name] in hud.below ? lowerLabels : labels" :key="x" :x="x" :y="z + 0.28">
          {{ name }}
        </text>
      </g>
      <g
        :transform="
          'translate(' +
          hud.x +
          ' ' +
          hud.z +
          ') scale(' +
          (hud.overview ? 0.36 : hud.below ? 0.67 : 1) +
          ')'
        "
      >
        <circle r="1.65" fill="#ff941b55" />
        <path :transform="'rotate(' + bearing + ')'" fill="#ffbd60" d="M0 -2.6 .82 -1.2H-.82Z" />
        <circle r=".82" fill="#ff9e31" stroke="white" stroke-width=".26" />
      </g>
    </svg>
    <span
      ><kbd>M</kbd>{{ hud.overview ? '收起地图' : '楼层地图' }}
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6">
        <path d="M1 6V1H6M10 1H15V6M15 10V15H10M6 15H1V10" />
      </svg>
    </span>
  </button>
</template>
<style scoped>
.map {
  right: var(--gap);
  top: var(--gap);
  flex-direction: column;
  width: 144px;
  padding: 10px 12px 0;
}
.map > svg {
  height: 148px;
  width: 100%;
}
.map span {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  justify-content: space-between;
  padding: 9px 0 10px;
  font-size: 12px;
  border-top: 1px solid var(--line);
}
@media (pointer: coarse), (max-width: 720px) {
  .map kbd {
    display: none;
  }
  .map {
    width: 96px;
    padding: 6px 8px 0;
  }
  .map > svg {
    height: 95px;
  }
  .map span {
    padding: 5px 0;
    font-size: 11px;
  }
}
@media (max-height: 530px) {
  .map > svg {
    height: 76px;
  }
}
.map.expanded {
  z-index: 3;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: min(78vw, 52vh);
  background: #102329fa;
  box-shadow: 0 0 0 100vmax #06141888;
}
.map.expanded > svg {
  height: auto;
  width: 100%;
  aspect-ratio: 23/30;
}
</style>
