// Utilidades para diseños factoriales de dos niveles y superficies de respuesta
import { mean, tCdf, variance } from './stats'

export const LETTERS = 'ABCDEFGH'.split('')

/** Matriz 2^k en orden estándar (codificada −1/+1) */
export function fullFactorial(k: number): number[][] {
  const rows: number[][] = []
  for (let i = 0; i < 2 ** k; i++) rows.push(Array.from({ length: k }, (_, j) => ((i >> j) & 1 ? 1 : -1)))
  return rows
}

/** Diseño fraccionado: k factores base completos + generadores (p. ej. D = ABC → [[0,1,2]]) */
export function fractional(kBase: number, generators: number[][]): number[][] {
  return fullFactorial(kBase).map((r) => [...r, ...generators.map((g) => g.reduce((s, j) => s * r[j], 1))])
}

/** Todos los términos (subconjuntos de factores) hasta el orden dado */
export function terms(k: number, maxOrder = k): number[][] {
  const out: number[][] = []
  const rec = (start: number, cur: number[]) => {
    if (cur.length) out.push([...cur])
    if (cur.length === maxOrder) return
    for (let j = start; j < k; j++) rec(j + 1, [...cur, j])
  }
  rec(0, [])
  return out.sort((a, b) => a.length - b.length || a.join().localeCompare(b.join()))
}
export const termName = (t: number[], names = LETTERS) => t.map((j) => names[j]).join('')

export interface Effect {
  term: number[]
  name: string
  effect: number
  se: number
  t: number
  p: number
}

/** Efectos de un diseño de dos niveles (con réplicas si las hay) */
export function effects(X: number[][], y: number[], maxOrder: number, names = LETTERS): { list: Effect[]; s: number; dfErr: number } {
  const k = X[0].length
  const ts = terms(k, maxOrder)
  const N = y.length
  // error puro de réplicas
  const groups = new Map<string, number[]>()
  X.forEach((r, i) => {
    const key = r.join(',')
    groups.set(key, [...(groups.get(key) ?? []), y[i]])
  })
  let ssPure = 0
  let dfErr = 0
  groups.forEach((g) => {
    if (g.length > 1) {
      ssPure += variance(g) * (g.length - 1)
      dfErr += g.length - 1
    }
  })
  const s = dfErr > 0 ? Math.sqrt(ssPure / dfErr) : NaN
  const list = ts.map((t) => {
    const sign = X.map((r) => t.reduce((acc, j) => acc * r[j], 1))
    const plus = y.filter((_, i) => sign[i] > 0)
    const minus = y.filter((_, i) => sign[i] < 0)
    const eff = mean(plus) - mean(minus)
    const se = dfErr > 0 ? (2 * s) / Math.sqrt(N) : NaN
    const tt = eff / se
    const p = dfErr > 0 ? 2 * (1 - tCdf(Math.abs(tt), dfErr)) : NaN
    return { term: t, name: termName(t, names), effect: eff, se, t: tt, p }
  })
  return { list, s, dfErr }
}

/** Cuantiles semi-normales para el gráfico de Daniel */
export function halfNormalScores(m: number): number[] {
  // aproximación de Blom sobre la normal estándar
  const out: number[] = []
  for (let i = 1; i <= m; i++) {
    const p = 0.5 + 0.5 * ((i - 0.375) / (m + 0.25))
    out.push(invNorm(p))
  }
  return out
}
function invNorm(p: number) {
  // Acklam simplificado vía bisección con erf aproximada
  let lo = -8
  let hi = 8
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    const c = 0.5 * (1 + erfApprox(mid / Math.SQRT2))
    if (c < p) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}
function erfApprox(x: number) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x))
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)
  return x >= 0 ? y : -y
}

/** Estructura de alias de un fraccionado: para cada término, qué otros términos tienen la misma columna */
export function aliases(X: number[][], maxOrder: number, names = LETTERS): string[][] {
  const k = X[0].length
  const ts = terms(k, maxOrder)
  const cols = ts.map((t) => X.map((r) => t.reduce((a, j) => a * r[j], 1)).join(','))
  const seen = new Map<string, string[]>()
  ts.forEach((t, i) => seen.set(cols[i], [...(seen.get(cols[i]) ?? []), termName(t, names)]))
  return [...seen.values()]
}
