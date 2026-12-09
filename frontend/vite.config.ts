import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { networkInterfaces } from 'node:os'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:4000', changeOrigin: true },
      '/socket.io': { target: 'http://127.0.0.1:4000', ws: true, changeOrigin: true },
    },
  },
  define: {
    __KURO_LAN_URLS__: JSON.stringify(Object.values(networkInterfaces()).flatMap(entries =>
      (entries ?? []).filter(entry => entry.family === 'IPv4' && !entry.internal)
        .map(entry => 'http://' + entry.address + ':5173')
    )),
  },
})
