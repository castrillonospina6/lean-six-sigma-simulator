import { describe, expect, it } from 'vitest'
import { anovaOneWay, chi2Inv, erf, fInv, lgamma, mean, normCdf, normInv, ols, quantile, sd, sigmaLevelFromDpmo, tCdf, tInv, tOneSample } from './stats'

// Valores de referencia calculados con R 4.x (qnorm, qt, qchisq, qf, pt, ...)
describe('distribuciones', () => {
  it('normal estándar', () => {
    expect(normInv(0.975)).toBeCloseTo(1.959964, 5)
    expect(normInv(0.5)).toBeCloseTo(0, 8)
    expect(normCdf(1.96)).toBeCloseTo(0.9750021, 6)
    expect(erf(1)).toBeCloseTo(0.8427008, 6)
  })

  it('t de Student', () => {
    expect(tInv(0.975, 10)).toBeCloseTo(2.228139, 4)
    expect(tCdf(2.228139, 10)).toBeCloseTo(0.975, 5)
  })

  it('chi cuadrado y F', () => {
    expect(chi2Inv(0.95, 1)).toBeCloseTo(3.841459, 4)
    expect(chi2Inv(0.95, 10)).toBeCloseTo(18.30704, 3)
    expect(fInv(0.95, 2, 10)).toBeCloseTo(4.102821, 4)
  })

  it('log-gamma', () => {
    expect(lgamma(5)).toBeCloseTo(Math.log(24), 8)
  })
})

describe('descriptivos', () => {
  it('media, desviación y cuantiles', () => {
    const x = [2, 4, 4, 4, 5, 5, 7, 9]
    expect(mean(x)).toBe(5)
    expect(sd(x)).toBeCloseTo(2.13809, 4)
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3)
  })
})

describe('pruebas de hipótesis', () => {
  it('t de una muestra', () => {
    const r = tOneSample([1, 2, 3, 4, 5], 2)
    expect(r.stat).toBeCloseTo(1.414214, 5)
    expect(r.p).toBeCloseTo(0.2302, 3)
  })

  it('ANOVA de un factor', () => {
    const r = anovaOneWay([
      [1, 2, 3],
      [4, 5, 6],
      [7, 8, 9],
    ])
    expect(r.ssb).toBeCloseTo(54, 8)
    expect(r.ssw).toBeCloseTo(6, 8)
    expect(r.stat).toBeCloseTo(27, 8)
    expect(r.p).toBeCloseTo(0.001, 6)
  })
})

describe('regresión', () => {
  it('recupera una recta exacta', () => {
    const x = [1, 2, 3, 4, 5]
    const r = ols(
      x.map((v) => [v]),
      x.map((v) => 1 + 2 * v),
    )
    expect(r).not.toBeNull()
    expect(r!.coef[0]).toBeCloseTo(1, 8)
    expect(r!.coef[1]).toBeCloseTo(2, 8)
    expect(r!.r2).toBeCloseTo(1, 8)
  })
})

describe('nivel sigma', () => {
  it('3,4 DPMO equivale a seis sigma con desplazamiento de 1,5', () => {
    expect(sigmaLevelFromDpmo(3.4)).toBeCloseTo(6, 2)
    expect(sigmaLevelFromDpmo(66807)).toBeCloseTo(3, 2)
  })
})
