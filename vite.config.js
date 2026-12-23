import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

const apiTarget = process.env.VITE_API_TARGET || 'http://localhost:8087'
const wsTarget = process.env.VITE_WS_TARGET || 'ws://127.0.0.1:8087'

export default defineConfig({
  base: '/user/',
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    port: 8085,
    proxy: {
      // 开发时把 /api 请求转发到后端，避免跨域
      '/api': {
        target: apiTarget,
        changeOrigin: true
      },
      '/ws': {
        target: wsTarget,
        changeOrigin: true,
        ws: true
      }
    }
  }
})
