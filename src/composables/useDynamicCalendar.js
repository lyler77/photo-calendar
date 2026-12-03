import { ref } from 'vue'
import {
  drawMonthFrame,
  loadMonthBitmaps,
  closeBitmaps
} from './useExport'

const FINAL_HOLD_MS = 2200
const FRAME_RATE = 30
const MP4_MIME_TYPES = [
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4'
]

export function useDynamicCalendar(canvasRef) {
  const ready = ref(false)
  const playing = ref(false)
  const recording = ref(false)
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
  let activeRecorder = null
  let activeStream = null
  let rejectActivePlayback = null

  function releaseResources() {
    closeBitmaps(bitmaps)
    bitmaps = {}
    backgroundBitmap?.close?.()
    backgroundBitmap = null
  }

  function stopRecordingResources() {
    const recorder = activeRecorder
    activeRecorder = null
    if (recorder && recorder.state !== 'inactive') {
      try { recorder.stop() } catch {}
    }
    activeStream?.getTracks?.().forEach(track => track.stop())
    activeStream = null
    recording.value = false
  }

  function cancelFrame() {
    if (frameId) cancelAnimationFrame(frameId)
    frameId = 0
    if (rejectActivePlayback) {
      const reject = rejectActivePlayback
      rejectActivePlayback = null
      reject(new Error('播放已取消'))
    }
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
    stopRecordingResources()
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

  function applyTimelineOptions(options = {}) {
    const requestedBpm = Number(options.bpm ?? currentBpm)
    const requestedGroupSize = Number(options.photosPerBeat ?? currentPhotosPerBeat)
    currentBpm = Math.max(1, requestedBpm || 120)
    currentPhotosPerBeat = [2, 3, 4].includes(requestedGroupSize) ? requestedGroupSize : 2
    intervalMs = 60000 / currentBpm / currentPhotosPerBeat
    fadeMs = Math.min(intervalMs * 0.7, 150)
    totalDuration = (orderedKeys.length - 1) * intervalMs + fadeMs + FINAL_HOLD_MS
  }

  function play(options = {}) {
    if (!ready.value || !orderedKeys.length || playing.value) {
      return Promise.reject(new Error('动态月历尚未准备好'))
    }

    applyTimelineOptions(options)
    cancelFrame()
    playing.value = true
    progress.value = 0
    startedAt = performance.now()
    const task = generation

    return new Promise((resolve, reject) => {
      const finish = err => {
        if (!rejectActivePlayback) return
        rejectActivePlayback = null
        if (err) reject(err)
        else resolve()
      }
      rejectActivePlayback = err => finish(err)

      const tick = async now => {
        if (task !== generation || !playing.value) {
          frameId = 0
          finish(new Error('播放已取消'))
          return
        }
        const elapsed = Math.min(totalDuration, now - startedAt)
        try {
          await drawAt(elapsed)
          progress.value = totalDuration ? Math.min(1, elapsed / totalDuration) : 1
        } catch (err) {
          error.value = err?.message || '动态预览播放失败'
          playing.value = false
          frameId = 0
          finish(err)
          return
        }

        if (task !== generation || !playing.value) {
          frameId = 0
          finish(new Error('播放已取消'))
          return
        }
        if (elapsed < totalDuration) {
          frameId = requestAnimationFrame(tick)
        } else {
          playing.value = false
          progress.value = 1
          frameId = 0
          finish()
        }
      }

      frameId = requestAnimationFrame(tick)
    })
  }

  async function replay(options = {}) {
    if (!ready.value) return
    cancelFrame()
    playing.value = false
    progress.value = 0
    try {
      await drawAt(0)
      await play(options)
    } catch (err) {
      if (err?.message !== '播放已取消') error.value = err?.message || '动态预览播放失败'
    }
  }

  function getSupportedMp4Type() {
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('当前浏览器不支持视频录制，请使用最新版 Safari 或 Chrome')
    }
    if (typeof MediaRecorder.isTypeSupported !== 'function') {
      throw new Error('当前浏览器暂无法确认 MP4 编码支持情况')
    }
    const mimeType = MP4_MIME_TYPES.find(type => MediaRecorder.isTypeSupported(type))
    if (!mimeType) {
      throw new Error('当前浏览器不支持 MP4 视频导出，请使用最新版 iPhone Safari 或桌面 Chrome')
    }
    return mimeType
  }

  async function record(options = {}) {
    if (!ready.value || !orderedKeys.length) {
      throw new Error('请先等待动态月历预览准备完成')
    }
    if (playing.value || recording.value) {
      throw new Error('动态月历正在播放，请稍后再试')
    }

    const canvas = canvasRef?.value
    if (!canvas || typeof canvas.captureStream !== 'function') {
      throw new Error('当前浏览器不支持画布视频录制')
    }

    const mimeType = getSupportedMp4Type()
    const task = generation
    let stream
    let recorder
    let chunks = []

    try {
      // 确保录制开始前，画布已绘制完整月历的首帧。
      await drawAt(0)
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))

      stream = canvas.captureStream(FRAME_RATE)
      recorder = new MediaRecorder(stream, { mimeType })
      activeStream = stream
      activeRecorder = recorder
      recording.value = true
      error.value = ''

      const result = new Promise((resolve, reject) => {
        recorder.ondataavailable = event => {
          if (event.data?.size) chunks.push(event.data)
        }
        recorder.onerror = event => {
          reject(event.error || new Error('视频录制失败，请重试'))
          playing.value = false
          cancelFrame()
          if (recorder.state !== 'inactive') {
            try { recorder.stop() } catch {}
          }
        }
        recorder.onstop = () => {
          if (task !== generation) {
            reject(new Error('视频导出已取消'))
            return
          }
          const blob = new Blob(chunks, { type: recorder.mimeType || mimeType })
          if (!blob.size) {
            reject(new Error('生成的视频文件为空，请重试'))
          } else if (!blob.type.toLowerCase().startsWith('video/mp4')) {
            reject(new Error('浏览器返回的文件不是 MP4，已取消保存以避免格式错误'))
          } else {
            resolve(blob)
          }
        }
      })
      const settledResult = result.then(
        blob => ({ blob }),
        err => ({ error: err })
      )

      recorder.start(250)
      await play(options)
      if (recorder.state !== 'inactive') recorder.stop()
      const outcome = await settledResult
      if (outcome.error) throw outcome.error
      return outcome.blob
    } catch (err) {
      if (recorder && recorder.state !== 'inactive') {
        try { recorder.stop() } catch {}
      }
      throw err
    } finally {
      stream?.getTracks?.().forEach(track => track.stop())
      if (activeRecorder === recorder) activeRecorder = null
      if (activeStream === stream) activeStream = null
      recording.value = false
    }
  }

  function stop() {
    generation++
    cancelFrame()
    stopRecordingResources()
    playing.value = false
    ready.value = false
    progress.value = 0
    frameConfig = null
    orderedKeys = []
    photoCount.value = 0
    releaseResources()
  }

  return {
    ready, playing, recording, progress, error, photoCount,
    prepare, play, replay, record, stop
  }
}
