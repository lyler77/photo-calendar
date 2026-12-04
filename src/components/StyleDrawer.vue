<script setup>
import { computed, ref } from 'vue'
import { TEMPLATES, TEMPLATE_COLORS, SELECTABLE_TEMPLATES } from '../composables/useStyle'

const props = defineProps({
  visible: { type: Boolean, default: false },
  style: { type: Object, required: true }
})
const emit = defineEmits(['apply-template', 'set-bg', 'upload-bg', 'remove-bg', 'set-overlay', 'set-overlay-mode', 'set-text-mode', 'close'])

const templates = SELECTABLE_TEMPLATES.map(id => ({ id, ...TEMPLATES[id] }))
const colors = computed(() => TEMPLATE_COLORS[props.style.templateId] || [])

const bgInput = ref(null)

function onBgChange(e) {
  const f = e.target.files?.[0]
  if (f) emit('upload-bg', f)
  e.target.value = ''
}

function onOpacityChange(e) {
  emit('set-overlay', Number(e.target.value))
}
</script>

<template>
  <Transition name="fade">
    <div v-if="visible" class="mask" @click="$emit('close')">
      <div class="sheet" @click.stop>
        <div class="handle" />

        <section>
          <h3>颜色主题</h3>
          <div class="row theme-grid">
            <button
              v-for="t in templates"
              :key="t.id"
              class="template-card"
              :class="{ active: style.templateId === t.id }"
              @click="$emit('apply-template', t.id)"
            >
              <span class="swatch" :style="{ backgroundColor: t.backgroundColor, borderColor: t.cellBorderColor }" />
              <span class="label">{{ t.name }}</span>
            </button>
          </div>
        </section>

        <section v-if="!style.backgroundImageUrl">
          <h3>背景色</h3>
          <div class="row">
            <button
              v-for="c in colors"
              :key="c"
              class="color-dot"
              :class="{ active: style.backgroundColor === c }"
              :style="{ backgroundColor: c }"
              @click="$emit('set-bg', c)"
            />
          </div>
        </section>

        <section>
          <h3>背景图</h3>
          <div class="row">
            <template v-if="style.backgroundImageUrl">
              <button class="chip danger" @click="$emit('remove-bg')">移除背景图</button>
            </template>
            <template v-else>
              <button class="chip" @click="bgInput?.click()">上传背景图</button>
              <input ref="bgInput" type="file" accept="image/*" hidden @change="onBgChange" />
            </template>
          </div>
          
          <div v-if="style.backgroundImageUrl" class="overlay-controls">
            <div class="setting-row">
              <span class="setting-label">遮罩颜色</span>
              <div class="choice-group" role="group" aria-label="遮罩颜色">
                <button class="chip" :class="{ active: style.backgroundOverlayMode !== 'light' }" @click="$emit('set-overlay-mode', 'dark')">深色</button>
                <button class="chip" :class="{ active: style.backgroundOverlayMode === 'light' }" @click="$emit('set-overlay-mode', 'light')">白色</button>
              </div>
            </div>
            <div class="setting-row">
              <span class="setting-label">文字颜色</span>
              <div class="choice-group" role="group" aria-label="文字颜色">
                <button class="chip" :class="{ active: style.backgroundTextMode === 'light' }" @click="$emit('set-text-mode', 'light')">白色</button>
                <button class="chip" :class="{ active: style.backgroundTextMode === 'dark' }" @click="$emit('set-text-mode', 'dark')">深色</button>
              </div>
            </div>
            <div class="slider-wrap">
              <span class="slider-label">遮罩强度</span>
              <input type="range" min="0" max="0.8" step="0.05" :value="style.backgroundOverlayOpacity" @input="onOpacityChange" />
            </div>
            <p class="setting-hint">调整背景明暗与文字颜色，让月历内容更清晰</p>
          </div>
        </section>

        <button class="done" @click="$emit('close')">完成</button>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
/* 前面省略... */
.mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 100;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.sheet {
  width: 100%;
  max-width: 560px;
  background: #fff;
  border-radius: 16px 16px 0 0;
  padding: 8px 18px 16px;
  padding: 8px 18px calc(16px + env(safe-area-inset-bottom, 0px));
  max-height: 80vh;
  overflow-y: auto;
}
.handle {
  width: 36px;
  height: 4px;
  background: #ddd;
  border-radius: 2px;
  margin: 6px auto 10px;
}
section {
  margin: 14px 0;
}
h3 {
  font-size: 13px;
  color: #888;
  font-weight: 500;
  margin: 0 0 10px;
}
.row {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: center;
}
.theme-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.template-card {
  width: 100%;
  min-width: 0;
  border: 2px solid transparent;
  background: #fafafa;
  border-radius: 10px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
.template-card.active {
  border-color: #ff6b6b;
}
.swatch {
  width: 100%;
  height: 40px;
  border-radius: 6px;
  border: 1px solid #eee;
}
.label {
  font-size: 12px;
  color: #333;
}
.color-dot {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 2px solid #eee;
  cursor: pointer;
  padding: 0;
}
.color-dot.active {
  border-color: #ff6b6b;
  box-shadow: 0 0 0 2px #fff inset;
}
.chip {
  padding: 8px 16px;
  border-radius: 18px;
  border: 1px solid #eee;
  background: #fafafa;
  font-size: 13px;
  color: #333;
  cursor: pointer;
}
.chip.active {
  background: #222;
  color: #fff;
  border-color: #222;
}
.chip.danger {
  color: #e54;
  border-color: #fbdcdc;
  background: #fff6f6;
}
.overlay-controls {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 14px;
  padding: 13px 12px 11px;
  border-radius: 12px;
  background: #f8f8f6;
}
.setting-row {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
}
.setting-label,
.slider-label {
  color: #777;
  font-size: 12px;
  white-space: nowrap;
}
.choice-group {
  display: flex;
  gap: 7px;
}
.choice-group .chip {
  flex: 1;
  padding: 7px 12px;
  border-radius: 8px;
  background: #fff;
  font-size: 12px;
}
.choice-group .chip.active {
  background: #292929;
  color: #fff;
  border-color: #292929;
}
.slider-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 1px 2px 0;
}
.slider-wrap input { flex: 1; min-width: 0; }
.setting-hint {
  margin: -4px 0 0 72px;
  color: #999;
  font-size: 10px;
  line-height: 1.5;
}
.done {
  width: 100%;
  margin-top: 12px;
  padding: 14px;
  border: none;
  border-radius: 10px;
  background: #222;
  color: #fff;
  font-size: 15px;
  cursor: pointer;
}
</style>