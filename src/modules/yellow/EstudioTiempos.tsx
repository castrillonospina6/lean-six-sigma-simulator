import { useEffect, useMemo, useState } from 'react'
import { Flag, Pause, Play, RotateCcw } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Seg, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { useSimLoop } from '../../engines/line/useSimLoop'
import { makeRng, normal, randomSeed } from '../../lib/random'
import { mean, sd, sum } from '../../lib/stats'
import { fmtFixed } from '../../lib/format'

const ELEMENTS = [
  { name: 'Alcanzar y tomar carcasa', mean: 2.6, cue: 'la mano toma la carcasa del contenedor' },
  { name: 'Llevar y posicionar en plantilla', mean: 3.4, cue: 'la carcasa queda asentada en la plantilla' },
  { name: 'Atornillar 4 tornillos', mean: 8.0, cue: 'termina el cuarto tornillo' },
  { name: 'Retirar y dejar en bandeja', mean: 2.2, cue: 'la carcasa cae en la bandeja' },
]
const CYCLES = 30

const W_SKILL = [
  ['A1 Superior', 0.15],
  ['A2 Superior', 0.13],
  ['B1 Excelente', 0.11],
  ['B2 Excelente', 0.08],
  ['C1 Buena', 0.06],
  ['C2 Buena', 0.03],
  ['D Promedio', 0],
  ['E1 Regular', -0.05],
  ['E2 Regular', -0.1],
  ['F1 Deficiente', -0.16],
] as const
const W_EFFORT = [
  ['A1 Excesivo', 0.13],
  ['A2 Excesivo', 0.12],
  ['B1 Excelente', 0.1],
  ['B2 Excelente', 0.08],
  ['C1 Bueno', 0.05],
  ['C2 Bueno', 0.02],
  ['D Promedio', 0],
  ['E1 Regular', -0.04],
  ['E2 Regular', -0.08],
  ['F1 Deficiente', -0.12],
] as const
const W_COND = [
  ['A Ideales', 0.06],
  ['B Excelentes', 0.04],
  ['C Buenas', 0.02],
  ['D Promedio', 0],
  ['E Regulares', -0.03],
  ['F Deficientes', -0.07],
] as const
const W_CONS = [
  ['A Perfecta', 0.04],
  ['B Excelente', 0.03],
  ['C Buena', 0.01],
  ['D Promedio', 0],
  ['E Regular', -0.02],
  ['F Deficiente', -0.04],
] as const
const ANSWER = { skill: 'C1 Buena', effort: 'C1 Bueno', cond: 'D Promedio', cons: 'C Buena' }

const ALLOW = [
  { id: 'per', label: 'Necesidades personales', pct: 5, correct: true },
  { id: 'fat', label: 'Fatiga básica', pct: 4, correct: true },
  { id: 'pie', label: 'Trabajo de pie', pct: 2, correct: true },
  { id: 'fino', label: 'Trabajo bastante fino (atención)', pct: 2, correct: true },
  { id: 'inc', label: 'Postura incómoda (inclinado)', pct: 2, correct: false },
  { id: 'peso', label: 'Levantar 10 kg', pct: 3, correct: false },
  { id: 'luz', label: 'Iluminación deficiente', pct: 2, correct: false },
  { id: 'ruido', label: 'Ruido intermitente fuerte', pct: 2, correct: false },
  { id: 'mono', label: 'Monotonía alta', pct: 1, correct: false },
]

const lerp = (a: number, b: number, f: number) => a + (b - a) * Math.max(0, Math.min(1, f))

export default function EstudioTiempos() {
  const [seed, setSeed] = useState(randomSeed)
  const times = useMemo(() => {
    const rng = makeRng(seed)
    return Array.from({ length: CYCLES }, () => ELEMENTS.map((e) => Math.max(0.6, normal(rng, e.mean, e.mean * 0.07))))
  }, [seed])
  const bounds = useMemo(() => {
    const b: number[] = []
    let acc = 0
    times.forEach((c) => c.forEach((x) => b.push((acc += x))))
    return b
  }, [times])
  const [t, setT] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [marks, setMarks] = useState<number[]>([])
  const [rating, setRating] = useState({ skill: 'D Promedio', effort: 'D Promedio', cond: 'D Promedio', cons: 'D Promedio' })
  const [allow, setAllow] = useState<Record<string, boolean>>({ per: true })
  const [evaluated, setEvaluated] = useState(false)
  const { submit } = useScore()
  const end = bounds[bounds.length - 1]
  const loop = useSimLoop((steps) => {
    setT((x) => Math.min(end, x + steps * 0.05))
  }, 20 * speed)

  const mark = () => {
    if (!loop.running) return
    setMarks((m) => [...m, t])
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code === 'Space' && loop.running) {
        e.preventDefault()
        mark()
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  // estado de animación
  let idx = bounds.findIndex((b) => b > t)
  if (idx < 0) idx = bounds.length - 1
  const cycle = Math.floor(idx / 4)
  const el = idx % 4
  const start = idx === 0 ? 0 : bounds[idx - 1]
  const f = (t - start) / (bounds[idx] - start)
  const BIN = 130
  const FIX = 470
  const TRAY = 800
  let hx = BIN
  let hy = 120
  let carry = false
  let inFixture = false
  let screws = 0
  if (el === 0) {
    hx = f < 0.8 ? lerp(TRAY, BIN, f / 0.8) : BIN
    hy = f < 0.8 ? 120 - Math.sin((f / 0.8) * Math.PI) * 40 : 128
    carry = f > 0.95
  } else if (el === 1) {
    hx = lerp(BIN, FIX, f / 0.85)
    hy = 120 - Math.sin(Math.min(1, f / 0.85) * Math.PI) * 40
    carry = true
    if (f > 0.85) hx = FIX + Math.sin(f * 60) * 3
  } else if (el === 2) {
    inFixture = true
    screws = Math.min(4, Math.floor(f * 4))
    hx = FIX - 18 + (Math.floor(f * 4) % 2) * 36
    hy = 104 + Math.abs(Math.sin(f * 4 * Math.PI)) * 10
  } else {
    hx = lerp(FIX, TRAY, f)
    hy = 120 - Math.sin(f * Math.PI) * 40
    carry = f < 0.97
  }
  const completed = cycle + (el === 3 && f >= 0.97 ? 1 : 0)

  // tabla de observaciones a partir de las marcas
  const obs: number[][] = []
  marks.forEach((m, j) => {
    const c = Math.floor(j / 4)
    if (!obs[c]) obs[c] = []
    obs[c][j % 4] = m - (j === 0 ? 0 : marks[j - 1])
  })
  const full = obs.filter((r) => r && r.length === 4 && r.every((x) => x !== undefined))
  const cycTimes = full.map((r) => sum(r))
  const elMeans = ELEMENTS.map((_, e) => mean(full.map((r) => r[e])))
  const TO = sum(elMeans)
  const n = cycTimes.length
  const nReq = n >= 2 ? Math.ceil(((40 * Math.sqrt(n * sum(cycTimes.map((x) => x * x)) - sum(cycTimes) ** 2)) / sum(cycTimes)) ** 2) : NaN
  const factor =
    1 +
    (W_SKILL.find((x) => x[0] === rating.skill)![1] + W_EFFORT.find((x) => x[0] === rating.effort)![1] + W_COND.find((x) => x[0] === rating.cond)![1] + W_CONS.find((x) => x[0] === rating.cons)![1])
  const TN = TO * factor
  const tol = ALLOW.filter((a) => allow[a.id]).reduce((s, a) => s + a.pct, 0) / 100
  const TE = TN * (1 + tol)
  const errs = marks.map((m, j) => Math.abs(m - (bounds[j] ?? m)))
  const avgErr = errs.length ? mean(errs) : NaN

  const sTiming = Number.isFinite(avgErr) ? Math.max(0, Math.min(1, (1 - avgErr) / 0.85)) * 40 : 0
  const sCycles = Math.min(1, n / Math.max(10, Number.isFinite(nReq) ? nReq : 10)) * 20
  const sRating = (Object.keys(ANSWER) as (keyof typeof ANSWER)[]).filter((k) => rating[k] === ANSWER[k]).length * 5
  const sAllow = Math.max(0, 20 - ALLOW.filter((a) => !!allow[a.id] !== a.correct).length * 5)
  const score = sTiming + sCycles + sRating + sAllow

  const reset = () => {
    loop.setRunning(false)
    setT(0)
    setMarks([])
    setSeed(randomSeed())
    setEvaluated(false)
  }

  return (
    <>
      <Theory>
        <h4>Cronometraje con vueltas</h4>
        <p>Se divide la operación en elementos con puntos de quiebre claros y se registra el instante en que termina cada elemento (método continuo). Se cronometran varios ciclos.</p>
        <Formula>Tamaño de muestra (±5 %, 95 %): n = (40 √(n′Σx² − (Σx)²) / Σx)²</Formula>
        <Formula>TN = TO × factor de calificación (Westinghouse)</Formula>
        <Formula>TE = TN × (1 + tolerancias)</Formula>
        <h4>El caso</h4>
        <p>
          Ensamble de carcasa CX-200. La operaria lleva 4 años en el puesto: habilidad buena y esfuerzo bueno, constante a lo largo del turno, en condiciones normales de planta. Trabaja de pie, maneja
          piezas de 300 g, el atornillado exige atención fina y el ruido es bajo y continuo.
        </p>
        <h4>Cómo usar el simulador</h4>
        <p>
          Pulsa “Iniciar” y marca el fin de cada elemento con el botón o la barra <span className="kbd">Espacio</span>. Luego califica el desempeño y elige las tolerancias.
        </p>
      </Theory>

      <div className="side-layout wide" style={{ gridTemplateColumns: 'minmax(0,1fr) 360px' }}>
        <div className="stack">
          <div className="row">
            <button className="btn" onClick={() => loop.setRunning(!loop.running)} disabled={t >= end}>
              {loop.running ? <Pause size={16} /> : <Play size={16} />} {loop.running ? 'Pausar' : t === 0 ? 'Iniciar' : 'Continuar'}
            </button>
            <button className="btn signal" onClick={mark} disabled={!loop.running}>
              <Flag size={16} /> Marcar fin de elemento
            </button>
            <button className="btn ghost" onClick={reset}>
              <RotateCcw size={16} /> Reiniciar
            </button>
            <Seg
              value={speed}
              onChange={setSpeed}
              label="Velocidad"
              options={[
                { value: 0.5, label: '0,5×' },
                { value: 1, label: '1×' },
              ]}
            />
          </div>
          <div className="canvas">
            <svg viewBox="0 0 940 240" width="100%" role="img" aria-label="Operaria ensamblando carcasas">
              <rect x={60} y={150} width={820} height={18} fill="#e8d9b5" stroke="#b49b62" />
              <rect x={BIN - 50} y={140} width={100} height={60} fill="var(--paper-2)" stroke="var(--ink)" />
              <text x={BIN} y={220} textAnchor="middle" fontSize={12}>
                Contenedor
              </text>
              <rect x={FIX - 55} y={128} width={110} height={24} fill="#cfd6e4" stroke="var(--ink)" />
              <text x={FIX} y={220} textAnchor="middle" fontSize={12}>
                Plantilla
              </text>
              <rect x={TRAY - 55} y={140} width={110} height={60} fill="var(--paper-2)" stroke="var(--ink)" />
              <text x={TRAY} y={220} textAnchor="middle" fontSize={12}>
                Bandeja ({completed})
              </text>
              {inFixture && (
                <g>
                  <rect x={FIX - 30} y={108} width={60} height={22} rx={4} fill="#c9ced8" stroke="var(--ink)" />
                  {Array.from({ length: screws }).map((_, i) => (
                    <circle key={i} cx={FIX - 20 + i * 13} cy={119} r={3} fill="var(--ink)" />
                  ))}
                </g>
              )}
              {el === 1 && f > 0.85 && <rect x={FIX - 30} y={108} width={60} height={22} rx={4} fill="#c9ced8" stroke="var(--ink)" />}
              {carry && <rect x={hx - 30} y={hy - 4} width={60} height={22} rx={4} fill="#c9ced8" stroke="var(--ink)" />}
              <circle cx={hx} cy={hy} r={13} fill="#f0c9a8" stroke="var(--ink)" strokeWidth={1.5} />
              {el === 2 && <rect x={hx - 3} y={hy - 40} width={6} height={30} fill="var(--ink-2)" />}
              <text x={20} y={26} fontSize={12} fill="var(--ink-2)" className="num">
                Tiempo de simulación {fmtFixed(t, 1)} s · ciclo {Math.min(CYCLES, cycle + 1)}
              </text>
            </svg>
          </div>
          <Panel title={`Observaciones (${n} ciclos completos)`}>
            <div className="scroll-x" style={{ maxHeight: 280, overflowY: 'auto' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Ciclo</th>
                    {ELEMENTS.map((e) => (
                      <th key={e.name} className="num">
                        {e.name}
                      </th>
                    ))}
                    <th className="num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {obs.map((r, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      {ELEMENTS.map((_, e) => (
                        <td key={e} className="num">
                          {r?.[e] !== undefined ? fmtFixed(r[e], 2) : ''}
                        </td>
                      ))}
                      <td className="num">{r && r.length === 4 ? fmtFixed(sum(r), 2) : ''}</td>
                    </tr>
                  ))}
                </tbody>
                {n > 0 && (
                  <tfoot>
                    <tr>
                      <th>Promedio</th>
                      {elMeans.map((m, i) => (
                        <th key={i} className="num">
                          {fmtFixed(m, 2)}
                        </th>
                      ))}
                      <th className="num">{fmtFixed(TO, 2)}</th>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            <p className="small muted mt">Puntos de quiebre: {ELEMENTS.map((e, i) => `${i + 1}) ${e.cue}`).join('; ')}.</p>
          </Panel>
        </div>

        <div className="stack">
          <div className="kpis" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <Kpi label="Tiempo observado (TO)" value={n ? `${fmtFixed(TO, 2)} s` : '—'} />
            <Kpi label="Ciclos requeridos" value={Number.isFinite(nReq) ? nReq : '—'} sub={`registrados ${n}`} tone={Number.isFinite(nReq) ? (n >= Math.max(10, nReq) ? 'good' : 'warn') : undefined} />
            <Kpi label="Desv. estándar ciclo" value={n > 1 ? `${fmtFixed(sd(cycTimes), 2)} s` : '—'} />
            <Kpi label="Error de marcación" value={Number.isFinite(avgErr) ? `${fmtFixed(avgErr, 2)} s` : '—'} tone={avgErr < 0.3 ? 'good' : avgErr < 0.6 ? 'warn' : 'bad'} />
          </div>
          <Panel title="Calificación Westinghouse">
            <div className="grid g2" style={{ gap: 8 }}>
              {(
                [
                  ['skill', 'Habilidad', W_SKILL],
                  ['effort', 'Esfuerzo', W_EFFORT],
                  ['cond', 'Condiciones', W_COND],
                  ['cons', 'Consistencia', W_CONS],
                ] as const
              ).map(([k, label, table]) => (
                <label key={k} className="field">
                  <span>{label}</span>
                  <select value={rating[k]} onChange={(e) => setRating({ ...rating, [k]: e.target.value })}>
                    {table.map(([name, v]) => (
                      <option key={name} value={name}>
                        {name} ({v >= 0 ? '+' : ''}
                        {v})
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p className="small mt num">Factor de calificación: {fmtFixed(factor, 2)}</p>
          </Panel>
          <Panel title="Tolerancias (OIT)">
            <div className="stack" style={{ gap: 4 }}>
              {ALLOW.map((a) => (
                <label key={a.id} className="row small" style={{ gap: 8 }}>
                  <input type="checkbox" checked={!!allow[a.id]} onChange={(e) => setAllow({ ...allow, [a.id]: e.target.checked })} />
                  {a.label} ({a.pct} %)
                </label>
              ))}
            </div>
            <p className="small mt num">Total: {fmtFixed(tol * 100, 0)} %</p>
          </Panel>
          <div className="kpis" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <Kpi label="Tiempo normal" value={n ? `${fmtFixed(TN, 2)} s` : '—'} />
            <Kpi label="Tiempo estándar" value={n ? `${fmtFixed(TE, 2)} s` : '—'} sub={n ? `${fmtFixed(3600 / TE, 0)} piezas/hora` : undefined} />
          </div>
          <button
            className="btn"
            disabled={n < 3}
            onClick={() => {
              setEvaluated(true)
              submit(score)
            }}
          >
            Evaluar estudio de tiempos
          </button>
          {evaluated && (
            <>
              <ScoreCard score={score} detail={`Marcación ${Math.round(sTiming)}/40 · tamaño de muestra ${Math.round(sCycles)}/20 · calificación ${sRating}/20 · tolerancias ${sAllow}/20`} />
              <Feedback tone="info">
                Calificación esperada: habilidad C1, esfuerzo C1, condiciones D y consistencia C (factor 1,12). Tolerancias: personales 5 %, fatiga básica 4 %, de pie 2 % y trabajo fino 2 % = 13 %.
                Tiempo de ciclo real promedio: {fmtFixed(sum(ELEMENTS.map((e) => e.mean)), 1)} s.
              </Feedback>
            </>
          )}
        </div>
      </div>
    </>
  )
}
