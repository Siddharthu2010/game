import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Relative base so the built dist/ can be hosted from any subpath
  // (GitHub Pages project sites, static folders, etc.).
  base: './',
})
