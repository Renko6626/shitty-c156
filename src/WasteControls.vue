<script setup>
import { ref } from 'vue'
import { profiles, selectType, adjustDiameter } from './waste/profiles.js'

defineProps({ settings: Object })
const open = ref(false)
</script>

<template>
  <section class="waste-controls" aria-label="排便设置" @keydown.esc="open = false">
    <button
      class="toggle"
      :aria-expanded="open"
      @click="open = !open"
      title="按 1–5 切换形态，按 [ ] 调整直径"
    >
      <b>{{ settings.type }}</b>
      {{ profiles[settings.type - 1].name }}
      <span>Ø {{ settings.diameter }} cm</span>
      <svg width="12" height="8" viewBox="0 0 12 8" fill="none" :class="{ up: open }" aria-hidden="true">
        <path d="M1 1l5 5 5-5" stroke="currentColor" stroke-width="1.5" />
      </svg>
    </button>
    <div v-if="open" class="settings">
      <div class="types">
        <button
          v-for="profile in profiles"
          :key="profile.type"
          :aria-pressed="settings.type === profile.type"
          @click="selectType(settings, profile.type)"
        >
          <b>{{ profile.type }}</b>{{ profile.name }}
        </button>
      </div>
      <div class="diameter">
        <span>直径</span>
        <button
          aria-label="减小直径"
          :disabled="settings.diameter <= 2"
          @click="adjustDiameter(settings, -1)"
        >
          −
        </button>
        <strong>{{ settings.diameter }} cm</strong>
        <button
          aria-label="增大直径"
          :disabled="settings.diameter >= 10"
          @click="adjustDiameter(settings, 1)"
        >
          +
        </button>
      </div>
      <small>1 – 5 切换形态　 [　] 调整直径</small>
    </div>
  </section>
</template>

<style scoped>
.waste-controls {
  position: absolute;
  top: calc(var(--gap) + 149px);
  left: var(--gap);
  font-size: 12px;
  color: #e0eae3;
  font-variant-numeric: tabular-nums;
  z-index: 1;
}
.toggle,
.settings {
  padding: 8px 11px;
  border-radius: 6px;
  border: 1px solid var(--line);
  background: var(--glass);
  box-shadow: 0 5px 18px #07121533;
}
.toggle {
  gap: 9px;
}
.toggle span {
  color: #b4c8c5;
}
.toggle b,
.toggle svg {
  color: var(--amber);
}
.up {
  transform: rotate(180deg);
}
b {
  font:
    bold 15px Consolas,
    monospace;
}
.settings {
  margin-top: 6px;
  padding: 10px;
}
.types,
.diameter {
  display: flex;
  align-items: center;
  gap: 4px;
}
.types button {
  flex-direction: column;
  gap: 5px;
  border-radius: 4px;
  padding: 8px 5px;
  width: 51px;
  background: #aac9c911;
  border: 1px solid transparent;
}
.types button[aria-pressed='true'] {
  color: var(--amber);
  border-color: #ffab427f;
  background: #ffab4216;
}
.diameter {
  margin-top: 10px;
}
.diameter span {
  flex: 1;
  padding-left: 5px;
}
.diameter strong {
  margin: 0;
  text-align: center;
  width: 62px;
  letter-spacing: 0;
  font:
    bold 14px Consolas,
    monospace;
}
.diameter button {
  background: #aac9c911;
  border-radius: 4px;
  width: 35px;
  height: 32px;
  font-size: 19px;
}
button:disabled {
  opacity: 0.3;
}
small {
  display: block;
  color: #a9bfbc;
  margin: 9px 4px 2px;
  font-size: 11px;
}
@media (pointer: coarse), (max-width: 720px) {
  .waste-controls {
    top: calc(var(--gap) + 108px);
  }
  .toggle {
    gap: 7px;
    padding: 7px 10px;
  }
  small {
    display: none;
  }
}
@media (max-height: 480px) and (min-width: 490px) {
  .settings {
    position: absolute;
    left: 100%;
    top: -68px;
    margin-left: 6px;
  }
}
</style>
