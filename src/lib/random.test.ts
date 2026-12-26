import { describe, expect, it } from 'vitest'
import { makeRng, normal } from './random'
import { mean, sd } from './stats'

describe('generador pseudoaleatorio', () => {
  it('es reproducible con la misma semilla', () => {
    const a = makeRng(42)
    const b = makeRng(42)
    for (let i = 0; i < 100; i++) expect(a()).toBe(b())
  })

  it('produce valores en [0, 1) y una normal con los parámetros pedidos', () => {
    const rng = makeRng(7)
    const u = Array.from({ length: 1000 }, () => rng())
    expect(Math.min(...u)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...u)).toBeLessThan(1)
    const z = Array.from({ length: 20000 }, () => normal(rng, 50, 4))
    expect(mean(z)).toBeCloseTo(50, 0)
    expect(sd(z)).toBeCloseTo(4, 0)
  })
})
