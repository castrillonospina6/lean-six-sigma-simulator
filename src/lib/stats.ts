// Motor estadístico: descriptivos, distribuciones, pruebas y regresión

export const sum = (a: readonly number[]) => a.reduce((s, x) => s + x, 0)
export const mean = (a: readonly number[]) => (a.length ? sum(a) / a.length : NaN)
export function variance(a: readonly number[]): number {
  if (a.length < 2) return 0
  const m = mean(a)
  return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)
}
export const sd = (a: readonly number[]) => Math.sqrt(variance(a))
export const min = (a: readonly number[]) => a.reduce((m, x) => (x < m ? x : m), Infinity)
export const max = (a: readonly number[]) => a.reduce((m, x) => (x > m ? x : m), -Infinity)
export function quantile(a: readonly number[], q: number): number {
  const s = [...a].sort((x, y) => x - y)
  if (!s.length) return NaN
  const pos = (s.length - 1) * q
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  return s[lo] + (s[hi] - s[lo]) * (pos - lo)
}
export const median = (a: readonly number[]) => quantile(a, 0.5)
export function linspace(a: number, b: number, n: number): number[] {
  return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1))
}
export function correlation(x: readonly number[], y: readonly number[]): number {
  const mx = mean(x)
  const my = mean(y)
  let sxy = 0
  let sxx = 0
  let syy = 0
  for (let i = 0; i < x.length; i++) {
    sxy += (x[i] - mx) * (y[i] - my)
    sxx += (x[i] - mx) ** 2
    syy += (y[i] - my) ** 2
  }
  return sxy / Math.sqrt(sxx * syy)
}

// ---------- Funciones especiales ----------
export function lgamma(x: number): number {
  const g = 7
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ]
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x)
  x -= 1
  let a = c[0]
  const t = x + g + 0.5
  for (let i = 1; i < g + 2; i++) a += c[i] / (x + i)
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a)
}

function betacf(a: number, b: number, x: number): number {
  const MAXIT = 300
  const EPS = 3e-14
  const FPMIN = 1e-300
  const qab = a + b
  const qap = a + 1
  const qam = a - 1
  let c = 1
  let d = 1 - (qab * x) / qap
  if (Math.abs(d) < FPMIN) d = FPMIN
  d = 1 / d
  let h = d
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    h *= d * c
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < EPS) break
  }
  return h
}

/** Beta incompleta regularizada I_x(a,b) */
export function betai(a: number, b: number, x: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x))
  if (x < (a + 1) / (a + b + 2)) return (bt * betacf(a, b, x)) / a
  return 1 - (bt * betacf(b, a, 1 - x)) / b
}

/** Gamma incompleta regularizada P(a,x) */
export function gammp(a: number, x: number): number {
  if (x <= 0) return 0
  const gln = lgamma(a)
  if (x < a + 1) {
    let ap = a
    let s = 1 / a
    let del = s
    for (let n = 0; n < 500; n++) {
      ap += 1
      del *= x / ap
      s += del
      if (Math.abs(del) < Math.abs(s) * 1e-15) break
    }
    return s * Math.exp(-x + a * Math.log(x) - gln)
  }
  let b = x + 1 - a
  let c = 1 / 1e-300
  let d = 1 / b
  let h = d
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a)
    b += 2
    d = an * d + b
    if (Math.abs(d) < 1e-300) d = 1e-300
    c = b + an / c
    if (Math.abs(c) < 1e-300) c = 1e-300
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < 1e-15) break
  }
  return 1 - Math.exp(-x + a * Math.log(x) - gln) * h
}

export function erf(x: number): number {
  return x >= 0 ? gammp(0.5, x * x) : -gammp(0.5, x * x)
}

// ---------- Distribuciones ----------
export const normPdf = (x: number, mu = 0, s = 1) => Math.exp(-0.5 * ((x - mu) / s) ** 2) / (s * Math.sqrt(2 * Math.PI))
export const normCdf = (x: number, mu = 0, s = 1) => 0.5 * (1 + erf((x - mu) / (s * Math.SQRT2)))

/** Inversa normal estándar (algoritmo de Acklam) */
export function normInv(p: number): number {
  if (p <= 0) return -Infinity
  if (p >= 1) return Infinity
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239]
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572]
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783]
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416]
  const pl = 0.02425
  let q: number
  let r: number
  if (p < pl) {
    q = Math.sqrt(-2 * Math.log(p))
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  }
  if (p <= 1 - pl) {
    q = p - 0.5
    r = q * q
    return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
  }
  q = Math.sqrt(-2 * Math.log(1 - p))
  return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
}

export function tCdf(t: number, df: number): number {
  const x = df / (df + t * t)
  const tail = 0.5 * betai(df / 2, 0.5, x)
  return t >= 0 ? 1 - tail : tail
}
export function tInv(p: number, df: number): number {
  let lo = -1000
  let hi = 1000
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2
    if (tCdf(mid, df) < p) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}
export function fCdf(f: number, d1: number, d2: number): number {
  if (f <= 0) return 0
  return betai(d1 / 2, d2 / 2, (d1 * f) / (d1 * f + d2))
}
export function chi2Cdf(x: number, k: number): number {
  return gammp(k / 2, x / 2)
}
export function chi2Inv(p: number, k: number): number {
  let lo = 0
  let hi = 1000
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2
    if (chi2Cdf(mid, k) < p) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}
export function fInv(p: number, d1: number, d2: number): number {
  let lo = 0
  let hi = 1000
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2
    if (fCdf(mid, d1, d2) < p) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

// ---------- Pruebas de hipótesis ----------
export type Alt = 'two' | 'less' | 'greater'
export interface TestResult {
  name: string
  stat: number
  statName: string
  df: number | [number, number]
  p: number
  extra?: Record<string, number>
}

function pFromT(t: number, df: number, alt: Alt) {
  if (alt === 'two') return 2 * (1 - tCdf(Math.abs(t), df))
  if (alt === 'less') return tCdf(t, df)
  return 1 - tCdf(t, df)
}

export function tOneSample(x: number[], mu0: number, alt: Alt = 'two'): TestResult {
  const n = x.length
  const t = (mean(x) - mu0) / (sd(x) / Math.sqrt(n))
  return { name: 't de una muestra', stat: t, statName: 't', df: n - 1, p: pFromT(t, n - 1, alt), extra: { media: mean(x), s: sd(x) } }
}

export function tTwoSample(a: number[], b: number[], alt: Alt = 'two'): TestResult {
  const va = variance(a) / a.length
  const vb = variance(b) / b.length
  const t = (mean(a) - mean(b)) / Math.sqrt(va + vb)
  const df = (va + vb) ** 2 / (va ** 2 / (a.length - 1) + vb ** 2 / (b.length - 1))
  return { name: 't de dos muestras (Welch)', stat: t, statName: 't', df, p: pFromT(t, df, alt), extra: { 'media A': mean(a), 'media B': mean(b) } }
}

export function tPaired(a: number[], b: number[], alt: Alt = 'two'): TestResult {
  const d = a.map((x, i) => x - b[i])
  const r = tOneSample(d, 0, alt)
  return { ...r, name: 't pareada', extra: { 'media dif.': mean(d), 's dif.': sd(d) } }
}

export interface AnovaResult extends TestResult {
  ssb: number
  ssw: number
  sst: number
  msb: number
  msw: number
}
export function anovaOneWay(groups: number[][]): AnovaResult {
  const all = groups.flat()
  const gm = mean(all)
  const k = groups.length
  const N = all.length
  const ssb = groups.reduce((s, g) => s + g.length * (mean(g) - gm) ** 2, 0)
  const ssw = groups.reduce((s, g) => s + g.reduce((ss, x) => ss + (x - mean(g)) ** 2, 0), 0)
  const msb = ssb / (k - 1)
  const msw = ssw / (N - k)
  const F = msb / msw
  return { name: 'ANOVA de un factor', stat: F, statName: 'F', df: [k - 1, N - k], p: 1 - fCdf(F, k - 1, N - k), ssb, ssw, sst: ssb + ssw, msb, msw }
}

export function chi2Independence(table: number[][]): TestResult & { expected: number[][] } {
  const rows = table.map((r) => sum(r))
  const cols = table[0].map((_, j) => sum(table.map((r) => r[j])))
  const N = sum(rows)
  const expected = table.map((r, i) => r.map((_, j) => (rows[i] * cols[j]) / N))
  let chi = 0
  table.forEach((r, i) => r.forEach((o, j) => (chi += (o - expected[i][j]) ** 2 / expected[i][j])))
  const df = (table.length - 1) * (table[0].length - 1)
  return { name: 'Chi-cuadrado de independencia', stat: chi, statName: 'χ²', df, p: 1 - chi2Cdf(chi, df), expected }
}

export function fTestVariances(a: number[], b: number[]): TestResult {
  const F = variance(a) / variance(b)
  const d1 = a.length - 1
  const d2 = b.length - 1
  const p = 2 * Math.min(fCdf(F, d1, d2), 1 - fCdf(F, d1, d2))
  return { name: 'F de igualdad de varianzas', stat: F, statName: 'F', df: [d1, d2], p }
}

// ---------- Álgebra y regresión ----------
export function transpose(m: number[][]): number[][] {
  return m[0].map((_, j) => m.map((r) => r[j]))
}
export function matMul(a: number[][], b: number[][]): number[][] {
  return a.map((r) => b[0].map((_, j) => r.reduce((s, v, k) => s + v * b[k][j], 0)))
}
export function invert(m: number[][]): number[][] | null {
  const n = m.length
  const a = m.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r
    if (Math.abs(a[p][c]) < 1e-12) return null
    ;[a[c], a[p]] = [a[p], a[c]]
    const pv = a[c][c]
    for (let j = 0; j < 2 * n; j++) a[c][j] /= pv
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const f = a[r][c]
      if (f !== 0) for (let j = 0; j < 2 * n; j++) a[r][j] -= f * a[c][j]
    }
  }
  return a.map((r) => r.slice(n))
}

export interface OLSResult {
  coef: number[]
  se: number[]
  t: number[]
  p: number[]
  r2: number
  adjR2: number
  mse: number
  sse: number
  sst: number
  F: number
  pF: number
  fitted: number[]
  residuals: number[]
  n: number
  k: number
  xtxInv: number[][]
}

/** Mínimos cuadrados ordinarios. X sin columna de unos: se agrega intercepto. */
export function ols(X: number[][], y: number[], intercept = true): OLSResult | null {
  const D = intercept ? X.map((r) => [1, ...r]) : X
  const Xt = transpose(D)
  const inv = invert(matMul(Xt, D))
  if (!inv) return null
  const Xty = Xt.map((r) => r.reduce((s, v, i) => s + v * y[i], 0))
  const coef = inv.map((r) => r.reduce((s, v, i) => s + v * Xty[i], 0))
  const fitted = D.map((r) => r.reduce((s, v, i) => s + v * coef[i], 0))
  const residuals = y.map((v, i) => v - fitted[i])
  const n = y.length
  const p = coef.length
  const sse = sum(residuals.map((e) => e * e))
  const my = mean(y)
  const sst = sum(y.map((v) => (v - my) ** 2))
  const dfE = Math.max(1, n - p)
  const mse = sse / dfE
  const se = inv.map((r, i) => Math.sqrt(Math.max(0, r[i] * mse)))
  const t = coef.map((c, i) => c / se[i])
  const pv = t.map((tt) => 2 * (1 - tCdf(Math.abs(tt), dfE)))
  const r2 = 1 - sse / sst
  const kReg = intercept ? p - 1 : p
  const adjR2 = 1 - ((1 - r2) * (n - 1)) / dfE
  const F = kReg > 0 ? (sst - sse) / kReg / mse : 0
  const pF = kReg > 0 ? 1 - fCdf(F, kReg, dfE) : 1
  return { coef, se, t, p: pv, r2, adjR2, mse, sse, sst, F, pF, fitted, residuals, n, k: kReg, xtxInv: inv }
}

export function simpleRegression(x: number[], y: number[]) {
  const r = ols(
    x.map((v) => [v]),
    y,
  )!
  return { b0: r.coef[0], b1: r.coef[1], r: correlation(x, y), ...r }
}

// ---------- Constantes SPC (n = tamaño de subgrupo) ----------
export const SPC: Record<number, { d2: number; d3: number; A2: number; D3: number; D4: number; A3: number; B3: number; B4: number; c4: number }> = {
  2: { d2: 1.128, d3: 0.853, A2: 1.88, D3: 0, D4: 3.267, A3: 2.659, B3: 0, B4: 3.267, c4: 0.7979 },
  3: { d2: 1.693, d3: 0.888, A2: 1.023, D3: 0, D4: 2.574, A3: 1.954, B3: 0, B4: 2.568, c4: 0.8862 },
  4: { d2: 2.059, d3: 0.88, A2: 0.729, D3: 0, D4: 2.282, A3: 1.628, B3: 0, B4: 2.266, c4: 0.9213 },
  5: { d2: 2.326, d3: 0.864, A2: 0.577, D3: 0, D4: 2.114, A3: 1.427, B3: 0, B4: 2.089, c4: 0.94 },
  6: { d2: 2.534, d3: 0.848, A2: 0.483, D3: 0, D4: 2.004, A3: 1.287, B3: 0.03, B4: 1.97, c4: 0.9515 },
  7: { d2: 2.704, d3: 0.833, A2: 0.419, D3: 0.076, D4: 1.924, A3: 1.182, B3: 0.118, B4: 1.882, c4: 0.9594 },
  8: { d2: 2.847, d3: 0.82, A2: 0.373, D3: 0.136, D4: 1.864, A3: 1.099, B3: 0.185, B4: 1.815, c4: 0.965 },
  9: { d2: 2.97, d3: 0.808, A2: 0.337, D3: 0.184, D4: 1.816, A3: 1.032, B3: 0.239, B4: 1.761, c4: 0.9693 },
  10: { d2: 3.078, d3: 0.797, A2: 0.308, D3: 0.223, D4: 1.777, A3: 0.975, B3: 0.284, B4: 1.716, c4: 0.9727 },
}

// ---------- Histograma ----------
export function histogram(data: number[], bins?: number, lo?: number, hi?: number) {
  const n = data.length
  const k = bins ?? Math.max(5, Math.min(30, Math.round(Math.sqrt(n))))
  const a = lo ?? min(data)
  const b = hi ?? max(data)
  const w = (b - a) / k || 1
  const counts = Array(k).fill(0)
  for (const x of data) {
    let i = Math.floor((x - a) / w)
    if (i >= k) i = k - 1
    if (i < 0) i = 0
    counts[i]++
  }
  return counts.map((c, i) => ({ x0: a + i * w, x1: a + (i + 1) * w, count: c }))
}

/** Nivel sigma de largo plazo con desplazamiento de 1.5σ */
export function sigmaLevelFromDpmo(dpmo: number): number {
  if (dpmo <= 0) return 6 + 1.5
  if (dpmo >= 1e6) return 0
  return normInv(1 - dpmo / 1e6) + 1.5
}
