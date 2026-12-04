<script setup>
import { ref, computed, onMounted, watch, onBeforeUnmount, nextTick } from 'vue'
import CalendarGrid from './components/CalendarGrid.vue'
import PhotoActionSheet from './components/PhotoActionSheet.vue'
import PhotoViewer from './components/PhotoViewer.vue'
import SnackBar from './components/SnackBar.vue'
import StyleDrawer from './components/StyleDrawer.vue'
import ExportSheet from './components/ExportSheet.vue'
import BatchImportSheet from './components/BatchImportSheet.vue'
import FirstUseGuide from './components/FirstUseGuide.vue'
import { buildMonthGrid, prevMonth, nextMonth, formatDateKey } from './composables/useCalendar'
import { usePhotos } from './composables/usePhotos'
import { useStyle, TEMPLATES } from './composables/useStyle'
import { readShotTime } from './composables/useExif'
import { renderMonth, renderYear } from './composables/useExport'
import { useDynamicCalendar } from './composables/useDynamicCalendar'
import { track } from './composables/useTrack'
import { compressImage, loadBitmap } from './composables/useImage'
import { isXhsRuntime, saveImageToAlbum, saveVideoToAlbum, publishVideoNote, getGuideSeen, setGuideSeen } from './platform/xhs'

const now = new Date()
const year = ref(now.getFullYear())
const month = ref(now.getMonth() + 1)

const batchFileInput = ref(null)
const batchMode = ref('batch')
const batchVisible = ref(false)
const batchBusy = ref(false)
const batchItems = ref([])
const guideVisible = ref(false)
const batchAnchorDate = ref('')
const batchInitialDate = ref('')
const selectedDateKey = ref('')
const viewingUrl = ref('')
const styleDrawerVisible = ref(false)
const monthPickerVisible = ref(false)
const draftYear = ref(year.value)
const draftMonth = ref(month.value)
const yearOptions = Array.from({ length: 201 }, (_, i) => 1900 + i)
const isCurrentMonth = computed(() => {
  const current = new Date()
  return year.value === current.getFullYear() && month.value === current.getMonth() + 1
})

const exportVisible = ref(false)
const exportLoading = ref(false)
const exportError = ref('')
const exportPreviewUrl = ref('')
const exportPreviewBlob = ref(null)
const captionVisible = ref(false)
const captionText = ref('')
const xhsMode = __XHS_MINITOOL__ || isXhsRuntime()
const exportType = ref('month')
const dynamicVideoUrl = ref('')
const dynamicVideoFile = ref(null)
const dynamicCanvas = ref(null)
const dynamicBpm = ref(120)
const dynamicPhotosPerBeat = ref(2)
const {
  ready: dynamicReady, playing: dynamicPlaying, recording: dynamicRecording,
  progress: dynamicProgress, error: dynamicError, photoCount: dynamicPhotoCount,
  prepare: prepareDynamic, play: playDynamic, replay: replayDynamic,
  record: recordDynamic, stop: stopDynamic
} = useDynamicCalendar(dynamicCanvas)

const snackbar = ref(null)
const privacyVisible = ref(false)
let snackbarTimer = null
let dynamicShareWatchdog = null

const {
  style, applyTemplate, setBackgroundColor,
  setBackgroundImage, setOverlayMode, setTextMode, setOverlayOpacity, removeBackgroundImage,
  applyLoaded, getSnapshot
} = useStyle()

const { photos, init, loadError, addPreparedPhotos, removePhoto, scheduleSave, flushSave } = usePhotos({
  yearRef: year,
  monthRef: month,
  getStyleSnapshot: getSnapshot,
  onSaveError: err => {
    if (xhsMode && !isXhsRuntime()) {
      showSnackbar('当前预览环境未连接小红书容器，作品仅暂存在页面内，无法持久保存。', '', null, 6000)
    } else if (err?.name === 'QuotaExceededError' || err?.code === 22 || (xhsMode && /空间不足/.test(err?.message || ''))) {
      showSnackbar(xhsMode ? '小红书本地空间不足，请导出作品并清理空间后重试' : '存储空间不足，请导出作品后清理浏览器数据', '', null, 5000)
    } else {
      showSnackbar('草稿保存失败，请及时导出作品备份', '', null, 4000)
    }
  }
})

const currentTemplate = computed(() => TEMPLATES[style.templateId] || TEMPLATES['minimal-white'])
const currentFilterCss = 'none'
const hasBgImage = computed(() => !!style.backgroundImageUrl)
const lightBackgroundOverlay = computed(() => style.backgroundOverlayMode === 'light')
const themeTextColor = computed(() => hasBgImage.value
  ? (style.backgroundTextMode === 'dark' ? '#222222' : '#ffffff')
  : currentTemplate.value.textColor)
const themeSubColor = computed(() => hasBgImage.value
  ? (style.backgroundTextMode === 'dark' ? 'rgba(34,34,34,0.82)' : 'rgba(255,255,255,0.9)')
  : currentTemplate.value.weekLabelColor)

const cells = computed(() => buildMonthGrid(year.value, month.value))
function onDocumentVisibilityChange() {
  if (document.hidden && dynamicRecording.value) {
    stopDynamic()
    exportError.value = '页面切到后台，视频录制已中断。请保持页面在前台，重新生成视频。'
    track('dynamic_export_interrupted')
  }
}

onMounted(async () => {
  document.addEventListener('visibilitychange', onDocumentVisibilityChange)
  track('app_open')
  const loadedStyle = await init()
  if (loadedStyle) applyLoaded(loadedStyle)
  if (loadError.value) return
  if (xhsMode) {
    const seen = await getGuideSeen().catch(() => false)
    guideVisible.value = Object.keys(photos).length === 0 && !seen
  } else {
    try {
      guideVisible.value = Object.keys(photos).length === 0 &&
        localStorage.getItem('photo_calendar_guide_seen') !== '1'
    } catch {
      guideVisible.value = Object.keys(photos).length === 0
    }
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onDocumentVisibilityChange)
  stopDynamic()
  if (exportPreviewUrl.value) URL.revokeObjectURL(exportPreviewUrl.value)
  if (dynamicVideoUrl.value) URL.revokeObjectURL(dynamicVideoUrl.value)
})

watch([year, month], () => {
  scheduleSave()
})

watch(
  () => ({ ...style }),
  () => {
    scheduleSave()
    document.body.style.backgroundColor = hasBgImage.value
      ? (lightBackgroundOverlay.value ? '#fff' : '#000')
      : style.backgroundColor
  },
  { deep: true, immediate: true }
)

function goPrev() {
  const r = prevMonth(year.value, month.value)
  year.value = r.year
  month.value = r.month
  track('month_switch', { type: 'prev' })
}
function goNext() {
  const r = nextMonth(year.value, month.value)
  year.value = r.year
  month.value = r.month
  track('month_switch', { type: 'next' })
}
function goToday() {
  const d = new Date()
  year.value = d.getFullYear()
  month.value = d.getMonth() + 1
}
function openMonthPicker() {
  draftYear.value = year.value
  draftMonth.value = month.value
  monthPickerVisible.value = true
}
function confirmMonthPicker() {
  year.value = draftYear.value
  month.value = draftMonth.value
  monthPickerVisible.value = false
}
function cancelMonthPicker() {
  monthPickerVisible.value = false
}

function showSnackbar(message, actionLabel = '', onAction = null, duration = 2500) {
  snackbar.value = { message, actionLabel, onAction }
  clearTimeout(snackbarTimer)
  if (duration > 0) snackbarTimer = setTimeout(() => (snackbar.value = null), duration)
}
function closeSnackbar() {
  snackbar.value = null
  clearTimeout(snackbarTimer)
}
function onSnackbarAction() {
  const s = snackbar.value
  closeSnackbar()
  if (s?.onAction) s.onAction()
}

function openPicker(dateKey, mode = 'batch') {
  batchMode.value = mode
  batchAnchorDate.value = dateKey
  batchInitialDate.value = dateKey
  batchFileInput.value?.click()
}

function openBatchPicker() {
  batchMode.value = 'batch'
  const firstDay = year.value + '-' + String(month.value).padStart(2, '0') + '-01'
  batchAnchorDate.value = firstDay
  batchInitialDate.value = firstDay
  batchFileInput.value?.click()
}

function dismissGuide() {
  guideVisible.value = false
  if (xhsMode) {
    setGuideSeen().catch(() => {})
  } else {
    try {
      localStorage.setItem('photo_calendar_guide_seen', '1')
    } catch {
      // 浏览器禁用本地存储时，不影响照片月历的使用
    }
  }
}
function startFromGuide() {
  dismissGuide()
  openBatchPicker()
}

function releaseBatchPreviews() {
  for (const item of batchItems.value) {
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl)
  }
  batchItems.value = []
}

async function onBatchFileChange(event) {
  const files = Array.from(event.target.files || [])
  event.target.value = ''
  if (!files.length) return

  releaseBatchPreviews()
  showSnackbar('正在读取 ' + files.length + ' 张照片…', '', null, 10000)

  // 每张图片独立检查解码能力；单张不支持不会影响其他照片
  const results = await mapWithConcurrency(files, 2, async (file, index) => {
    const id = 'batch-' + Date.now() + '-' + index
    const name = file.name || ('照片 ' + (index + 1))
    try {
      if (file.type && !file.type.startsWith('image/')) {
        throw new Error('不是受支持的图片文件')
      }
      const bitmap = await loadBitmap(file)
      if (bitmap?.close) bitmap.close()
      const shotDate = batchMode.value === 'replace' ? null : await readShotTime(file)
      return {
        id,
        file,
        name,
        previewUrl: URL.createObjectURL(file),
        shotDate: shotDate ? formatDateKey(shotDate.getFullYear(), shotDate.getMonth() + 1, shotDate.getDate()) : '',
        shotTime: shotDate ? shotDate.getTime() : null,
        targetDate: batchMode.value === 'replace' ? batchAnchorDate.value : '',
        manualDate: batchMode.value === 'replace',
        error: ''
      }
    } catch (error) {
      return {
        id,
        file,
        name,
        previewUrl: '',
        shotDate: '',
        targetDate: batchMode.value === 'replace' ? batchAnchorDate.value : '',
        manualDate: batchMode.value === 'replace',
        error: '格式暂不支持或图片已损坏，请移除后换用 JPG、PNG 或 WebP'
      }
    }
  })

  // 同一天有多张照片时，默认选拍摄时间最早的一张作为当天代表照片。
  const firstByDate = new Map()
  for (const item of results) {
    if (!item.shotDate || item.error) continue
    const current = firstByDate.get(item.shotDate)
    if (!current || (item.shotTime ?? Infinity) < (current.shotTime ?? Infinity)) {
      firstByDate.set(item.shotDate, item)
    }
  }
  for (const item of results) {
    item.isRepresentative = !item.shotDate || firstByDate.get(item.shotDate) === item
  }

  batchItems.value = results
  batchVisible.value = true
  closeSnackbar()
}

function updateBatchItems(items) {
  const nextUrls = new Set(items.map(item => item.previewUrl).filter(Boolean))
  for (const item of batchItems.value) {
    if (item.previewUrl && !nextUrls.has(item.previewUrl)) URL.revokeObjectURL(item.previewUrl)
  }
  batchItems.value = items
}

function closeBatch() {
  if (batchBusy.value) return
  batchVisible.value = false
  releaseBatchPreviews()
}

async function mapWithConcurrency(items, limit, mapper) {
  const results = new Array(items.length)
  let nextIndex = 0
  async function worker() {
    while (true) {
      const index = nextIndex++
      if (index >= items.length) return
      results[index] = await mapper(items[index], index)
    }
  }
  const workerCount = Math.min(Math.max(1, limit), items.length)
  await Promise.all(Array.from({ length: workerCount }, () => worker()))
  return results
}

function reloadAfterStorageError() {
  window.location.reload()
}

async function confirmBatchImport(items) {
  const seen = new Set()
  for (const item of items) {
    if (
      item.error ||
      !item.targetDate ||
      (photos[item.targetDate] && !item.replaceExisting) ||
      seen.has(item.targetDate)
    ) {
      showSnackbar('请移除不支持的图片，并处理日期冲突后再导入')
      return
    }
    seen.add(item.targetDate)
  }

  batchBusy.value = true
  showSnackbar('正在处理照片，请稍候…', '', null, 10000)
  try {
    const results = await mapWithConcurrency(items, 2, async item => {
      try {
        const image = await compressImage(item.file, 2000)
        return { dateKey: item.targetDate, ...image, error: '' }
      } catch (error) {
        return { dateKey: item.targetDate, error: error?.message || '图片处理失败' }
      }
    })
    const succeeded = results.filter(item => !item.error)
    if (succeeded.length) {
      const saved = await addPreparedPhotos(succeeded)
      if (!saved) {
        showSnackbar('照片已加入当前页面，但本地保存失败。请先不要刷新页面，并重试导入或导出备份。', '', null, 6000)
        return
      }
      dismissGuide()
    }
    const failed = results.length - succeeded.length
    track('photo_batch_import', { count: succeeded.length, failed })
    batchVisible.value = false
    releaseBatchPreviews()
    showSnackbar(
      failed ? '成功导入 ' + succeeded.length + ' 张，' + failed + ' 张处理失败' : '已导入 ' + succeeded.length + ' 张照片',
      '', null, 3500
    )
  } catch (err) {
    console.error('批量导入失败', err)
    showSnackbar('照片处理失败，请减少数量或检查图片格式后重试', '', null, 4000)
  } finally {
    batchBusy.value = false
  }
}
function onCellClick(dateKey) {
  if (photos[dateKey]) selectedDateKey.value = dateKey
  else openPicker(dateKey)
}
function onReplace() {
  const key = selectedDateKey.value
  selectedDateKey.value = ''
  if (key) openPicker(key, 'replace')
}
function onView() {
  viewingUrl.value = photos[selectedDateKey.value]?.url || ''
  selectedDateKey.value = ''
}
async function onDelete() {
  const key = selectedDateKey.value
  selectedDateKey.value = ''
  if (!key) return
  const saved = await removePhoto(key)
  if (!saved) {
    showSnackbar('删除操作暂未保存成功，请检查存储空间后重试', '', null, 5000)
    return
  }
  track('photo_delete')
  showSnackbar('已删除', '', null, 1500)
}

function dayOf(dateKey) {
  return Number(dateKey.split('-')[2])
}

function movePhoto(fromKey, toKey) {
  const fromPhoto = photos[fromKey]
  if (!fromPhoto) return
  if (photos[toKey]) {
    if (!confirm('目标日期已有照片，确定替换吗？')) return
    removePhoto(toKey)
  }
  photos[toKey] = fromPhoto
  delete photos[fromKey]
  scheduleSave()
  showSnackbar('已移到对应日期', '', null, 1500)
}


async function onUploadBg(file) {
  showSnackbar('背景图处理中…', '', null, 3000)
  try {
    await setBackgroundImage(file)
    const saved = await flushSave()
    if (!saved) {
      showSnackbar('背景图已应用，但本地保存失败。请先不要刷新页面。', '', null, 5000)
      return
    }
    track('upload_bg')
    showSnackbar('背景图已更新', '', null, 1500)
  } catch (err) {
    showSnackbar('背景图加载失败，请换一张试试', '', null, 3000)
  }
}

async function persistStyleChange(action, value) {
  action(value)
  const saved = await flushSave()
  if (!saved) showSnackbar('样式已应用，但本地保存失败。请先不要刷新页面。', '', null, 5000)
}

function onApplyTemplate(id) {
  return persistStyleChange(applyTemplate, id)
}
function onSetBackgroundColor(color) {
  return persistStyleChange(setBackgroundColor, color)
}
function onSetOverlayOpacity(opacity) {
  return persistStyleChange(setOverlayOpacity, opacity)
}
function onSetOverlayMode(mode) {
  return persistStyleChange(setOverlayMode, mode)
}
function onSetTextMode(mode) {
  return persistStyleChange(setTextMode, mode)
}
function onRemoveBackgroundImage() {
  return persistStyleChange(removeBackgroundImage)
}

// --- 导出逻辑 ---

async function doGenerateExport() {
  exportLoading.value = true
  exportError.value = ''
  if (exportPreviewUrl.value) {
    URL.revokeObjectURL(exportPreviewUrl.value)
    exportPreviewUrl.value = ''
    exportPreviewBlob.value = null
  }
  try {
    let res
    if (exportType.value === 'month') {
      res = await renderMonth({
        year: year.value, month: month.value, cells: cells.value, photos,
        style, template: currentTemplate.value, filterCss: currentFilterCss
      })
      track('export_single')
    } else {
      res = await renderYear({
        year: year.value, photos,
        style, template: currentTemplate.value, filterCss: currentFilterCss,
        layout: exportType.value === 'year-h' ? 'h' : 'v'
      })
      track(exportType.value === 'year-h' ? 'export_year_h' : 'export_year_v')
    }
    exportPreviewBlob.value = res.blob
    exportPreviewUrl.value = URL.createObjectURL(res.blob)
    track('export_success', { type: exportType.value })
  } catch (err) {
    exportError.value = err.message || '导出失败，请重试'
  } finally {
    exportLoading.value = false
  }
}

function clearDynamicVideo() {
  clearTimeout(dynamicShareWatchdog)
  dynamicShareWatchdog = null
  if (dynamicVideoUrl.value) URL.revokeObjectURL(dynamicVideoUrl.value)
  dynamicVideoUrl.value = ''
  dynamicVideoFile.value = null
}

async function prepareDynamicPreview() {
  clearDynamicVideo()
  exportLoading.value = true
  exportError.value = ''
  stopDynamic()
  await nextTick()
  if (!exportVisible.value || exportType.value !== 'month-video') {
    exportLoading.value = false
    return
  }
  try {
    await prepareDynamic({
      year: year.value, month: month.value, cells: cells.value, photos,
      style, template: currentTemplate.value, filterCss: currentFilterCss,
      bpm: dynamicBpm.value, photosPerBeat: dynamicPhotosPerBeat.value
    })
    if (dynamicError.value) exportError.value = dynamicError.value
  } finally {
    exportLoading.value = false
  }
}

function openExport() {
  exportVisible.value = true
  if (exportType.value === 'month-video') prepareDynamicPreview()
  else doGenerateExport()
}

function closeExport() {
  exportVisible.value = false
  stopDynamic()
  clearDynamicVideo()
}

function onChangeExportType(type) {
  if (exportType.value === type) return
  exportType.value = type
  if (type === 'month-video') prepareDynamicPreview()
  else { stopDynamic(); clearDynamicVideo(); doGenerateExport() }
}

function onPlayDynamic() {
  playDynamic({ bpm: dynamicBpm.value, photosPerBeat: dynamicPhotosPerBeat.value }).catch(err => {
    if (err?.message !== '播放已取消') {
      exportError.value = err?.message || '动态预览播放失败，请重试'
    }
  })
}

function onReplayDynamic() {
  replayDynamic({ bpm: dynamicBpm.value, photosPerBeat: dynamicPhotosPerBeat.value })
}

async function onRecordDynamic() {
  exportError.value = ''
  clearDynamicVideo()
  track('dynamic_export_start', { photo_count: dynamicPhotoCount.value })
  try {
    const blob = await recordDynamic({ bpm: dynamicBpm.value, photosPerBeat: dynamicPhotosPerBeat.value })
    const filename = `照片月历-${year.value}年${month.value}月.mp4`
    dynamicVideoFile.value = new File([blob], filename, { type: 'video/mp4' })
    dynamicVideoUrl.value = URL.createObjectURL(blob)
    track('dynamic_export_success')
  } catch (err) {
    if (err?.message !== '播放已取消' && err?.message !== '视频导出已取消') {
      exportError.value = err?.message || '视频生成失败，请重试'
      track('dynamic_export_failure')
    }
  }
}

async function onSaveDynamicVideoToAlbum() {
  const file = dynamicVideoFile.value
  if (!file) return
  try {
    await saveVideoToAlbum(file)
    track('dynamic_video_album_save')
    showSnackbar('视频已保存到系统相册。', '', null, 4000)
  } catch (error) {
    showSnackbar(error && error.message ? error.message : '暂时无法保存视频到相册，请使用发布笔记方式保存。', '', null, 6000)
  }
}

async function onSaveDynamicVideo() {
  const file = dynamicVideoFile.value
  if (!file || !dynamicVideoUrl.value) return

  if (xhsMode) {
    try {
      await publishVideoNote(file, '我的照片月历')
      track('dynamic_video_post')
      showSnackbar('已打开小红书笔记发布页，可以继续编辑并发布视频。', '', null, 5000)
    } catch (error) {
      showSnackbar(error && error.message ? error.message : '暂时无法打开视频发布页，请稍后重试', '', null, 6000)
    }
    return
  }

  const userAgent = navigator.userAgent || ''
  const isAppleMobile = /iPhone|iPad|iPod/i.test(userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

  if (isAppleMobile) {
    if (!window.isSecureContext) {
      showSnackbar('当前页面不是 HTTPS 安全连接，无法调用系统分享。请使用 HTTPS 地址打开。', '', null, 6000)
      return
    }
    if (typeof navigator.share !== 'function') {
      showSnackbar('当前浏览器不支持系统分享。', '下载视频', onDownloadDynamicVideo, 6000)
      return
    }

    // iOS Safari 保存文件后，share Promise 可能一直 pending。
    // 不用 pending 状态阻止下一次真实点击；每次点击都直接触发系统分享。
    // 如果系统分享迟迟没有返回，提供下载兜底，但不锁定后续分享。
    clearTimeout(dynamicShareWatchdog)
    dynamicShareWatchdog = null
    try {
      const sharePromise = navigator.share({ files: [file] })
      const watchdog = setTimeout(() => {
        if (dynamicShareWatchdog !== watchdog) return
        dynamicShareWatchdog = null
        showSnackbar('系统分享暂时没有响应。如果没有成功保存，可以下载视频。', '下载视频', onDownloadDynamicVideo, 10000)
      }, 30000)
      dynamicShareWatchdog = watchdog

      Promise.resolve(sharePromise).then(() => {
        if (dynamicShareWatchdog === watchdog) {
          clearTimeout(watchdog)
          dynamicShareWatchdog = null
        }
        track('dynamic_video_save')
      }).catch(err => {
        if (dynamicShareWatchdog === watchdog) {
          clearTimeout(watchdog)
          dynamicShareWatchdog = null
        }
        if (err?.name === 'AbortError') return
        showSnackbar('系统分享失败，可以下载视频后保存到照片。', '下载视频', onDownloadDynamicVideo, 10000)
      })
    } catch (err) {
      clearTimeout(dynamicShareWatchdog)
      dynamicShareWatchdog = null
      showSnackbar('系统分享失败，可以下载视频后保存到照片。', '下载视频', onDownloadDynamicVideo, 10000)
    }
    return
  }

  // 桌面浏览器继续使用普通下载。
  onDownloadDynamicVideo()
}

function onDownloadDynamicVideo() {
  const file = dynamicVideoFile.value
  const url = dynamicVideoUrl.value
  if (!file || !url) return

  const link = document.createElement('a')
  link.href = url
  link.download = file.name || '照片月历.mp4'
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  track('dynamic_video_download')
  showSnackbar('已尝试下载 MP4，请在浏览器下载记录或文件中查看。')
}

function onDynamicBpmChange(value) {
  dynamicBpm.value = Number(value)
  prepareDynamicPreview()
}

function onDynamicPhotosPerBeatChange(value) {
  dynamicPhotosPerBeat.value = Number(value)
  prepareDynamicPreview()
}

async function saveExport() {
  if (!exportPreviewUrl.value) return
  if (xhsMode) {
    if (!exportPreviewBlob.value) return
    try {
      await saveImageToAlbum(exportPreviewBlob.value)
      track('save_click', { type: exportType.value })
      showSnackbar('图片已保存到系统相册')
    } catch (error) {
      showSnackbar(error && error.message ? error.message : '保存图片失败，请检查相册权限后重试', '', null, 6000)
    }
    return
  }
  const a = document.createElement('a')
  a.href = exportPreviewUrl.value
  const suffix = exportType.value === 'month' ? '单月' : (exportType.value === 'year-h' ? '全年横版' : '全年竖版')
  a.download = `照片月历-${year.value}年-${suffix}.jpg`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  track('save_click', { type: exportType.value })
  showSnackbar('已触发保存，iPhone 请用长按图片保存到相册', '', null, 3000)
}

async function copyCaption() {
  const period = exportType.value === 'month'
    ? `${year.value}年${month.value}月`
    : `${year.value}年`
  const text = `我的 ${period}照片月历｜把相册里的日子拼回来了 📅✨
#照片月历 #生活记录`
  if (xhsMode) {
    captionText.value = text
    captionVisible.value = true
    return
  }
  try {
    await navigator.clipboard.writeText(text)
    track('caption_copy')
    showSnackbar('文案已复制，快去小红书发布吧！')
  } catch (err) {
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    try {
      document.execCommand('copy')
      track('caption_copy')
      showSnackbar('文案已复制，快去小红书发布吧！')
    } catch (e) {
      showSnackbar('复制失败，请手动截图或输入')
    }
    document.body.removeChild(ta)
  }
}

function showPrivacy() {
  privacyVisible.value = true
}
</script>

<template>
  <div
    class="bg-layer"
    :style="hasBgImage ? { backgroundImage: `url(${style.backgroundImageUrl})` } : null"
  />
  <div
    class="bg-overlay"
    v-if="hasBgImage"
    :style="{ backgroundColor: `rgba(${lightBackgroundOverlay ? '255, 255, 255' : '0, 0, 0'}, ${style.backgroundOverlayOpacity})` }"
  />

  <div v-if="loadError" class="storage-error-mask">
    <section class="storage-error-panel" role="alert">
      <h2>暂时无法读取本地作品</h2>
      <p>为了避免覆盖原有照片和设置，已暂停编辑与自动保存。请先刷新页面重试，不要清除浏览器数据。</p>
      <button type="button" @click="reloadAfterStorageError">刷新页面</button>
    </section>
  </div>

  <main class="app" :class="{ 'xhs-mini-tool': xhsMode }">
    <header class="header">
      <button class="nav-btn" :style="{ color: themeTextColor }" @click="goPrev">‹</button>
      <button class="title-wrap" type="button" @click="openMonthPicker">
        <span class="title" :style="{ color: themeTextColor }">{{ year }} 年 {{ month }} 月</span>
      </button>
      <button class="nav-btn" :style="{ color: themeTextColor }" @click="goNext">›</button>
    </header>
    <div v-if="!isCurrentMonth" class="today-row">
      <button class="today-link" :style="{ color: themeTextColor }" @click="goToday">回到本月</button>
    </div>

    <div v-if="monthPickerVisible" class="month-picker-mask" @click.self="cancelMonthPicker">
      <section class="month-picker-panel" role="dialog" aria-modal="true" aria-label="选择年月">
        <header><button type="button" @click="cancelMonthPicker">取消</button><strong>选择年月</strong><button type="button" @click="confirmMonthPicker">完成</button></header>
        <div class="month-picker-fields">
          <label><select v-model.number="draftYear" aria-label="年份"><option v-for="y in yearOptions" :key="y" :value="y">{{ y }} 年</option></select></label>
          <label><select v-model.number="draftMonth" aria-label="月份"><option v-for="m in 12" :key="m" :value="m">{{ m }} 月</option></select></label>
        </div>
      </section>
    </div>
    <CalendarGrid
      :cells="cells"
      :photos="photos"
      :filter-css="currentFilterCss"
      :border-color="currentTemplate.cellBorderColor"
      :text-color="themeTextColor"
      :week-label-color="themeSubColor"
      :has-bg-image="hasBgImage"
      :overlay-mode="style.backgroundOverlayMode"
      :text-mode="style.backgroundTextMode"
      @cell-click="onCellClick"
    />

    <div class="import-actions">
      <button class="batch-import-btn" @click="openBatchPicker">添加照片</button>
      <button class="help-link" :style="{ color: themeSubColor }" @click="guideVisible = true">使用说明</button>
    </div>
    <input ref="batchFileInput" type="file" accept="image/*" :multiple="true" hidden @change="onBatchFileChange" />

    <p class="footer-note" :style="{ color: themeSubColor }">
      作品仅保存在本机浏览器，<span style="text-decoration:underline;cursor:pointer" @click="showPrivacy">隐私说明</span>
    </p>

    <div v-if="privacyVisible" class="privacy-mask" @click.self="privacyVisible = false">
      <section class="privacy-panel" role="dialog" aria-modal="true" aria-labelledby="privacy-title">
        <header class="privacy-header">
          <div>
            <span class="privacy-eyebrow">ABOUT YOUR DATA</span>
            <h2 id="privacy-title">隐私说明</h2>
          </div>
          <button class="privacy-close" type="button" aria-label="关闭隐私说明" @click="privacyVisible = false">×</button>
        </header>

        <div class="privacy-content">
          <section class="privacy-section">
            <h3>照片与作品</h3>
            <p>{{ xhsMode ? '你添加的照片和制作的月历仅保存在当前小工具的本地空间，不会上传到我们的服务器。' : '你添加的照片和制作的月历仅保存在当前设备的浏览器中，不会上传到我们的服务器。' }}</p>
          </section>
          <section v-if="!xhsMode" class="privacy-section">
            <h3>使用情况统计</h3>
            <p>我们会统计页面访问量及部分操作情况，例如月份切换、照片导入数量和导出类型，用于了解产品的使用情况、持续改进体验。</p>
            <p>统计信息不包含你的照片内容、文件名或拍摄日期。</p>
          </section>
          <section class="privacy-note">
            <p>{{ xhsMode ? '卸载小红书、清理小工具数据或更换设备，可能导致已保存的作品丢失。建议及时导出并妥善保存。' : '清理浏览器数据或更换设备，可能导致已保存的作品丢失。建议及时导出并妥善保存。' }}</p>
          </section>
        </div>

        <button class="privacy-done" type="button" @click="privacyVisible = false">知道了</button>
      </section>
    </div>

    <div class="bottom-bar">
      <button class="bar-btn" @click="styleDrawerVisible = true">样式</button>
      <button class="bar-btn primary" @click="openExport">导出</button>
    </div>

    <FirstUseGuide
      :visible="guideVisible"
      :background-color="style.backgroundColor"
      :text-color="currentTemplate.textColor"
      :muted-color="currentTemplate.weekLabelColor"
      :border-color="currentTemplate.cellBorderColor"
      :has-bg-image="hasBgImage"
      @start="startFromGuide"
      @close="dismissGuide"
    />

    <BatchImportSheet
      :visible="batchVisible"
      :items="batchItems"
      :existing-keys="Object.keys(photos)"
      :initial-date="batchInitialDate"
      :anchor-date="batchAnchorDate"
      :busy="batchBusy"
      :mode="batchMode"
      @update:items="updateBatchItems"
      @confirm="confirmBatchImport"
      @close="closeBatch"
    />

    <StyleDrawer
      :visible="styleDrawerVisible"
      :style="style"
      @apply-template="onApplyTemplate"
      @set-bg="onSetBackgroundColor"
      @upload-bg="onUploadBg"
      @set-overlay="onSetOverlayOpacity"
      @set-overlay-mode="onSetOverlayMode"
      @set-text-mode="onSetTextMode"
      @remove-bg="onRemoveBackgroundImage"
      @close="styleDrawerVisible = false"
    />

    <ExportSheet
      :visible="exportVisible"
      :loading="exportLoading"
      :preview-url="exportPreviewUrl"
      :error="exportError"
      :export-type="exportType"
      :dynamic-ready="dynamicReady"
      :dynamic-playing="dynamicPlaying"
      :dynamic-recording="dynamicRecording"
      :dynamic-progress="dynamicProgress"
      :dynamic-photo-count="dynamicPhotoCount"
      :dynamic-bpm="dynamicBpm"
      :dynamic-photos-per-beat="dynamicPhotosPerBeat"
      :dynamic-video-url="dynamicVideoUrl"
      :xhs-mode="xhsMode"
      @change-bpm="onDynamicBpmChange"
      @change-photos-per-beat="onDynamicPhotosPerBeatChange"
      @play-dynamic="onPlayDynamic"
      @replay-dynamic="onReplayDynamic"
      @record-dynamic="onRecordDynamic"
      @save-video="onSaveDynamicVideo"
      @save-video-album="onSaveDynamicVideoToAlbum"
      @change-type="onChangeExportType"
      @save="saveExport"
      @copy="copyCaption"
      @close="closeExport"
    >
      <template #dynamic-preview>
        <canvas ref="dynamicCanvas" width="1080" height="1440" class="dynamic-canvas" />
      </template>
    </ExportSheet>

    <PhotoActionSheet
      :visible="!!selectedDateKey"
      @view="onView"
      @replace="onReplace"
      @delete="onDelete"
      @close="selectedDateKey = ''"
    />

    <PhotoViewer :url="viewingUrl" @close="viewingUrl = ''" />

    <div v-if="captionVisible" class="caption-mask" @click.self="captionVisible = false">
      <section class="caption-panel">
        <header>
          <strong>发布文案</strong>
          <button type="button" aria-label="关闭" @click="captionVisible = false">×</button>
        </header>
        <p>长按下方文字，选择并复制</p>
        <div class="caption-copy-text" @click.stop>{{ captionText }}</div>
        <button class="caption-done" type="button" @click="captionVisible = false">完成</button>
      </section>
    </div>

    <SnackBar
      :visible="!!snackbar"
      :message="snackbar?.message || ''"
      :action-label="snackbar?.actionLabel || ''"
      @action="onSnackbarAction"
      @close="closeSnackbar"
    />
  </main>
</template>

<style scoped>
.storage-error-mask { position:fixed; inset:0; z-index:1000; display:flex; align-items:center; justify-content:center; padding:24px; background:rgba(0,0,0,.55); }
.storage-error-panel { width:min(100%,380px); padding:24px; border-radius:16px; background:#fff; color:#222; box-shadow:0 12px 40px rgba(0,0,0,.2); }
.storage-error-panel h2 { margin:0 0 12px; font-size:18px; }
.storage-error-panel p { margin:0 0 20px; color:#666; font-size:14px; line-height:1.7; }
.storage-error-panel button { width:100%; padding:12px; border:0; border-radius:9px; background:#222; color:#fff; font:inherit; }
.privacy-mask { position:fixed; inset:0; z-index:220; display:flex; align-items:center; justify-content:center; padding:22px; background:rgba(20,20,20,.42); backdrop-filter:blur(3px); }
.privacy-panel { width:min(100%,420px); max-height:min(82vh,620px); overflow:auto; box-sizing:border-box; padding:24px 22px 20px; border:1px solid rgba(255,255,255,.7); border-radius:18px; background:#fffefa; color:#292824; box-shadow:0 18px 60px rgba(0,0,0,.18); }
.privacy-header { display:flex; align-items:flex-start; justify-content:space-between; gap:16px; margin-bottom:22px; }
.privacy-eyebrow { color:#a19b8e; font-size:9px; letter-spacing:.16em; font-weight:600; }
.privacy-header h2 { margin:5px 0 0; font-size:21px; line-height:1.3; font-weight:600; letter-spacing:.02em; }
.privacy-close { display:grid; place-items:center; flex:0 0 32px; width:32px; height:32px; padding:0; border:0; border-radius:50%; background:#f1f0eb; color:#66645e; font:24px/1 Arial,sans-serif; cursor:pointer; }
.privacy-content { display:flex; flex-direction:column; gap:19px; }
.privacy-section h3 { margin:0 0 7px; color:#383630; font-size:13px; font-weight:600; }
.privacy-section p,.privacy-note p { margin:0; color:#77746c; font-size:12px; line-height:1.85; letter-spacing:.01em; }
.privacy-section p + p { margin-top:6px; }
.privacy-note { padding:11px 13px; border-radius:9px; background:#f5f3ed; }
.privacy-note p { color:#777267; font-size:11px; }
.privacy-done { width:100%; margin-top:21px; padding:12px; border:0; border-radius:9px; background:#292824; color:#fff; font:inherit; font-size:13px; cursor:pointer; }
@media (max-width:480px) {
  .privacy-panel { padding:22px 19px 18px; border-radius:16px; }
  .privacy-header { margin-bottom:19px; }
  .privacy-content { gap:17px; }
}
.bg-layer { position:fixed; inset:0; background-size:cover; background-position:center; z-index:-2; }
.bg-overlay { position:fixed; inset:0; z-index:-1; }
.app { max-width:560px; margin:0 auto; padding:12px 14px 120px; font-family:-apple-system,'PingFang SC',sans-serif; color:#222; min-height:100vh; }
.header { display:flex; align-items:center; justify-content:space-between; margin-bottom:8px; }

.nav-btn { touch-action:manipulation; -webkit-tap-highlight-color:transparent; display:flex; align-items:center; justify-content:center; flex:0 0 40px; width:40px; height:40px; padding:0; line-height:1; border:1px solid rgba(128,128,128,.16); -webkit-appearance:none; appearance:none; background:rgba(255,255,255,.4); border-radius:10px; font-family:inherit; font-size:22px; cursor:pointer; backdrop-filter:blur(6px); box-sizing:border-box; }
.title-wrap { -webkit-appearance:none; appearance:none; color:inherit; position:relative; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; flex:1; min-width:0; min-height:40px; padding:0; border:0; background:transparent; font:inherit; cursor:pointer; }
.title { font-size:18px; line-height:1.35; font-weight:600; pointer-events:none; }
.month-picker-mask { position:fixed; inset:0; z-index:220; display:flex; align-items:center; justify-content:center; padding:24px; background:rgba(0,0,0,.45); }
.month-picker-panel { width:min(100%,360px); padding:18px; border-radius:16px; background:#fff; color:#222; box-shadow:0 12px 40px rgba(0,0,0,.2); }
.month-picker-panel header { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:22px; }
.month-picker-panel header button { border:0; background:transparent; color:#555; padding:8px 4px; font:inherit; font-size:14px; }
.month-picker-panel header button:last-child { color:#222; font-weight:600; }
.month-picker-fields { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
.month-picker-fields select { width:100%; padding:12px 10px; border:1px solid #ddd; border-radius:10px; background:#fff; color:#222; font:inherit; font-size:16px; }
.today-row { display:flex; justify-content:center; margin:-2px 0 8px; }
.today-link { border:0; background:transparent; color:#888; padding:3px 8px; font:inherit; font-size:11px; cursor:pointer; }
.import-actions { display:flex; flex-direction:column; align-items:center; gap:7px; margin:10px 0 12px; }
.help-link { border:0; background:transparent; padding:3px 8px; font-size:11px; cursor:pointer; opacity:.8; }
.batch-import-btn { border:1px solid rgba(128,128,128,.35); background:rgba(255,255,255,.55); color:inherit; padding:7px 14px; border-radius:18px; font-size:12px; cursor:pointer; }
.footer-note { font-size:11px; text-align:center; margin-top:16px; }
.bottom-bar { position:fixed; left:50%; bottom:calc(16px + env(safe-area-inset-bottom)); transform:translateX(-50%); z-index:50; display:flex; gap:10px; }
.bar-btn { padding:12px 28px; border:none; border-radius:24px; background:rgba(0,0,0,.82); color:#fff; font-size:14px; cursor:pointer; box-shadow:0 4px 12px rgba(0,0,0,.2); }
.bar-btn.primary { background:#ff6b6b; }

.caption-mask { position:fixed; inset:0; z-index:260; display:flex; align-items:center; justify-content:center; padding:22px; background:rgba(0,0,0,.45); }
.caption-panel { width:100%; max-width:420px; max-height:80vh; overflow:auto; padding:20px; border-radius:16px; background:#fffefa; color:#292824; box-shadow:0 14px 44px rgba(0,0,0,.2); }
.caption-panel header { display:flex; align-items:center; justify-content:space-between; }
.caption-panel header strong { font-size:16px; }
.caption-panel header button { width:30px; height:30px; border:0; border-radius:50%; background:#f1f0eb; color:#555; font-size:21px; }
.caption-panel p { margin:12px 0 8px; color:#888; font-size:12px; }
.caption-copy-text { padding:14px; border:1px solid #e9e5dc; border-radius:10px; background:#f8f6f0; color:#45423b; font-size:14px; line-height:1.8; white-space:pre-wrap; user-select:text; -webkit-user-select:text; -webkit-touch-callout:default; }
.caption-done { width:100%; margin-top:14px; padding:12px; border:0; border-radius:9px; background:#292824; color:#fff; font:inherit; }
</style>