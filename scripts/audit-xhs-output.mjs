import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(process.argv[2] || 'dist-xhs')
const errors = []
const warnings = []
const allowedExtensions = new Set([
  '.jpg', '.css', '.aac', '.gif', '.svg', '.png', '.js', '.webp',
  '.wav', '.woff', '.mp4', '.mp3', '.jpeg', '.json', '.html', '.woff2', '.m4a'
])

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(function (entry) {
    const target = path.join(dir, entry.name)
    if (entry.isSymbolicLink()) {
      errors.push('symbolic links are not allowed in the offline package: ' + path.relative(root, target))
      return []
    }
    return entry.isDirectory() ? walk(target) : [target]
  })
}

if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
  console.error('ERROR: XHS output directory not found: ' + root)
  process.exit(2)
}

const files = walk(root)
for (const file of files) {
  const relative = path.relative(root, file).split(path.sep).join('/')
  const extension = path.extname(file).toLowerCase()
  if (!extension || !allowedExtensions.has(extension)) {
    errors.push('unsupported package file type: ' + relative + (extension ? ' (' + extension + ')' : ' (no extension)'))
  }
}

const htmlPath = path.join(root, 'index.html')
if (!fs.existsSync(htmlPath)) errors.push('index.html must exist at the ZIP root')

const jsFiles = files.filter(function (file) { return path.extname(file) === '.js' })
const cssFiles = files.filter(function (file) { return path.extname(file) === '.css' })
if (!jsFiles.length) errors.push('no external JavaScript bundle found')
if (!cssFiles.length) errors.push('no external CSS bundle found')
if (!fs.existsSync(path.join(root, 'assets', 'app.js'))) errors.push('expected assets/app.js bundle is missing')
if (!fs.existsSync(path.join(root, 'assets', 'style.css'))) errors.push('expected assets/style.css bundle is missing')

if (fs.existsSync(htmlPath)) {
  const html = fs.readFileSync(htmlPath, 'utf8')
  if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) errors.push('inline script is forbidden')
  if (/<script[^>]*type=["']module["']/i.test(html)) errors.push('module scripts are forbidden')
  if (/https?:\/\//i.test(html)) errors.push('external network references are forbidden in index.html')
  if (!/<script[^>]*src=["']\.\/assets\/app\.js["'][^>]*><\/script>/i.test(html)) {
    errors.push('index.html must load ./assets/app.js as an external classic script')
  }
}

const js = jsFiles.map(function (file) { return fs.readFileSync(file, 'utf8') }).join('\n')
if (/\bprocess\s*\.\s*env\s*\.\s*NODE_ENV\b/.test(js)) {
  errors.push('unreplaced Node.js process.env.NODE_ENV reference found in JavaScript bundle')
}
const forbidden = [
  ['network fetch', /\bfetch\s*\(/],
  ['XMLHttpRequest', /XMLHttpRequest/],
  ['WebSocket', /new\s+WebSocket\s*\(/],
  ['EventSource', /new\s+EventSource\s*\(/],
  ['WebRTC', /new\s+RTCPeerConnection\s*\(/],
  ['IndexedDB', /\bindexedDB\b/i],
  ['localStorage', /\blocalStorage\b/],
  ['sessionStorage', /\bsessionStorage\b/],
  ['clipboard API', /navigator\.clipboard/],
  ['document.execCommand', /document\.execCommand/],
  ['dynamic code execution', /\beval\s*\(|new\s+Function\s*\(/],
  ['WebAssembly', /WebAssembly/],
  ['Worker', /new\s+(Shared)?Worker\s*\(/],
  ['service worker', /navigator\.serviceWorker/],
  ['window.open', /window\.open\s*\(/],
  ['download attribute', /\.download\s*=/],
  ['fullscreen API', /requestFullscreen/]
]
for (const item of forbidden) {
  if (item[1].test(js)) errors.push('forbidden capability detected: ' + item[0])
}

const css = cssFiles.map(function (file) { return fs.readFileSync(file, 'utf8') }).join('\n')
const modernCss = ['aspect-ratio', 'backdrop-filter', '100dvh', '100svh', ':focus-visible', 'inset:', 'clamp(', 'min(', 'max(']
for (const token of modernCss) {
  if (css.indexOf(token) >= 0) warnings.push('CSS compatibility review required for: ' + token)
}

for (const warning of warnings) console.log('WARN: ' + warning)
for (const error of errors) console.error('ERROR: ' + error)
if (errors.length) {
  console.error('FAILED: ' + errors.length + ' error(s), ' + warnings.length + ' warning(s)')
  process.exit(1)
}
console.log('PASS: ' + files.length + ' packaged files; all file extensions are allowed; ' + warnings.length + ' CSS compatibility warning(s)')
