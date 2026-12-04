import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { copyFileSync, mkdirSync } from 'node:fs'

const projectRoot = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  define: {
    __XHS_MINITOOL__: true,
    // Vue and some bundled dependencies inspect this Node.js variable at runtime.
    // The mini-tool WebView has no process global, so replace it at build time.
    'process.env.NODE_ENV': JSON.stringify('production')
  },
  publicDir: false,
  resolve: {
    alias: [{ find: './useDraftDB', replacement: resolve(projectRoot, 'xhs/useDraftDB.js') }]
  },
  plugins: [
    vue(),
    {
      name: 'xhs-static-entry',
      closeBundle() {
        const outputDir = resolve(projectRoot, 'dist-xhs')
        mkdirSync(outputDir, { recursive: true })
        copyFileSync(resolve(projectRoot, 'xhs/index.html'), resolve(outputDir, 'index.html'))
        copyFileSync(resolve(projectRoot, 'xhs/boot-diagnostics.js'), resolve(outputDir, 'boot-diagnostics.js'))
      }
    }
  ],
  build: {
    target: ['es2017', 'chrome61'],
    cssTarget: ['chrome61', 'ios18.4'],
    outDir: 'dist-xhs',
    emptyOutDir: true,
    cssCodeSplit: false,
    sourcemap: false,
    lib: {
      entry: resolve(projectRoot, 'xhs/main.js'),
      name: 'PhotoCalendar',
      formats: ['iife'],
      fileName: function () { return 'assets/app.js' },
      cssFileName: 'assets/app'
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        assetFileNames: 'assets/[name][extname]'
      }
    }
  }
})
