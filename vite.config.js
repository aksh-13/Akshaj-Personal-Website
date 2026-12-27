import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      // The portfolio, plus the standalone project page at /llama-kernels/
      input: ['index.html', 'llama-kernels/index.html'],
    },
  },
})
