const STORAGE_KEY = 'photo-calendar-project-v1'
const STORAGE_MIN_VERSION = 9460
const FILE_SYSTEM_MIN_VERSION = 9490
let launchOptionsPromise = null
let capabilityPromise = null
let fileCounter = 0

export function isXhsRuntime() {
  return typeof window !== 'undefined' && !!window.xhs
}

function getMiniTool() {
  const xhs = typeof window !== 'undefined' ? window.xhs : null
  return xhs && xhs.miniTool ? xhs.miniTool : null
}

function readBuildVersion(options) {
  const env = options && options.miniToolEnv
  const value = env && env.buildVersion
  if (typeof value !== 'number' && typeof value !== 'string') return null
  if (!/^[1-9]\d{6,}$/.test(String(value))) return null
  const version = Number(value)
  return Number.isSafeInteger(version) ? version : null
}

function clientVersion(buildVersion) {
  return Number.isSafeInteger(buildVersion) && buildVersion > 0
    ? Math.floor(buildVersion / 1000)
    : null
}

async function getLaunchOptions() {
  if (launchOptionsPromise) return launchOptionsPromise
  launchOptionsPromise = (async function () {
    const xhs = typeof window !== 'undefined' ? window.xhs : null
    const syncOptions = xhs && xhs.launchOptions
    if (readBuildVersion(syncOptions) !== null) return syncOptions
    const miniTool = getMiniTool()
    if (!miniTool || typeof miniTool.getLaunchOptions !== 'function') {
      if (syncOptions) return syncOptions
      throw new Error('无法读取小红书小工具运行信息，请升级客户端后重试')
    }
    return miniTool.getLaunchOptions()
  })().catch(function (error) {
    launchOptionsPromise = null
    throw error
  })
  return launchOptionsPromise
}

async function getCapabilities() {
  if (capabilityPromise) return capabilityPromise
  capabilityPromise = (async function () {
    const options = await getLaunchOptions()
    const buildVersion = readBuildVersion(options)
    const version = clientVersion(buildVersion)
    const miniTool = getMiniTool()
    if (version === null) {
      throw new Error('无法确认小红书客户端版本，暂时不能安全读写作品')
    }
    if (!miniTool) throw new Error('当前环境未提供小红书小工具能力')
    return {
      miniTool: miniTool,
      version: version,
      userDataPath: options && options.miniToolEnv && options.miniToolEnv.userDataPath
    }
  })().catch(function (error) {
    capabilityPromise = null
    throw error
  })
  return capabilityPromise
}

export async function getWindowContentTop() {
  const fallback = 30
  try {
    const caps = await getCapabilities()
    if (caps.version < 9490 || typeof caps.miniTool.getWindowInfo !== 'function') return fallback
    const info = await caps.miniTool.getWindowInfo()
    const safeTop = Number(info && info.safeArea && info.safeArea.top) || 0
    const menu = info && info.menuButtons ? info.menuButtons : {}
    const capsule = menu.capsule
    const validRect = rect => rect && Number(rect.width) > 0 && Number(rect.height) > 0
    const buttons = validRect(capsule) ? [capsule] : [menu.back, menu.me, menu.share].filter(validRect)
    const buttonBottom = buttons.reduce((max, rect) => Math.max(max, Number(rect.bottom) || 0), safeTop)
    return Math.max(fallback, buttonBottom + 8, safeTop + 8)
  } catch (error) {
    return fallback
  }
}

async function requireStorage() {
  const caps = await getCapabilities()
  if (caps.version < STORAGE_MIN_VERSION) {
    throw new Error('照片月历需要小红书客户端 9.46.0 或更新版本才能保存作品，请升级后再使用')
  }
  if (typeof caps.miniTool.getStorage !== 'function' ||
      typeof caps.miniTool.setStorage !== 'function') {
    throw new Error('当前小红书客户端未提供作品存储能力，请升级客户端后重试')
  }
  return caps
}

async function requireFileSystem() {
  const caps = await getCapabilities()
  if (caps.version < FILE_SYSTEM_MIN_VERSION) {
    throw new Error('照片月历需要小红书客户端 9.49.0 或更新版本才能保存照片文件，请升级后再使用')
  }
  const methods = ['getFileStorageInfo', 'mkdir', 'writeFile', 'appendFile', 'readFile', 'statFile', 'unlink']
  for (let i = 0; i < methods.length; i++) {
    if (typeof caps.miniTool[methods[i]] !== 'function') {
      throw new Error('当前小红书客户端缺少文件存储能力，请升级客户端后重试')
    }
  }
  if (!caps.userDataPath) throw new Error('小红书未提供本地作品目录，无法保存照片')
  return caps
}

function readBlobAsBase64(blob) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader()
    reader.onload = function () {
      const result = String(reader.result || '')
      const comma = result.indexOf(',')
      if (comma < 0) reject(new Error('图片数据读取失败'))
      else resolve(result.slice(comma + 1))
    }
    reader.onerror = function () {
      reject(reader.error || new Error('图片数据读取失败'))
    }
    reader.readAsDataURL(blob)
  })
}

function base64ToBytes(base64) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function writeBlob(filePath, blob, miniTool, chunkBytes) {
  let position = 0
  let first = true
  while (position < blob.size) {
    const part = blob.slice(position, Math.min(blob.size, position + chunkBytes))
    const base64 = await readBlobAsBase64(part)
    const args = { filePath: filePath, data: base64, encoding: 'base64' }
    const result = first ? await miniTool.writeFile(args) : await miniTool.appendFile(args)
    const expectedMethod = first ? 'writeFile:ok' : 'appendFile:ok'
    if (!result || result.errMsg !== expectedMethod || Number(result.writtenBytes) !== part.size) {
      throw new Error('小红书本地文件写入未完整确认，请勿刷新或关闭页面')
    }
    first = false
    position += part.size
  }
  if (first) await miniTool.writeFile({ filePath: filePath, data: '', encoding: 'base64' })
}

async function readBlob(filePath, miniTool, chunkBytes) {
  const stat = await miniTool.statFile({ filePath: filePath })
  if (!stat || stat.errMsg !== 'statFile:ok') throw new Error('无法读取已保存照片的文件信息')
  const size = Number(stat.size)
  if (!Number.isFinite(size) || size < 0) throw new Error('无法读取已保存照片的文件信息')
  const parts = []
  let position = 0
  while (position < size) {
    const result = await miniTool.readFile({
      filePath: filePath,
      encoding: 'base64',
      position: position,
      length: Math.min(chunkBytes, size - position)
    })
    if (!result || result.errMsg !== 'readFile:ok' || typeof result.data !== 'string' || !result.bytesRead) {
      throw new Error('已保存照片读取不完整，请勿清理小红书本地数据')
    }
    parts.push(base64ToBytes(result.data))
    position += result.bytesRead
    if (result.eof) break
  }
  const bytes = new Uint8Array(parts.reduce(function (sum, part) { return sum + part.length }, 0))
  let offset = 0
  parts.forEach(function (part) {
    bytes.set(part, offset)
    offset += part.length
  })
  return new Blob([bytes], { type: 'image/jpeg' })
}

function uniqueSuffix() {
  fileCounter += 1
  return String(Date.now()) + '-' + String(fileCounter)
}

function photoPath(root, key, suffix) {
  return root + '/photo-calendar/photos/' + key.replace(/[^0-9-]/g, '') + '-' + suffix + '.jpg'
}

async function saveProjectToXhsInternal(data) {
  const storage = await requireStorage()
  const fileSystem = await requireFileSystem()
  const miniTool = fileSystem.miniTool
  const root = fileSystem.userDataPath
  const baseDir = root + '/photo-calendar'
  const photoDir = baseDir + '/photos'
  const info = await miniTool.getFileStorageInfo()
  const chunkBytes = Number(info && info.writeChunkMaxBytes)
  const usedBytes = Number(info && info.usedBytes)
  const limitBytes = Number(info && info.limitBytes)
  const tmpUsedBytes = Number(info && info.tmpUsedBytes)
  if (!Number.isFinite(chunkBytes) || chunkBytes < 3 || !Number.isFinite(usedBytes) || !Number.isFinite(limitBytes) || !Number.isFinite(tmpUsedBytes)) {
    throw new Error('无法确认小红书文件存储容量或分片限制，作品尚未保存')
  }
  await miniTool.mkdir({ dirPath: baseDir, recursive: true })
  await miniTool.mkdir({ dirPath: photoDir, recursive: true })

  const previousResult = await storage.miniTool.getStorage({ key: STORAGE_KEY })
  let previous = null
  if (previousResult && previousResult.data) {
    try { previous = JSON.parse(previousResult.data) } catch (error) {
      throw new Error('现有作品记录无法解析，为保护原作品已停止保存')
    }
  }

  const suffix = uniqueSuffix()
  const entries = {}
  const newPaths = []
  const oldPaths = []
  const sourceEntries = data.entries || {}
  const keys = Object.keys(sourceEntries)
  let bytesRequired = 0
  for (let i = 0; i < keys.length; i++) {
    if (!sourceEntries[keys[i]].filePath) bytesRequired += Number(sourceEntries[keys[i]].blob && sourceEntries[keys[i]].blob.size) || 0
  }
  if (data.style && data.style.backgroundImageBlob && !data.style.backgroundImagePath) {
    bytesRequired += Number(data.style.backgroundImageBlob.size) || 0
  }
  if (bytesRequired > limitBytes - usedBytes - tmpUsedBytes) {
    throw new Error('小红书本地空间不足，照片尚未保存。请先导出作品并清理空间后重试')
  }

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]
    const entry = sourceEntries[key]
    let path = entry.filePath || ''
    if (!path) {
      path = photoPath(root, key, suffix)
      await writeBlob(path, entry.blob, miniTool, chunkBytes)
      newPaths.push(path)
    }
    entries[key] = { filePath: path, width: entry.width, height: entry.height }
  }

  let style = Object.assign({}, data.style || {})
  if (style.backgroundImageBlob && !style.backgroundImagePath) {
    const bgPath = baseDir + '/background-' + suffix + '.jpg'
    await writeBlob(bgPath, style.backgroundImageBlob, miniTool, chunkBytes)
    style.backgroundImagePath = bgPath
    newPaths.push(bgPath)
  }
  delete style.backgroundImageBlob

  if (previous && previous.entries) {
    Object.keys(previous.entries).forEach(function (key) {
      if (previous.entries[key] && previous.entries[key].filePath) oldPaths.push(previous.entries[key].filePath)
    })
  }
  if (previous && previous.style && previous.style.backgroundImagePath) {
    oldPaths.push(previous.style.backgroundImagePath)
  }

  const record = {
    version: 1,
    year: data.year,
    month: data.month,
    entries: entries,
    style: style,
    updatedAt: Date.now()
  }
  const serialized = JSON.stringify(record)
  if (serialized.length > 900000) {
    throw new Error('作品信息超过小红书本地缓存限制，照片尚未保存')
  }
  const result = await storage.miniTool.setStorage({ key: STORAGE_KEY, data: serialized })
  if (!result || result.errMsg !== 'setStorage:ok') {
    throw new Error('小红书未确认作品保存成功，请勿刷新或关闭页面')
  }

  const keep = new Set(newPaths)
  const currentPaths = Object.keys(entries).map(function (key) { return entries[key].filePath })
  if (style.backgroundImagePath) currentPaths.push(style.backgroundImagePath)
  oldPaths.concat(previous && previous.pendingPaths ? previous.pendingPaths : []).forEach(function (path) {
    if (path && currentPaths.indexOf(path) < 0 && !keep.has(path)) {
      try { Promise.resolve(miniTool.unlink({ filePath: path })).catch(function () {}) } catch (error) {}
    }
  })
  return true
}


/**
 * Some embedded-client storage bridges may leave a request pending instead of
 * resolving/rejecting it. Bound the wait so import UI can recover and report
 * that persistence was not confirmed.
 */
export async function saveProjectToXhs(data) {
  let timer = null;
  const timeout = new Promise(function (_, reject) {
    timer = setTimeout(function () {
      reject(new Error('小红书本地保存响应超时，照片已加入当前页面，但尚未确认保存。请先导出备份后再继续操作。'));
    }, 45000);
  });
  try {
    return await Promise.race([saveProjectToXhsInternal(data), timeout]);
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

export async function loadProjectFromXhs() {
  const storage = await requireStorage()
  const fileSystem = await requireFileSystem()
  const result = await storage.miniTool.getStorage({ key: STORAGE_KEY })
  if (!result || result.data === '' || result.data == null) return null
  let record
  try { record = JSON.parse(result.data) } catch (error) {
    throw new Error('本地作品记录损坏，已暂停自动保存以保护数据')
  }
  if (!record || record.version !== 1 || !record.entries) {
    throw new Error('本地作品版本无法识别，已暂停自动保存以保护数据')
  }
  const info = await fileSystem.miniTool.getFileStorageInfo()
  const chunkBytes = Number(info && info.readChunkMaxBytes)
  if (!Number.isFinite(chunkBytes) || chunkBytes < 3) {
    throw new Error('无法确认小红书文件读取分片限制，作品暂时无法打开')
  }
  const entries = {}
  const keys = Object.keys(record.entries)
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]
    const entry = record.entries[key]
    const blob = await readBlob(entry.filePath, fileSystem.miniTool, chunkBytes)
    entries[key] = { blob: blob, width: entry.width, height: entry.height, filePath: entry.filePath }
  }
  const style = Object.assign({}, record.style || {})
  if (style.backgroundImagePath) {
    style.backgroundImageBlob = await readBlob(style.backgroundImagePath, fileSystem.miniTool, chunkBytes)
    delete style.backgroundImagePath
  }
  return { year: record.year, month: record.month, entries: entries, style: style }
}

export async function loadProject() {
  if (isXhsRuntime()) return loadProjectFromXhs()
  return null
}

export async function saveProject(data) {
  if (isXhsRuntime()) return saveProjectToXhs(data)
  return false
}

export async function saveImageToAlbum(blob) {
  const caps = await getCapabilities()
  if (caps.version < 9420) {
    throw new Error('保存图片需要小红书客户端 9.42.0 或更新版本，请升级客户端后重试')
  }
  if (typeof caps.miniTool.saveImageToPhotosAlbum !== 'function' || typeof caps.miniTool.writeTempFile !== 'function') {
    throw new Error('当前小红书客户端不支持保存图片，请升级客户端后重试')
  }
  const data = await readBlobAsBase64(blob)
  const mime = blob.type || 'image/jpeg'
  const temp = await caps.miniTool.writeTempFile({ data: 'data:' + mime + ';base64,' + data })
  if (!temp || !temp.filePath) throw new Error('图片临时文件创建失败')
  await caps.miniTool.saveImageToPhotosAlbum({ filePath: temp.filePath })
  return true
}

export async function saveVideoToAlbum(blob) {
  const caps = await getCapabilities()
  const xhs = typeof window !== 'undefined' ? window.xhs : null
  const saveVideo = (xhs && typeof xhs.saveVideoToPhotosAlbum === 'function')
    ? xhs.saveVideoToPhotosAlbum.bind(xhs)
    : (caps.miniTool && typeof caps.miniTool.saveVideoToPhotosAlbum === 'function')
      ? caps.miniTool.saveVideoToPhotosAlbum.bind(caps.miniTool)
      : null
  if (!saveVideo) {
    throw new Error('当前小红书客户端未开放视频保存到相册接口。你仍可通过「发布笔记」使用已生成的视频。')
  }
  const data = await readBlobAsBase64(blob)
  const temp = await caps.miniTool.writeTempFile({ data: 'data:video/mp4;base64,' + data })
  if (!temp || !temp.filePath) throw new Error('视频临时文件创建失败')
  const result = await saveVideo({ filePath: temp.filePath })
  if (result && result.errMsg && !/saveVideoToPhotosAlbum:ok/.test(result.errMsg)) {
    throw new Error('小红书未确认视频保存成功，请检查相册权限后重试')
  }
  return true
}

export async function publishVideoNote(blob, title, content) {
  const caps = await getCapabilities()
  if (caps.version < 9430) {
    throw new Error('视频笔记发布页需要小红书客户端 9.43.0 或更新版本，请升级客户端后重试')
  }
  if (typeof caps.miniTool.writeTempFile !== 'function' ||
      typeof caps.miniTool.postNote !== 'function') {
    throw new Error('当前小红书客户端暂不支持将视频带入笔记发布页')
  }
  const data = await readBlobAsBase64(blob)
  const temp = await caps.miniTool.writeTempFile({ data: 'data:video/mp4;base64,' + data })
  if (!temp || !temp.filePath) throw new Error('视频临时文件创建失败')
  await caps.miniTool.postNote({
    title: title || '我的照片月历',
    content: content || '把相册里的日子拼回来了 📅✨\n#照片月历 #生活记录',
    pageType: 'video_publish',
    mediaInfo: { video_resources: { video_url: temp.filePath } }
  })
  return true
}


export async function getGuideSeen() {
  const caps = await requireStorage()
  const result = await caps.miniTool.getStorage({ key: 'photo-calendar-guide-seen' })
  return !!(result && result.data === 'true')
}

export async function setGuideSeen() {
  const caps = await requireStorage()
  const result = await caps.miniTool.setStorage({
    key: 'photo-calendar-guide-seen',
    data: JSON.stringify(true)
  })
  if (!result || result.errMsg !== 'setStorage:ok') {
    throw new Error('引导状态暂未保存')
  }
  return true
}
