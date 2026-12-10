import react from '@vitejs/plugin-react'
import { defineConfig, type ProxyOptions } from 'vite'

// Mailpit only accepts requests whose Origin is its own origin.
// The Vite proxy makes the browser call this app's origin, then rewrites
// Origin before forwarding to Mailpit.
const mailpitUrl = process.env.MAILPIT_URL ?? 'http://127.0.0.1:8025'

const mailpitProxy: ProxyOptions = {
  target: mailpitUrl,
  changeOrigin: true,
  ws: true,
  configure(proxy) {
    proxy.on('proxyReq', (proxyReq) => {
      proxyReq.setHeader('origin', mailpitUrl)
    })
    proxy.on('proxyReqWs', (proxyReq) => {
      proxyReq.setHeader('origin', mailpitUrl)
    })
  },
}

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': mailpitProxy,
      '/view': mailpitProxy,
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    proxy: {
      '/api': mailpitProxy,
      '/view': mailpitProxy,
    },
  },
})
