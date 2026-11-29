import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Where the API listens. Set API_TARGET to use another port.
const api = process.env.API_TARGET || 'http://127.0.0.1:3001'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The legal pages render the Markdown drafts in ../docs, which sit outside the client root.
    fs: { allow: ['..'] },
    // The API runs on this PC (see Server/). Proxying keeps the browser on one origin, so session cookies stay first-party.
    proxy: { '/api': { target: api, changeOrigin: false } },
  },
  preview: { proxy: { '/api': { target: api, changeOrigin: false } } },
})
