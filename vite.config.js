import react from '@vitejs/plugin-react'
import { mkdirSync, copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

function reservationsStaticEntry() {
  return {
    name: 'reservations-static-entry',
    apply: 'build',
    closeBundle() {
      const outDir = resolve('dist')
      const source = resolve(outDir, 'index.html')
      const targetDir = resolve(outDir, 'reservations')
      mkdirSync(targetDir, { recursive: true })
      copyFileSync(source, resolve(targetDir, 'index.html'))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), reservationsStaticEntry()],
})
