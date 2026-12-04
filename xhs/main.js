import { createApp } from 'vue'
import App from '../src/App.vue'
import '../src/style.css'
import './compat.css'

function supportsFlexGap() {
  const flex = document.createElement('div')
  flex.style.position = 'absolute'
  flex.style.visibility = 'hidden'
  flex.style.display = 'flex'
  flex.style.flexDirection = 'column'
  flex.style.rowGap = '1px'
  const first = document.createElement('div')
  const second = document.createElement('div')
  first.style.height = '1px'
  second.style.height = '1px'
  flex.appendChild(first)
  flex.appendChild(second)
  document.body.appendChild(flex)
  const supported = flex.scrollHeight === 3
  flex.parentNode.removeChild(flex)
  return supported
}

try {
  if (supportsFlexGap()) {
    document.documentElement.classList.add('supports-flex-gap')
  }
  createApp(App).mount('#app')
  window.__PHOTO_CALENDAR_MOUNTED__ = true
} catch (error) {
  if (window.__PHOTO_CALENDAR_BOOT_FAIL__) {
    window.__PHOTO_CALENDAR_BOOT_FAIL__('应用初始化失败。', error && error.message ? error.message : String(error))
  }
  throw error
}
