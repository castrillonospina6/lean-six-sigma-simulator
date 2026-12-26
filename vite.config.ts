/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { seo } from './build/seo.ts'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { homepage: string }

export default defineConfig({
  base: './',
  plugins: [react(), seo({ siteUrl: process.env.SITE_URL ?? pkg.homepage, catalog: 'src/catalog.ts' })],
  test: {
    include: ['src/**/*.test.ts'],
  },
})
