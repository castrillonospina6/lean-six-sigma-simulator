// Generador pseudoaleatorio reproducible (mulberry32) + distribuciones

export type RNG = () => number

export function makeRng(seed = Date.now()): RNG {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const randomSeed = () => Math.floor(Math.random() * 1e9)

export function normal(rng: RNG, mu = 0, sigma = 1): number {
  let u = 0
  let v = 0
  while (u === 0) u = rng()
  while (v === 0) v = rng()
  return mu + sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

export function exponential(rng: RNG, mean: number): number {
  return -mean * Math.log(1 - rng())
}

export function poisson(rng: RNG, lambda: number): number {
  if (lambda > 40) return Math.max(0, Math.round(normal(rng, lambda, Math.sqrt(lambda))))
  const L = Math.exp(-lambda)
  let k = 0
  let p = 1
  do {
    k++
    p *= rng()
  } while (p > L)
  return k - 1
}

export function binomial(rng: RNG, n: number, p: number): number {
  if (n > 200) return Math.max(0, Math.min(n, Math.round(normal(rng, n * p, Math.sqrt(n * p * (1 - p))))))
  let x = 0
  for (let i = 0; i < n; i++) if (rng() < p) x++
  return x
}

export function uniform(rng: RNG, a: number, b: number): number {
  return a + (b - a) * rng()
}

export function triangular(rng: RNG, a: number, m: number, b: number): number {
  const u = rng()
  const f = (m - a) / (b - a)
  return u < f ? a + Math.sqrt(u * (b - a) * (m - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - m))
}

export function lognormalByMean(rng: RNG, mean: number, cv: number): number {
  const s2 = Math.log(1 + cv * cv)
  const mu = Math.log(mean) - s2 / 2
  return Math.exp(normal(rng, mu, Math.sqrt(s2)))
}

export function pick<T>(rng: RNG, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)]
}

export function shuffle<T>(rng: RNG, arr: readonly T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export type Dist =
  | { kind: 'const'; value: number }
  | { kind: 'normal'; mean: number; sd: number }
  | { kind: 'exp'; mean: number }
  | { kind: 'uniform'; min: number; max: number }
  | { kind: 'tri'; min: number; mode: number; max: number }

export function sample(rng: RNG, d: Dist): number {
  switch (d.kind) {
    case 'const':
      return d.value
    case 'normal':
      return Math.max(0.0001, normal(rng, d.mean, d.sd))
    case 'exp':
      return exponential(rng, d.mean)
    case 'uniform':
      return uniform(rng, d.min, d.max)
    case 'tri':
      return triangular(rng, d.min, d.mode, d.max)
  }
}

export function distMean(d: Dist): number {
  switch (d.kind) {
    case 'const':
      return d.value
    case 'normal':
      return d.mean
    case 'exp':
      return d.mean
    case 'uniform':
      return (d.min + d.max) / 2
    case 'tri':
      return (d.min + d.mode + d.max) / 3
  }
}
