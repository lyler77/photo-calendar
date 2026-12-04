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
  flex.appendChild(document.createElement('div'))
  flex.appendChild(document.createElement('div'))
  document.body.appendChild(flex)
  const supported = flex.scrollHeight === 1
  flex.parentNode.removeChild(flex)
  return supported
}

if (supportsFlexGap()) {
  document.documentElement.classList.add('supports-flex-gap')
}

createApp(App).mount('#app')
