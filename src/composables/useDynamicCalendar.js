import { ref } from 'vue'
import {
  drawMonthFrame,
  loadMonthBitmaps,
  closeBitmaps
} from './useExport'

const FINAL_HOLD_MS = 2200

export function useDynamicCalendar(canvasRef) {
  const ready = ref(false)
  const playing = ref(false)
  const progress = ref(0)
  const error = ref('')
  const photoCount = ref(0)

  let bitmaps = {}
  let backgroundBitmap = null
  let orderedKeys = []
  let frameId = 0
  let generation = 0
  let startedAt = 0
  let intervalMs = 250
  let fadeMs = 150
  let totalDuration = 0
  let currentBpm = 120
  let currentPhotosPerBeat = 2
  let frameConfig = null

  function releaseResources() {
    closeBitmaps(bitmaps)
    bitmaps = {}
    backgroundBitmap?.close?.()
    backgroundBitmap = null
  }

  function cancelFrame() {
    if (frameId) cancelAnimationFrame(frameId)
    frameId = 0
  }

  function makeOpacities(elapsed) {
    const values = {}
    orderedKeys.forEach((key, index) => {
      const start = index * intervalMs
      values[key] = Math.max(0, Math.min(1, (elapsed - start) / fadeMs))
    })
    return values
  }

  async function drawAt(elapsed) {
    const canvas = canvasRef?.value
    if (!canvas || !frameConfig) return
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('当前浏览器无法创建画布')
    await drawMonthFrame(ctx, {
      ...frameConfig,
      bitmaps,
      backgroundBitmap,
      photoOpacities: makeOpacities(elapsed)
    })
  }

  async function prepare(options) {
    const task = ++generation
    cancelFrame()
    playing.value = false
    ready.value = false
    error.value = ''
    progress.value = 0
    frameConfig = null
    releaseResources()

    const {
      year, month, cells, photos, style, template, filterCss,
      bpm = 120, photosPerBeat = 2
    } = options || {}

    const prefix = `${year}-${String(month).padStart(2, '0')}-`
    const requestedKeys = Object.keys(photos || {})
      .filter(key => key.startsWith(prefix) && photos[key]?.blob)
      .sort((a, b) => a.localeCompare(b))

    orderedKeys = requestedKeys
    photoCount.value = requestedKeys.length
    if (!requestedKeys.length) {
      error.value = '这个月还没有照片，添加照片后即可制作动态月历'
      return false
    }

    const safeBpm = Math.max(1, Number(bpm) || 120)
    const safeGroupSize = [2, 3, 4].includes(Number(photosPerBeat))
      ? Number(photosPerBeat)
      : 2
    currentBpm = safeBpm
    currentPhotosPerBeat = safeGroupSize
    intervalMs = 60000 / currentBpm / currentPhotosPerBeat
    fadeMs = Math.min(intervalMs * 0.7, 150)

    try {
      const loadedBitmaps = await loadMonthBitmaps(year, month, photos)
      if (task !== generation) {
        closeBitmaps(loadedBitmaps)
        return false
      }
      bitmaps = loadedBitmaps
      orderedKeys = requestedKeys.filter(key => bitmaps[key])
      photoCount.value = orderedKeys.length
      if (!orderedKeys.length) throw new Error('照片读取失败，请重新选择照片后再试')

      let loadedBackground = null
      if (style?.backgroundImageBlob) {
        try {
          loadedBackground = await createImageBitmap(style.backgroundImageBlob)
        } catch {
          loadedBackground = null
        }
      }
      if (task !== generation) {
        closeBitmaps(loadedBitmaps)
        loadedBackground?.close?.()
        return false
      }
      backgroundBitmap = loadedBackground

      totalDuration = (orderedKeys.length - 1) * intervalMs + fadeMs + FINAL_HOLD_MS
      frameConfig = { year, month, cells, style, template, filterCss }
      await drawAt(0)
      if (task !== generation) return false
      ready.value = true
      return true
    } catch (err) {
      if (task === generation) {
        releaseResources()
        error.value = err?.message || '动态月历预览生成失败，请重试'
        ready.value = false
      }
      return false
    }
  }

  function play(options = {}) {
    if (!ready.value || !orderedKeys.length || playing.value) return

    const requestedBpm = Number(options.bpm ?? currentBpm)
    const requestedGroupSize = Number(options.photosPerBeat ?? currentPhotosPerBeat)
    currentBpm = Math.max(1, requestedBpm || 120)
    currentPhotosPerBeat = [2, 3, 4].includes(requestedGroupSize) ? requestedGroupSize : 2
    intervalMs = 60000 / currentBpm / currentPhotosPerBeat
    fadeMs = Math.min(intervalMs * 0.7, 150)
    totalDuration = (orderedKeys.length - 1) * intervalMs + fadeMs + FINAL_HOLD_MS

    cancelFrame()
    playing.value = true
    startedAt = performance.now()
    const task = generation

    const tick = async now => {
      if (task !== generation || !playing.value) return
      const elapsed = Math.min(totalDuration, now - startedAt)
      try {
        await drawAt(elapsed)
        progress.value = totalDuration ? Math.min(1, elapsed / totalDuration) : 1
      } catch (err) {
        error.value = err?.message || '动态预览播放失败'
        playing.value = false
        cancelFrame()
        return
      }

      if (task !== generation || !playing.value) return
      if (elapsed < totalDuration) {
        frameId = requestAnimationFrame(tick)
      } else {
        playing.value = false
        progress.value = 1
        frameId = 0
      }
    }

    frameId = requestAnimationFrame(tick)
  }

  async function replay(options = {}) {
    if (!ready.value) return
    cancelFrame()
    playing.value = false
    progress.value = 0
    try {
      await drawAt(0)
      play(options)
    } catch (err) {
      error.value = err?.message || '动态预览播放失败'
    }
  }

  function stop() {
    generation++
    cancelFrame()
    playing.value = false
    ready.value = false
    progress.value = 0
    frameConfig = null
    orderedKeys = []
    photoCount.value = 0
    releaseResources()
  }

  return {
    ready, playing, progress, error, photoCount,
    prepare, play, replay, stop
  }
}
