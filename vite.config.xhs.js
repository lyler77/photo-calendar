import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'
import { copyFileSync, mkdirSync } from 'node:fs'

export default defineConfig({
  plugins: [
    vue(),
    {
      name: 'xhs-static-entry',
      closeBundle() {
        const outputDir = resolve(__dirname, 'dist-xhs')
        mkdirSync(outputDir, { recursive: true })
        copyFileSync(resolve(__dirname, 'xhs/index.html'), resolve(outputDir, 'index.html'))
      }
    }
  ],
  build: {
    target: ['es2017', 'chrome61'],
    outDir: 'dist-xhs',
    emptyOutDir: true,
    cssCodeSplit: false,
    sourcemap: false,
    lib: {
      entry: resolve(__dirname, 'src/main.js'),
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
