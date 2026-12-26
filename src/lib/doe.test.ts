import { describe, expect, it } from 'vitest'
import { effects, fractional, fullFactorial } from './doe'

describe('diseños factoriales', () => {
  it('genera 2^k corridas balanceadas y ortogonales', () => {
    const X = fullFactorial(3)
    expect(X).toHaveLength(8)
    for (let j = 0; j < 3; j++) expect(X.reduce((s, r) => s + r[j], 0)).toBe(0)
    expect(X.reduce((s, r) => s + r[0] * r[1], 0)).toBe(0)
  })

  it('construye la fracción con el generador D = ABC', () => {
    const X = fractional(3, [[0, 1, 2]])
    expect(X).toHaveLength(8)
    X.forEach((r) => expect(r[3]).toBe(r[0] * r[1] * r[2]))
  })

  it('estima efectos como diferencia de medias entre niveles', () => {
    const X = fullFactorial(3)
    const y = X.map(([a, b]) => 10 + 3 * a - 2 * b)
    const { list } = effects(X, y, 1)
    const byName = Object.fromEntries(list.map((e) => [e.name, e.effect]))
    expect(byName.A).toBeCloseTo(6, 8)
    expect(byName.B).toBeCloseTo(-4, 8)
    expect(byName.C).toBeCloseTo(0, 8)
  })
})
