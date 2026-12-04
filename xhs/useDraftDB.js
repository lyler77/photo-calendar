import { isXhsRuntime, loadProjectFromXhs, saveProjectToXhs } from '../src/platform/xhs'

export async function loadProject() {
  if (!isXhsRuntime()) return null
  return loadProjectFromXhs()
}

export async function saveProject(data) {
  if (!isXhsRuntime()) {
    throw new Error('当前预览环境未连接小红书容器，作品仅暂存在当前页面，无法持久保存')
  }
  return saveProjectToXhs(data)
}
