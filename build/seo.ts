// Genera en la compilación el contenido que leen buscadores y redes sociales:
// un índice HTML estático de las herramientas, robots.txt y sitemap.xml.
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

interface Tool {
  id: string
  name: string
  belt: string
  teaches: string
}

const BELT_NAMES: Record<string, string> = {
  base: 'Fundamentos',
  yellow: 'White / Yellow Belt',
  green: 'Green Belt',
  black: 'Black Belt',
  ie: 'Ingeniería Industrial',
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function readCatalog(file: string): Tool[] {
  const src = readFileSync(file, 'utf8')
  const str = String.raw`'((?:[^'\\]|\\.)+)'`
  const re = new RegExp(String.raw`\bm\(\s*${str},\s*${str},\s*'(\w+)',\s*\[[^\]]*\],\s*'\w+',\s*${str}`, 'g')
  return [...src.matchAll(re)].map((m) => ({ id: m[1], name: m[2], belt: m[3], teaches: m[4] }))
}

function catalogHtml(tools: Tool[]) {
  const groups = Object.entries(BELT_NAMES)
    .map(([belt, title]) => {
      const items = tools
        .filter((t) => t.belt === belt)
        .map((t) => `<li><a href="#/m/${t.id}">${esc(t.name)}</a>: ${esc(t.teaches)}</li>`)
        .join('')
      return items ? `<h2>${esc(title)}</h2><ul>${items}</ul>` : ''
    })
    .join('')
  return `<main class="static-index">
      <h1>Planta LSS: simulador Lean Six Sigma e Ingeniería Industrial</h1>
      <p>${tools.length} herramientas con teoría, fórmulas y simuladores interactivos: VSM, SPC, capacidad de proceso, DOE, FMEA, SMED, Kanban, MRP, teoría de colas, ergonomía y más. Gratis, en español y de código abierto.</p>
      ${groups}
    </main>`
}

export function seo(opts: { siteUrl: string; catalog: string }): Plugin {
  const siteUrl = opts.siteUrl.endsWith('/') ? opts.siteUrl : `${opts.siteUrl}/`
  return {
    name: 'planta-lss-seo',
    transformIndexHtml(html) {
      const tools = readCatalog(opts.catalog)
      if (tools.length === 0) throw new Error('seo: no se encontraron herramientas en el catálogo')
      return html.replaceAll('__SITE_URL__', siteUrl).replaceAll('__TOOL_COUNT__', String(tools.length)).replace('<!-- static-index -->', catalogHtml(tools))
    },
    generateBundle() {
      const today = new Date().toISOString().slice(0, 10)
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}sitemap.xml\n` })
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${siteUrl}</loc><lastmod>${today}</lastmod></url>\n</urlset>\n`,
      })
    },
  }
}
