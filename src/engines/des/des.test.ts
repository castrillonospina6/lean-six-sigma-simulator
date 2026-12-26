import { describe, expect, it } from 'vitest'
import { erlangC, mmc } from './des'

describe('teoría de colas', () => {
  it('Erlang C con a = 2 erlangs y 3 servidores', () => {
    expect(erlangC(2, 1, 3)).toBeCloseTo(4 / 9, 10)
  })

  it('M/M/1 coincide con las fórmulas cerradas', () => {
    const r = mmc(1, 2, 1)
    expect(r.rho).toBeCloseTo(0.5, 10)
    expect(r.wq).toBeCloseTo(0.5, 10)
    expect(r.l).toBeCloseTo(1, 10)
  })

  it('un sistema saturado no tiene estado estable', () => {
    expect(mmc(3, 1, 3).wq).toBe(Infinity)
  })
})
