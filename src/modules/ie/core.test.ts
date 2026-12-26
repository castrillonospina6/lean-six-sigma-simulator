import { describe, expect, it } from 'vitest'
import { niosh, rula, reba, type Posture } from './ergoCore'
import { ITEMS, PLAN_OPTIONS, bestPlan, runMrp } from './mrpCore'

const NEUTRAL: Posture = {
  trunk: 0,
  neck: 5,
  upperArm: 10,
  lowerArm: 80,
  wrist: 0,
  knee: 0,
  shoulderRaised: false,
  armAbducted: false,
  armSupported: false,
  acrossMidline: false,
  wristDeviated: false,
  wristTwistEnd: false,
  neckTwisted: false,
  trunkTwisted: false,
  legsBalanced: true,
  load: 0,
  repetitive: false,
  shock: false,
  coupling: 0,
}

const AWKWARD: Posture = { ...NEUTRAL, trunk: 70, neck: 30, upperArm: 100, lowerArm: 120, wrist: 30, shoulderRaised: true, trunkTwisted: true, neckTwisted: true, load: 12, repetitive: true }

describe('ergonomía', () => {
  it('NIOSH en condiciones ideales da RWL = 23 kg', () => {
    const r = niosh({ L: 23, H: 25, V: 75, D: 25, A: 0, F: 0.2, dur: 1, coupling: 'good' })
    expect(r.RWL).toBeCloseTo(23, 6)
    expect(r.LI).toBeCloseTo(1, 6)
  })

  it('RULA y REBA penalizan una postura forzada', () => {
    expect(rula(NEUTRAL).score).toBeLessThanOrEqual(3)
    expect(rula(AWKWARD).score).toBeGreaterThan(rula(NEUTRAL).score)
    expect(reba(AWKWARD).score).toBeGreaterThan(reba(NEUTRAL).score)
  })
})

describe('MRP', () => {
  it('el mejor plan cumple sin atrasos ni sobrecarga y cuesta menos que lote a lote', () => {
    const best = bestPlan()
    const r = runMrp(best.plans)
    expect(r.pastDue).toBe(0)
    expect(r.over).toBe(0)
    const l4l = Object.fromEntries(ITEMS.filter((i) => i.level > 0).map((i) => [i.id, PLAN_OPTIONS[0]]))
    expect(best.cost).toBeLessThan(runMrp(l4l).cost)
  })
})
