import { isXhsRuntime, loadProjectFromXhs, saveProjectToXhs } from '../platform/xhs'

const DB_NAME = 'photo-calendar'
const DB_VERSION = 1
const STORE = 'project'
const KEY = 'default'

let dbPromise = null

function openDB() {
  if (dbPromise) return dbPromise
  const requestPromise = new Promise((resolve, reject) => {
    let settled = false
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' })
      }
    }
    req.onsuccess = () => {
      settled = true
      const db = req.result
      db.onversionchange = () => {
        db.close()
        dbPromise = null
      }
      db.onclose = () => {
        dbPromise = null
      }
      resolve(db)
    }
    req.onerror = () => {
      if (!settled) {
        dbPromise = null
        reject(req.error || new Error('无法打开本地作品存储'))
      }
    }
    req.onblocked = () => {
      dbPromise = null
      reject(new Error('本地作品存储被其他页面占用，请关闭其他照片月历页面后重试'))
    }
  })
  dbPromise = requestPromise.catch(error => {
    dbPromise = null
    throw error
  })
  return dbPromise
}

export async function loadProject() {
  if (isXhsRuntime()) return loadProjectFromXhs()
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(KEY)
    req.onsuccess = () => resolve(req.result || null)
    req.onerror = () => reject(req.error)
  })
}

export async function saveProject(data) {
  if (isXhsRuntime()) return saveProjectToXhs(data)
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    const record = { id: KEY, ...data, lastEditedAt: Date.now() }
    store.put(record)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}
