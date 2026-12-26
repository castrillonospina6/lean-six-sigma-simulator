// Métodos de evaluación ergonómica: RULA (McAtamney y Corlett, 1993), REBA (Hignett y McAtamney, 2000) y ecuación NIOSH revisada (1991).

export interface Posture {
  trunk: number // flexión del tronco (°), negativo = extensión
  neck: number // flexión del cuello (°), negativo = extensión
  upperArm: number // flexión del brazo respecto al tronco (°)
  lowerArm: number // flexión del antebrazo (°)
  wrist: number // flexión/extensión de muñeca (° absolutos)
  knee: number // flexión de rodilla (°)
  shoulderRaised: boolean
  armAbducted: boolean
  armSupported: boolean
  acrossMidline: boolean
  wristDeviated: boolean
  wristTwistEnd: boolean
  neckTwisted: boolean
  trunkTwisted: boolean
  legsBalanced: boolean
  load: number // kg
  repetitive: boolean
  shock: boolean
  coupling: 0 | 1 | 2 | 3
}

const clampIdx = (v: number, max: number) => Math.max(1, Math.min(max, v))

/* ---------- RULA ---------- */
const RULA_A: number[][][] = [
  [
    [1, 2, 2, 2, 2, 3, 3, 3],
    [2, 2, 2, 2, 3, 3, 3, 3],
    [2, 3, 2, 3, 3, 3, 4, 4],
  ],
  [
    [2, 3, 3, 3, 3, 4, 4, 4],
    [3, 3, 3, 3, 3, 4, 4, 4],
    [3, 4, 4, 4, 4, 4, 5, 5],
  ],
  [
    [3, 3, 4, 4, 4, 4, 5, 5],
    [3, 4, 4, 4, 4, 4, 5, 5],
    [4, 4, 4, 4, 4, 5, 5, 5],
  ],
  [
    [4, 4, 4, 4, 4, 5, 5, 5],
    [4, 4, 4, 4, 4, 5, 5, 5],
    [4, 4, 4, 5, 5, 5, 6, 6],
  ],
  [
    [5, 5, 5, 5, 5, 6, 6, 7],
    [5, 6, 6, 6, 6, 7, 7, 7],
    [6, 6, 6, 7, 7, 7, 7, 8],
  ],
  [
    [7, 7, 7, 7, 7, 8, 8, 9],
    [8, 8, 8, 8, 8, 9, 9, 9],
    [9, 9, 9, 9, 9, 9, 9, 9],
  ],
]
const RULA_B: number[][] = [
  [1, 3, 2, 3, 3, 4, 5, 5, 6, 6, 7, 7],
  [2, 3, 2, 3, 4, 5, 5, 5, 6, 7, 7, 7],
  [3, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 7],
  [5, 5, 5, 6, 6, 7, 7, 7, 7, 7, 8, 8],
  [7, 7, 7, 7, 7, 8, 8, 8, 8, 8, 8, 8],
  [8, 8, 8, 8, 8, 8, 8, 9, 9, 9, 9, 9],
]
const RULA_C: number[][] = [
  [1, 2, 3, 3, 4, 5, 5],
  [2, 2, 3, 4, 4, 5, 5],
  [3, 3, 3, 4, 4, 5, 6],
  [3, 3, 3, 4, 5, 6, 6],
  [4, 4, 4, 5, 6, 7, 7],
  [4, 4, 5, 6, 6, 7, 7],
  [5, 5, 6, 6, 7, 7, 7],
  [5, 5, 6, 7, 7, 7, 7],
]

export function rula(p: Posture) {
  let ua = p.upperArm < -20 ? 2 : p.upperArm <= 20 ? 1 : p.upperArm <= 45 ? 2 : p.upperArm <= 90 ? 3 : 4
  ua += (p.shoulderRaised ? 1 : 0) + (p.armAbducted ? 1 : 0) - (p.armSupported ? 1 : 0)
  ua = clampIdx(ua, 6)
  let la = p.lowerArm >= 60 && p.lowerArm <= 100 ? 1 : 2
  la = clampIdx(la + (p.acrossMidline ? 1 : 0), 3)
  let wr = Math.abs(p.wrist) < 1 ? 1 : Math.abs(p.wrist) <= 15 ? 2 : 3
  wr = clampIdx(wr + (p.wristDeviated ? 1 : 0), 4)
  const tw = p.wristTwistEnd ? 2 : 1
  const a = RULA_A[ua - 1][la - 1][(wr - 1) * 2 + (tw - 1)]
  const muscle = p.repetitive ? 1 : 0
  const force = p.shock || p.load > 10 ? 3 : p.load >= 2 ? (p.repetitive ? 2 : 1) : 0
  const C = a + muscle + force
  let nk = p.neck < 0 ? 4 : p.neck <= 10 ? 1 : p.neck <= 20 ? 2 : 3
  nk = clampIdx(nk + (p.neckTwisted ? 1 : 0), 6)
  let tr = p.trunk <= 0 ? 1 : p.trunk <= 20 ? 2 : p.trunk <= 60 ? 3 : 4
  tr = clampIdx(tr + (p.trunkTwisted ? 1 : 0), 6)
  const lg = p.legsBalanced ? 1 : 2
  const b = RULA_B[nk - 1][(tr - 1) * 2 + (lg - 1)]
  const D = b + muscle + force
  const score = RULA_C[Math.min(8, C) - 1][Math.min(7, D) - 1]
  const level = score <= 2 ? 'Aceptable' : score <= 4 ? 'Investigar; puede requerir cambios' : score <= 6 ? 'Investigar y cambiar pronto' : 'Investigar y cambiar de inmediato'
  return {
    parts: { brazo: ua, antebrazo: la, muñeca: wr, giro: tw, cuello: nk, tronco: tr, piernas: lg },
    a,
    b,
    C,
    D,
    score,
    level,
    tone: (score <= 2 ? 'good' : score <= 4 ? 'warn' : 'bad') as 'good' | 'warn' | 'bad',
  }
}

/* ---------- REBA ---------- */
const REBA_A: number[][][] = [
  // [cuello][tronco][piernas]
  [
    [1, 2, 3, 4],
    [2, 3, 4, 5],
    [2, 4, 5, 6],
    [3, 5, 6, 7],
    [4, 6, 7, 8],
  ],
  [
    [1, 2, 3, 4],
    [3, 4, 5, 6],
    [4, 5, 6, 7],
    [5, 6, 7, 8],
    [6, 7, 8, 9],
  ],
  [
    [3, 3, 5, 6],
    [4, 5, 6, 7],
    [5, 6, 7, 8],
    [6, 7, 8, 9],
    [7, 8, 9, 9],
  ],
]
const REBA_B: number[][][] = [
  // [antebrazo][brazo][muñeca]
  [
    [1, 2, 2],
    [1, 2, 3],
    [3, 4, 5],
    [4, 5, 5],
    [6, 7, 8],
    [7, 8, 8],
  ],
  [
    [1, 2, 3],
    [2, 3, 4],
    [4, 5, 5],
    [5, 6, 7],
    [7, 8, 8],
    [8, 9, 9],
  ],
]
const REBA_C: number[][] = [
  [1, 1, 1, 2, 3, 3, 4, 5, 6, 7, 7, 7],
  [1, 2, 2, 3, 4, 4, 5, 6, 6, 7, 7, 8],
  [2, 3, 3, 3, 4, 5, 6, 7, 7, 8, 8, 8],
  [3, 4, 4, 4, 5, 6, 7, 8, 8, 9, 9, 9],
  [4, 4, 4, 5, 6, 7, 8, 8, 9, 9, 9, 9],
  [6, 6, 6, 7, 8, 8, 9, 9, 10, 10, 10, 10],
  [7, 7, 7, 8, 9, 9, 9, 10, 10, 11, 11, 11],
  [8, 8, 8, 9, 10, 10, 10, 10, 10, 11, 11, 11],
  [9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12, 12],
  [10, 10, 10, 11, 11, 11, 11, 12, 12, 12, 12, 12],
  [11, 11, 11, 11, 12, 12, 12, 12, 12, 12, 12, 12],
  [12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12],
]

export function reba(p: Posture) {
  const t = p.trunk
  let tr = Math.abs(t) < 5 ? 1 : t > 60 ? 4 : t > 20 || t < -20 ? 3 : 2
  tr = clampIdx(tr + (p.trunkTwisted ? 1 : 0), 5)
  let nk = p.neck >= 0 && p.neck <= 20 ? 1 : 2
  nk = clampIdx(nk + (p.neckTwisted ? 1 : 0), 3)
  let lg = p.legsBalanced ? 1 : 2
  lg += p.knee > 60 ? 2 : p.knee >= 30 ? 1 : 0
  lg = clampIdx(lg, 4)
  const ta = REBA_A[nk - 1][tr - 1][lg - 1]
  const load = (p.load > 10 ? 2 : p.load >= 5 ? 1 : 0) + (p.shock ? 1 : 0)
  const A = ta + load
  let ua = p.upperArm < -20 ? 2 : p.upperArm <= 20 ? 1 : p.upperArm <= 45 ? 2 : p.upperArm <= 90 ? 3 : 4
  ua += (p.shoulderRaised ? 1 : 0) + (p.armAbducted ? 1 : 0) - (p.armSupported ? 1 : 0)
  ua = clampIdx(ua, 6)
  const la = p.lowerArm >= 60 && p.lowerArm <= 100 ? 1 : 2
  let wr = Math.abs(p.wrist) <= 15 ? 1 : 2
  wr = clampIdx(wr + (p.wristDeviated || p.wristTwistEnd ? 1 : 0), 3)
  const tb = REBA_B[la - 1][ua - 1][wr - 1]
  const B = tb + p.coupling
  const c = REBA_C[Math.min(12, A) - 1][Math.min(12, B) - 1]
  const score = c + (p.repetitive ? 1 : 0)
  const level =
    score === 1
      ? 'Riesgo despreciable'
      : score <= 3
        ? 'Riesgo bajo: puede ser necesario cambiar'
        : score <= 7
          ? 'Riesgo medio: investigar y cambiar pronto'
          : score <= 10
            ? 'Riesgo alto: implementar cambios'
            : 'Riesgo muy alto: cambiar de inmediato'
  return {
    parts: { tronco: tr, cuello: nk, piernas: lg, brazo: ua, antebrazo: la, muñeca: wr },
    A,
    B,
    c,
    score,
    level,
    tone: (score <= 3 ? 'good' : score <= 7 ? 'warn' : 'bad') as 'good' | 'warn' | 'bad',
  }
}

/* ---------- NIOSH ---------- */
export interface Lift {
  L: number // kg
  H: number // cm
  V: number // cm
  D: number // cm
  A: number // ° asimetría
  F: number // levantamientos/min
  dur: 1 | 2 | 8 // horas
  coupling: 'good' | 'fair' | 'poor'
}
const FM_ROWS: [number, number[]][] = [
  [0.2, [1.0, 1.0, 0.95, 0.95, 0.85, 0.85]],
  [0.5, [0.97, 0.97, 0.92, 0.92, 0.81, 0.81]],
  [1, [0.94, 0.94, 0.88, 0.88, 0.75, 0.75]],
  [2, [0.91, 0.91, 0.84, 0.84, 0.65, 0.65]],
  [3, [0.88, 0.88, 0.79, 0.79, 0.55, 0.55]],
  [4, [0.84, 0.84, 0.72, 0.72, 0.45, 0.45]],
  [5, [0.8, 0.8, 0.6, 0.6, 0.35, 0.35]],
  [6, [0.75, 0.75, 0.5, 0.5, 0.27, 0.27]],
  [7, [0.7, 0.7, 0.42, 0.42, 0.22, 0.22]],
  [8, [0.6, 0.6, 0.35, 0.35, 0.18, 0.18]],
  [9, [0.52, 0.52, 0.3, 0.3, 0.0, 0.15]],
  [10, [0.45, 0.45, 0.26, 0.26, 0.0, 0.13]],
]
export function niosh(l: Lift) {
  const LC = 23
  const HM = l.H <= 25 ? 1 : l.H > 63 ? 0 : 25 / l.H
  const VM = l.V > 175 ? 0 : Math.max(0, 1 - 0.003 * Math.abs(l.V - 75))
  const DM = l.D <= 25 ? 1 : l.D > 175 ? 0 : 0.82 + 4.5 / l.D
  const AM = l.A > 135 ? 0 : 1 - 0.0032 * l.A
  const col = (l.dur === 1 ? 0 : l.dur === 2 ? 2 : 4) + (l.V >= 75 ? 1 : 0)
  const row = FM_ROWS.find((r) => l.F <= r[0]) ?? FM_ROWS[FM_ROWS.length - 1]
  const FM = l.F > 15 ? 0 : row[1][col]
  const CM = l.coupling === 'good' ? 1 : l.coupling === 'fair' ? (l.V < 75 ? 0.95 : 1) : 0.9
  const RWL = LC * HM * VM * DM * AM * FM * CM
  const LI = RWL > 0 ? l.L / RWL : Infinity
  return { HM, VM, DM, AM, FM, CM, RWL, LI }
}
