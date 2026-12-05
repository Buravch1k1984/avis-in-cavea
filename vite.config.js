import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

const page = (name) => fileURLToPath(new URL(`./${name}`, import.meta.url))

export default defineConfig({
  base: '/avis-in-cavea/',
  plugins: [tailwindcss()],
  build: {
    rollupOptions: {
      input: {
        main: page('index.html'),
        sketches: page('sketches.html')
      }
    }
  }
})
