import { loadProjectFromXhs, saveProjectToXhs } from '../src/platform/xhs'

export async function loadProject() {
  return loadProjectFromXhs()
}

export async function saveProject(data) {
  return saveProjectToXhs(data)
}
