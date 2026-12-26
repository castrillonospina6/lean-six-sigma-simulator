const nf = new Map<string, Intl.NumberFormat>()

export function fmt(x: number | null | undefined, digits = 2): string {
  if (x === null || x === undefined || Number.isNaN(x)) return '—'
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞'
  const key = String(digits)
  if (!nf.has(key)) nf.set(key, new Intl.NumberFormat('es-CO', { maximumFractionDigits: digits, minimumFractionDigits: 0 }))
  return nf.get(key)!.format(x)
}

export function fmtFixed(x: number | null | undefined, digits = 2): string {
  if (x === null || x === undefined || Number.isNaN(x)) return '—'
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞'
  return new Intl.NumberFormat('es-CO', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(x)
}

export const pct = (x: number, digits = 1) => (Number.isFinite(x) ? `${fmtFixed(x * 100, digits)} %` : '—')

export function money(x: number, digits = 0): string {
  return '$' + fmt(x, digits)
}

export function fmtP(p: number): string {
  if (!Number.isFinite(p)) return '—'
  if (p < 0.0001) return '< 0,0001'
  return fmtFixed(p, 4)
}

export function clamp(x: number, a: number, b: number) {
  return Math.max(a, Math.min(b, x))
}

export const round = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d

export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`
}

export function downloadText(filename: string, text: string, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime + ';charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function toCSV(rows: (string | number)[][]): string {
  return rows.map((r) => r.map((c) => (typeof c === 'string' && /[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : String(c))).join(';')).join('\n')
}
