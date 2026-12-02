import { reactive } from 'vue'
import { compressImage } from './useImage'

export const TEMPLATES = {
  'minimal-white': {
    name: 'Editorial',
    backgroundColor: '#f7f7f5',
    cellBorderColor: '#dededb',
    cellBackgroundColor: '#ffffff',
    textColor: '#292929',
    weekLabelColor: '#777777',
    titleFont: 'editorial'
  },
  'paper-lavender': {
    name: 'Paper',
    backgroundColor: '#efebf7',
    cellBorderColor: '#ddd5e9',
    cellBackgroundColor: '#fbf9fd',
    textColor: '#51466a',
    weekLabelColor: '#817590',
    titleFont: 'paper'
  },
  'graphic-blue': {
    name: 'Graphic',
    backgroundColor: '#eaf0f2',
    cellBorderColor: '#d3dfe3',
    cellBackgroundColor: '#f8fafb',
    textColor: '#304c59',
    weekLabelColor: '#71858d',
    titleFont: 'graphic'
  },
  'archive-rose': {
    name: 'Archive',
    backgroundColor: '#f1edf1',
    cellBorderColor: '#ded4dd',
    cellBackgroundColor: '#faf8fa',
    textColor: '#674f65',
    weekLabelColor: '#927e91',
    titleFont: 'archive'
  },
  // Legacy IDs are retained for old locally saved projects; they are not shown as selectable themes.
  'warm-paper': {
    name: '旧版暖纸感',
    backgroundColor: '#f5efe0',
    cellBorderColor: '#e5dcc5',
    cellBackgroundColor: '#ffffff',
    textColor: '#5a4a3a',
    weekLabelColor: '#9a8a7a',
    titleFont: 'editorial'
  },
  'dark-film': {
    name: '旧版深色胶片',
    backgroundColor: '#1a1a1a',
    cellBorderColor: '#333333',
    cellBackgroundColor: '#242424',
    textColor: '#dddddd',
    weekLabelColor: '#888888',
    titleFont: 'graphic'
  }
}

export const SELECTABLE_TEMPLATES = ['minimal-white', 'paper-lavender', 'graphic-blue', 'archive-rose']

export const TEMPLATE_COLORS = {
  'minimal-white': ['#f7f7f5', '#ffffff', '#f0f2f4'],
  'paper-lavender': ['#efebf7', '#e9e5f2', '#f5f1fa'],
  'graphic-blue': ['#eaf0f2', '#e5edf0', '#f0f3f4'],
  'archive-rose': ['#f1edf1', '#eee8ee', '#f6f1f5'],
  'warm-paper': ['#f5efe0', '#ede3cf', '#f0e8d8', '#e8dcc4'],
  'dark-film': ['#1a1a1a', '#232323', '#1c1f26', '#242018']
}

export const FILTERS = {
  original: { name: '原图', css: 'none' },
  warm: { name: '暖', css: 'sepia(0.35) saturate(1.15) brightness(1.05)' },
  bw: { name: '黑白', css: 'grayscale(1)' }
}

export function useStyle() {
  const style = reactive({
    templateId: 'minimal-white',
    backgroundColor: TEMPLATES['minimal-white'].backgroundColor,
    filter: 'original',
    backgroundImageBlob: null,
    backgroundImageUrl: '',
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
    }
  }

  function setBackgroundColor(color) {
    if (color) style.backgroundColor = color
  }

  function setFilter(id) {
    if (FILTERS[id]) style.filter = id
  }

  async function setBackgroundImage(file) {
    if (!file) return
    const { blob } = await compressImage(file, 2000)
    if (style.backgroundImageUrl) URL.revokeObjectURL(style.backgroundImageUrl)
    style.backgroundImageBlob = blob
    style.backgroundImageUrl = URL.createObjectURL(blob)
    style.backgroundOverlayOpacity = 0.5
  }

  function setOverlayOpacity(opacity) {
    style.backgroundOverlayOpacity = opacity
  }

  function removeBackgroundImage() {
    if (style.backgroundImageUrl) URL.revokeObjectURL(style.backgroundImageUrl)
    style.backgroundImageBlob = null
    style.backgroundImageUrl = ''
  }

  function applyLoaded(loaded) {
    if (!loaded) return
    if (TEMPLATES[loaded.templateId]) style.templateId = loaded.templateId
    if (loaded.backgroundColor) style.backgroundColor = loaded.backgroundColor
    if (FILTERS[loaded.filter]) style.filter = loaded.filter
    if (loaded.backgroundOverlayOpacity !== undefined) style.backgroundOverlayOpacity = loaded.backgroundOverlayOpacity
    if (loaded.backgroundImageBlob) {
      style.backgroundImageBlob = loaded.backgroundImageBlob
      style.backgroundImageUrl = URL.createObjectURL(loaded.backgroundImageBlob)
    }
  }

  function getSnapshot() {
    return {
      templateId: style.templateId,
      backgroundColor: style.backgroundColor,
      filter: style.filter,
      backgroundImageBlob: style.backgroundImageBlob,
      backgroundOverlayOpacity: style.backgroundOverlayOpacity
    }
  }

  return {
    style,
    applyTemplate,
    setBackgroundColor,
    setFilter,
    setBackgroundImage,
    setOverlayOpacity,
    removeBackgroundImage,
    applyLoaded,
    getSnapshot
  }
}
