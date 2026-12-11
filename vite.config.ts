import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type ProxyOptions } from 'vite'

const packageVersion = (
  JSON.parse(
    readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
  ) as { version: string }
).version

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
    // Mailpit allows remote images in its preview; the workbench promises a
    // sandbox with remote assets blocked, so enforce it at the proxy boundary.
    // Only an explicit `allowremote=1` view request widens img-src; every other
    // directive stays identical.
    proxy.on('proxyRes', (proxyRes, req) => {
      if (req.url?.startsWith('/view/')) {
        const url = new URL(req.url, 'http://mailpit.local')
        const allowRemote = url.searchParams.get('allowremote') === '1'
        proxyRes.headers['content-security-policy'] = [
          "default-src 'none'",
          allowRemote ? 'img-src * data:' : "img-src 'self' data:",
          "style-src 'self' 'unsafe-inline'",
          "font-src 'self' data:",
          "media-src 'self'",
          "script-src 'none'",
          "form-action 'none'",
          "base-uri 'none'",
        ].join('; ')
      }
    })
  },
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(packageVersion),
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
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
