import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  build: {
    rollupOptions: {
      output: {
        // The map and the charts are the two heavy dependencies and neither is
        // needed to paint the first screen. Splitting them keeps the initial
        // download small on a rural connection, which is rather the point.
        manualChunks: {
          maplibre: ['maplibre-gl'],
          charts: ['recharts'],
          react: ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
})
