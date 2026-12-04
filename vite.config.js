import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  define: { __XHS_MINITOOL__: false },
  plugins: [vue()],
})
