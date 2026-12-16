import react from '@vitejs/plugin-react'
import { mkdirSync, copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

function spaStaticEntries() {
  const routes = ['reservations', 'admin', 'admin/login']
  return {
    name: 'spa-static-entries',
    apply: 'build',
    closeBundle() {
      const outDir = resolve('dist')
      const source = resolve(outDir, 'index.html')
      for (const route of routes) {
        const targetDir = resolve(outDir, route)
        mkdirSync(targetDir, { recursive: true })
        copyFileSync(source, resolve(targetDir, 'index.html'))
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), spaStaticEntries()],
})
