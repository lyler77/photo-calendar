import { reactive, ref, onBeforeUnmount } from 'vue'
import { compressImage } from './useImage'
import { loadProject, saveProject } from './useDraftDB'

export function usePhotos({ yearRef, monthRef, getStyleSnapshot, onSaveError } = {}) {
  const photos = reactive({})
  const ready = ref(false)
  const loadError = ref(null)
  let saveTimer = null
  let loading = true
  let saveQueue = Promise.resolve()

  async function init() {
    let loadedStyle = null
    try {
      const project = await loadProject()
      if (project) {
        for (const [key, entry] of Object.entries(project.entries || {})) {
          photos[key] = {
            blob: entry.blob,
            url: URL.createObjectURL(entry.blob),
            width: entry.width,
            height: entry.height,
            filePath: entry.filePath
          }
        }
        if (project.year && yearRef) yearRef.value = project.year
        if (project.month && monthRef) monthRef.value = project.month
        loadedStyle = project.style || null
      }
    } catch (e) {
      loadError.value = e
      console.error('加载本地作品失败，已暂停自动保存以保护原数据', e)
    } finally {
      ready.value = true
      setTimeout(() => { loading = false }, 0)
    }
    return loadedStyle
  }

  function doSave() {
    if (loadError.value) return Promise.resolve(false)
    // 串行写入 IndexedDB；在队列真正执行时读取最新状态，避免旧快照覆盖新数据。
    saveQueue = saveQueue.catch(() => {}).then(async () => {
      const entries = {}
      for (const [key, p] of Object.entries(photos)) {
        entries[key] = { blob: p.blob, width: p.width, height: p.height, filePath: p.filePath }
      }
      await saveProject({
        year: yearRef?.value,
        month: monthRef?.value,
        entries,
        style: getStyleSnapshot ? getStyleSnapshot() : null
      })
    })

    return saveQueue.then(
      () => true,
      err => {
        if (onSaveError) onSaveError(err)
        else console.warn('保存草稿失败', err)
        return false
      }
    )
  }

  function scheduleSave() {
    if (loading || !ready.value || loadError.value) return
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      saveTimer = null
      doSave()
    }, 300)
  }

  function flushSave() {
    if (loading || !ready.value || loadError.value) return Promise.resolve(false)
    clearTimeout(saveTimer)
    saveTimer = null
    return doSave()
  }

  function onVisibilityChange() {
    if (document.visibilityState === 'hidden') flushSave()
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange)
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', flushSave)
  }

  async function addPhoto(dateKey, file) {
    const { blob, width, height } = await compressImage(file, 2000)
    if (photos[dateKey]?.url) URL.revokeObjectURL(photos[dateKey].url)
    photos[dateKey] = { blob, url: URL.createObjectURL(blob), width, height }
    return flushSave()
  }

  async function addPreparedPhotos(entries) {
    // 批量导入必须等待 IndexedDB 事务完成后，才能向用户报告保存成功。
    for (const entry of entries) {
      if (photos[entry.dateKey]?.url) URL.revokeObjectURL(photos[entry.dateKey].url)
      photos[entry.dateKey] = {
        blob: entry.blob,
        url: URL.createObjectURL(entry.blob),
        width: entry.width,
        height: entry.height
      }
    }
    return flushSave()
  }

  async function removePhoto(dateKey) {
    if (photos[dateKey]?.url) URL.revokeObjectURL(photos[dateKey].url)
    delete photos[dateKey]
    return flushSave()
  }

  onBeforeUnmount(() => {
    flushSave()
    clearTimeout(saveTimer)
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', flushSave)
    }
    Object.values(photos).forEach(p => p.url && URL.revokeObjectURL(p.url))
  })

  return { photos, ready, loadError, init, addPhoto, addPreparedPhotos, removePhoto, scheduleSave, flushSave }
}
