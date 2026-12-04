import { reactive } from 'vue'
import { compressImage } from './useImage'

export const TEMPLATES = {
  'minimal-white': {
    name: '白色',
    backgroundColor: '#ffffff',
    cellBorderColor: '#eeeeee',
    textColor: '#333333',
    weekLabelColor: '#888888'
  },
  'paper-lavender': {
    name: '紫色',
    backgroundColor: '#f1edf7',
    cellBorderColor: '#e3ddec',
    textColor: '#51466a',
    weekLabelColor: '#817590'
  },
  'graphic-blue': {
    name: '蓝色',
    backgroundColor: '#edf2f5',
    cellBorderColor: '#dce5ea',
    textColor: '#344e5c',
    weekLabelColor: '#71858d'
  },
  'archive-rose': {
    name: '粉色',
    backgroundColor: '#f5eff3',
    cellBorderColor: '#e8dfe6',
    textColor: '#674f65',
    weekLabelColor: '#927e91'
  },
  // 保留旧主题 ID，兼容已保存的本地作品。
  'warm-paper': {
    name: '旧版暖纸感',
    backgroundColor: '#f5efe0',
    cellBorderColor: '#e5dcc5',
    textColor: '#5a4a3a',
    weekLabelColor: '#9a8a7a'
  },
  'dark-film': {
    name: '旧版深色胶片',
    backgroundColor: '#1a1a1a',
    cellBorderColor: '#333333',
    textColor: '#dddddd',
    weekLabelColor: '#888888'
  }
}

export const SELECTABLE_TEMPLATES = ['minimal-white', 'paper-lavender', 'graphic-blue', 'archive-rose']

export const TEMPLATE_COLORS = {
  'minimal-white': ['#ffffff', '#f7f7f5', '#f0f4f8', '#fff5f0'],
  'paper-lavender': ['#f1edf7', '#ece7f4', '#f7f4fa'],
  'graphic-blue': ['#edf2f5', '#e8eff3', '#f3f6f8'],
  'archive-rose': ['#f5eff3', '#f0e9ef', '#faf5f8'],
  'warm-paper': ['#f5efe0', '#ede3cf', '#f0e8d8', '#e8dcc4'],
  'dark-film': ['#1a1a1a', '#232323', '#1c1f26', '#242018']
}
// 仅用于识别旧版本草稿中的滤镜字段；V1.3 产品界面不再提供滤镜设置，渲染统一使用原图。
export const FILTERS = {
  original: { name: '原图', css: 'none' },
  warm: { name: '暖', css: 'sepia(0.35) saturate(1.15) brightness(1.05)' },
  bw: { name: '黑白', css: 'grayscale(1)' }
}

export function useStyle() {
  const style = reactive({
    templateId: 'minimal-white',
    backgroundColor: TEMPLATES['minimal-white'].backgroundColor,
    // 保留旧版草稿字段，兼容已有数据；当前版本不再应用滤镜。
    filter: 'original',
    backgroundImageBlob: null,
    backgroundImageUrl: '',
    backgroundImagePath: '',
    backgroundOverlayMode: 'dark',
    backgroundTextMode: 'light',
    backgroundOverlayOpacity: 0.5
  })

  function applyTemplate(id) {
    if (!TEMPLATES[id] || !SELECTABLE_TEMPLATES.includes(id)) return
    style.templateId = id
    style.backgroundColor = TEMPLATES[id].backgroundColor
    if (style.backgroundImageUrl) {
      URL.revokeObjectURL(style.backgroundImageUrl)
      style.backgroundImageUrl = ''
      style.backgroundImageBlob = null
      style.backgroundImagePath = ''
    }
  }

  function setBackgroundColor(color) {
    if (color) style.backgroundColor = color
  }

  async function setBackgroundImage(file) {
    if (!file) return
    const { blob } = await compressImage(file, 2000)
    if (style.backgroundImageUrl) URL.revokeObjectURL(style.backgroundImageUrl)
    style.backgroundImageBlob = blob
    style.backgroundImagePath = ''
    style.backgroundImageUrl = URL.createObjectURL(blob)
    style.backgroundOverlayMode = 'dark'
    style.backgroundOverlayOpacity = 0.5
  }

  function setOverlayMode(mode) {
    if (mode === 'light' || mode === 'dark') {
      style.backgroundOverlayMode = mode
      style.backgroundTextMode = mode === 'light' ? 'dark' : 'light'
    }
  }

  function setTextMode(mode) {
    if (mode === 'light' || mode === 'dark') style.backgroundTextMode = mode
  }

  function setOverlayOpacity(opacity) {
    style.backgroundOverlayOpacity = Math.max(0, Math.min(0.8, Number(opacity) || 0))
  }

  function removeBackgroundImage() {
    if (style.backgroundImageUrl) URL.revokeObjectURL(style.backgroundImageUrl)
    style.backgroundImageBlob = null
    style.backgroundImagePath = ''
    style.backgroundImageUrl = ''
  }

  function applyLoaded(loaded) {
    if (!loaded) return
    if (TEMPLATES[loaded.templateId]) style.templateId = loaded.templateId
    if (loaded.backgroundColor) style.backgroundColor = loaded.backgroundColor
    if (FILTERS[loaded.filter]) style.filter = loaded.filter
    if (loaded.backgroundOverlayMode === 'light' || loaded.backgroundOverlayMode === 'dark') {
      style.backgroundOverlayMode = loaded.backgroundOverlayMode
    }
    if (loaded.backgroundTextMode === 'light' || loaded.backgroundTextMode === 'dark') {
      style.backgroundTextMode = loaded.backgroundTextMode
    } else if (loaded.backgroundOverlayMode === 'light') {
      style.backgroundTextMode = 'dark'
    } else {
      style.backgroundTextMode = 'light'
    }
    if (loaded.backgroundOverlayOpacity !== undefined) style.backgroundOverlayOpacity = loaded.backgroundOverlayOpacity
    if (loaded.backgroundImageBlob) {
      style.backgroundImageBlob = loaded.backgroundImageBlob
      style.backgroundImagePath = loaded.backgroundImagePath || ''
      style.backgroundImageUrl = URL.createObjectURL(loaded.backgroundImageBlob)
    }
  }

  function getSnapshot() {
    return {
      templateId: style.templateId,
      backgroundColor: style.backgroundColor,
      filter: style.filter,
      backgroundImageBlob: style.backgroundImageBlob,
      backgroundImagePath: style.backgroundImagePath,
      backgroundOverlayMode: style.backgroundOverlayMode,
      backgroundTextMode: style.backgroundTextMode,
      backgroundOverlayOpacity: style.backgroundOverlayOpacity
    }
  }

  return {
    style,
    applyTemplate,
    setBackgroundColor,
    setBackgroundImage,
    setOverlayMode,
    setTextMode,
    setOverlayOpacity,
    removeBackgroundImage,
    applyLoaded,
    getSnapshot
  }
}
