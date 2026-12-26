import { useEffect, useMemo, useState } from 'react'
import { Flag, Pause, Play, RotateCcw } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Seg, Slider, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { XYChart, type Series } from '../../engines/charts/Charts'
import { binomial, makeRng, normal, poisson, randomSeed, type RNG } from '../../lib/random'
import { SPC, mean } from '../../lib/stats'
import { fmt, fmtFixed } from '../../lib/format'

type ChartType = 'xbar' | 'imr' | 'p' | 'c' | 'u'
type Cause = 'shift' | 'trend' | 'outlier' | 'var'
const CAUSES: { id: Cause; label: string; hint: string }[] = [
  { id: 'shift', label: 'Cambio de nivel', hint: 'p. ej., nuevo lote de resina' },
  { id: 'trend', label: 'Tendencia', hint: 'p. ej., desgaste del molde' },
  { id: 'outlier', label: 'Punto aislado', hint: 'p. ej., error de medición' },
  { id: 'var', label: 'Aumento de variación', hint: 'p. ej., operario sin entrenamiento' },
]
const PH1 = 25
const PH2 = 35
const N_SUB = 5

interface Pt {
  v: number // estadístico principal
  r?: number // rango o MR
  n?: number
}

function genPoint(type: ChartType, rng: RNG, k: number, cause: Cause | null, onset: number, prev?: number): Pt {
  const active = cause !== null && k >= onset
  const steps = active ? k - onset + 1 : 0
  if (type === 'xbar' || type === 'imr') {
    const sigma = 0.03 * (active && cause === 'var' ? 2.6 : 1)
    let mu = 2.5
    if (active && cause === 'shift') mu += type === 'xbar' ? 0.03 : 0.045
    if (active && cause === 'trend') mu += 0.006 * steps
    if (type === 'xbar') {
      const xs = Array.from({ length: N_SUB }, () => normal(rng, mu, sigma))
      let m = mean(xs)
      if (active && cause === 'outlier' && k === onset) m += 0.055
      return { v: m, r: Math.max(...xs) - Math.min(...xs) }
    }
    let x = normal(rng, mu, sigma)
    if (active && cause === 'outlier' && k === onset) x += 0.14
    return { v: x, r: prev === undefined ? undefined : Math.abs(x - prev) }
  }
  if (type === 'p') {
    let p = 0.04
    if (active && cause === 'shift') p = 0.07
    if (active && cause === 'trend') p = 0.04 + 0.004 * steps
    if (active && cause === 'var') p = Math.max(0.005, 0.04 + (rng() - 0.5) * 0.08)
    let d = binomial(rng, 200, p)
    if (active && cause === 'outlier' && k === onset) d += 14
    return { v: d / 200, n: 200 }
  }
  if (type === 'c') {
    let l = 6
    if (active && cause === 'shift') l = 11
    if (active && cause === 'trend') l = 6 + 0.6 * steps
    if (active && cause === 'var') l = Math.max(0.5, 6 + (rng() - 0.5) * 12)
    let c = poisson(rng, l)
    if (active && cause === 'outlier' && k === onset) c += 10
    return { v: c }
  }
  const n = 8 + Math.floor(rng() * 8)
  let l = 1.2
  if (active && cause === 'shift') l = 2.1
  if (active && cause === 'trend') l = 1.2 + 0.12 * steps
  if (active && cause === 'var') l = Math.max(0.2, 1.2 + (rng() - 0.5) * 2.4)
  let d = poisson(rng, l * n)
  if (active && cause === 'outlier' && k === onset) d += Math.round(2.2 * n)
  return { v: d / n, n }
}

interface Limits {
  cl: number
  sigma: (i: number) => number
  ucl: (i: number) => number
  lcl: (i: number) => number
  rcl?: number
  rucl?: number
  rlcl?: number
}

function computeLimits(type: ChartType, ph1: Pt[], all: Pt[]): Limits {
  if (type === 'xbar') {
    const xbb = mean(ph1.map((p) => p.v))
    const rbar = mean(ph1.map((p) => p.r!))
    const c = SPC[N_SUB]
    const s = (c.A2 * rbar) / 3
    return { cl: xbb, sigma: () => s, ucl: () => xbb + c.A2 * rbar, lcl: () => xbb - c.A2 * rbar, rcl: rbar, rucl: c.D4 * rbar, rlcl: c.D3 * rbar }
  }
  if (type === 'imr') {
    const xb = mean(ph1.map((p) => p.v))
    const mr = mean(ph1.filter((p) => p.r !== undefined).map((p) => p.r!))
    const s = mr / 1.128
    return { cl: xb, sigma: () => s, ucl: () => xb + 3 * s, lcl: () => xb - 3 * s, rcl: mr, rucl: 3.267 * mr, rlcl: 0 }
  }
  if (type === 'p') {
    const pb = mean(ph1.map((p) => p.v))
    const s = Math.sqrt((pb * (1 - pb)) / 200)
    return { cl: pb, sigma: () => s, ucl: () => pb + 3 * s, lcl: () => Math.max(0, pb - 3 * s) }
  }
  if (type === 'c') {
    const cb = mean(ph1.map((p) => p.v))
    const s = Math.sqrt(cb)
    return { cl: cb, sigma: () => s, ucl: () => cb + 3 * s, lcl: () => Math.max(0, cb - 3 * s) }
  }
  const tot = ph1.reduce((a, p) => a + p.v * p.n!, 0)
  const ub = tot / ph1.reduce((a, p) => a + p.n!, 0)
  const s = (i: number) => Math.sqrt(ub / all[i].n!)
  return { cl: ub, sigma: s, ucl: (i) => ub + 3 * s(i), lcl: (i) => Math.max(0, ub - 3 * s(i)) }
}

/** Reglas de Western Electric / Nelson sobre valores estandarizados */
function rules(z: number[]): number[][] {
  const out = z.map(() => [] as number[])
  z.forEach((v, i) => {
    if (Math.abs(v) > 3) out[i].push(1)
    if (i >= 2) {
      const w = z.slice(i - 2, i + 1)
      if (w.filter((x) => x > 2).length >= 2 || w.filter((x) => x < -2).length >= 2) out[i].push(2)
    }
    if (i >= 4) {
      const w = z.slice(i - 4, i + 1)
      if (w.filter((x) => x > 1).length >= 4 || w.filter((x) => x < -1).length >= 4) out[i].push(3)
    }
    if (i >= 7) {
      const w = z.slice(i - 7, i + 1)
      if (w.every((x) => x > 0) || w.every((x) => x < 0)) out[i].push(4)
    }
    if (i >= 5) {
      const w = z.slice(i - 5, i + 1)
      let inc = true
      let dec = true
      for (let k = 1; k < w.length; k++) {
        if (w[k] <= w[k - 1]) inc = false
        if (w[k] >= w[k - 1]) dec = false
      }
      if (inc || dec) out[i].push(5)
    }
  })
  return out
}
const RULE_TEXT: Record<number, string> = {
  1: 'Regla 1: un punto fuera de ±3σ',
  2: 'Regla 2: 2 de 3 puntos más allá de 2σ del mismo lado',
  3: 'Regla 3: 4 de 5 puntos más allá de 1σ del mismo lado',
  4: 'Regla 4: 8 puntos seguidos del mismo lado',
  5: 'Regla 5: 6 puntos seguidos en tendencia',
}

const TYPE_INFO: Record<ChartType, { label: string; y: string; digits: number }> = {
  xbar: { label: 'X̄-R (espesor, n = 5)', y: 'Media del subgrupo (mm)', digits: 3 },
  imr: { label: 'I-MR (espesor individual)', y: 'Espesor (mm)', digits: 3 },
  p: { label: 'p (proporción defectuosa, n = 200)', y: 'Proporción defectuosa', digits: 3 },
  c: { label: 'c (defectos por panel)', y: 'Defectos', digits: 1 },
  u: { label: 'u (defectos por unidad, n variable)', y: 'Defectos por unidad', digits: 2 },
}

export default function Spc() {
  const [type, setType] = useState<ChartType>('xbar')
  const [seed, setSeed] = useState(randomSeed)
  const [speed, setSpeed] = useState(1.2)
  const [help, setHelp] = useState(false)
  const scenario = useMemo(() => {
    const rng = makeRng(seed)
    const cause = CAUSES[Math.floor(rng() * CAUSES.length)].id
    const onset = PH1 + 6 + Math.floor(rng() * 16)
    const pts: Pt[] = []
    for (let k = 0; k < PH1 + PH2; k++) pts.push(genPoint(type, rng, k, cause, onset, pts[k - 1]?.v))
    return { cause, onset, pts }
  }, [seed, type])
  const [shown, setShown] = useState(PH1)
  const [playing, setRunning] = useState(false)
  const running = playing && shown < PH1 + PH2
  const [flagAt, setFlagAt] = useState<number | null>(null)
  const [falseAlarms, setFalseAlarms] = useState(0)
  const [guess, setGuess] = useState<Cause | null>(null)
  const [done, setDone] = useState(false)
  const { submit } = useScore()

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setShown((s) => Math.min(PH1 + PH2, s + 1)), 1000 / speed)
    return () => clearInterval(id)
  }, [running, speed])

  const pts = scenario.pts
  const lim = computeLimits(type, pts.slice(0, PH1), pts)
  const z = pts.map((p, i) => (p.v - lim.cl) / lim.sigma(i))
  const viol = rules(z)
  const firstSignal = viol.findIndex((v, i) => i >= scenario.onset && v.length > 0)
  const visible = pts.slice(0, shown)
  const latency = flagAt !== null ? flagAt - scenario.onset : null
  const expected = firstSignal >= 0 ? firstSignal - scenario.onset : 6
  const detectScore = flagAt === null ? 0 : latency! < 0 ? 0 : Math.max(0, 70 - Math.max(0, latency! - expected - 1) * 8)
  const score = Math.max(0, Math.min(100, detectScore + (guess === scenario.cause ? 30 : 0) - falseAlarms * 20)) * (help ? 0.5 : 1)

  const reset = (newSeed = true) => {
    if (newSeed) setSeed(randomSeed())
    setShown(PH1)
    setRunning(false)
    setFlagAt(null)
    setFalseAlarms(0)
    setGuess(null)
    setDone(false)
  }

  const flag = () => {
    const i = shown - 1
    if (i < scenario.onset) {
      setFalseAlarms((f) => f + 1)
      return
    }
    setFlagAt(i)
    setRunning(false)
  }

  const main: Series[] = [
    {
      name: TYPE_INFO[type].label.split(' (')[0],
      color: 'var(--s1)',
      showPoints: true,
      points: visible.map((p, i) => ({ x: i + 1, y: p.v })),
      pointColor: (_, i) => (help && viol[i].length && i >= PH1 ? 'var(--bad)' : i < PH1 ? 'var(--ink-3)' : undefined),
    },
  ]
  const varLimits = type === 'u'
  if (varLimits) {
    main.push({ name: 'LSC', color: 'var(--bad)', type: 'step', dashed: true, width: 1.5, points: pts.map((_, i) => ({ x: i + 0.5, y: lim.ucl(i) })), hideInLegend: true })
    main.push({ name: 'LIC', color: 'var(--bad)', type: 'step', dashed: true, width: 1.5, points: pts.map((_, i) => ({ x: i + 0.5, y: lim.lcl(i) })), hideInLegend: true })
  }
  const s0 = lim.sigma(0)
  const refs = [
    { axis: 'y' as const, value: lim.cl, label: `LC ${fmt(lim.cl, TYPE_INFO[type].digits)}`, color: 'var(--ink)', dashed: false },
    ...(varLimits
      ? []
      : [
          { axis: 'y' as const, value: lim.ucl(0), label: `LSC ${fmt(lim.ucl(0), TYPE_INFO[type].digits)}`, color: 'var(--bad)' },
          { axis: 'y' as const, value: lim.lcl(0), label: `LIC ${fmt(lim.lcl(0), TYPE_INFO[type].digits)}`, color: 'var(--bad)' },
        ]),
    { axis: 'x' as const, value: PH1 + 0.5, label: 'Fase II', color: 'var(--ink-3)' },
  ]
  const bands = varLimits
    ? []
    : [
        { axis: 'y' as const, from: lim.cl - 2 * s0, to: lim.cl + 2 * s0, color: 'rgba(37,125,224,0.05)' },
        { axis: 'y' as const, from: lim.cl - s0, to: lim.cl + s0, color: 'rgba(37,125,224,0.07)' },
      ]
  const yMin = Math.min(...pts.map((p, i) => Math.min(p.v, lim.lcl(i))))
  const yMax = Math.max(...pts.map((p, i) => Math.max(p.v, lim.ucl(i))))
  const pad = (yMax - yMin) * 0.08

  return (
    <>
      <Theory>
        <h4>Control estadístico de procesos</h4>
        <p>
          Un gráfico de control separa la variación por causas comunes (propia del sistema) de la variación por causas especiales (algo cambió). Los límites se calculan con datos del proceso estable
          (fase I) y se usan para vigilar (fase II).
        </p>
        <Formula>X̄-R: X̿ ± A₂R̄ ; R: D₃R̄ a D₄R̄</Formula>
        <Formula>I-MR: x̄ ± 2,66·MR̄ ; p: p̄ ± 3√(p̄(1−p̄)/n) ; c: c̄ ± 3√c̄ ; u: ū ± 3√(ū/nᵢ)</Formula>
        <h4>Reglas para detectar causas especiales</h4>
        <ul>
          {Object.values(RULE_TEXT).map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <h4>Cómo usar el simulador</h4>
        <p>
          Los primeros {PH1} puntos (gris) fijan los límites. Inicia la vigilancia: los puntos llegan uno a uno. En algún momento aparece una causa especial. Pulsa “Señalar causa especial” en cuanto
          la detectes y luego identifica el patrón. Una falsa alarma resta puntos; activar la ayuda divide el puntaje a la mitad.
        </p>
      </Theory>
      <div className="row mb">
        <Seg
          value={type}
          onChange={(v) => {
            setType(v)
            reset()
          }}
          options={(Object.keys(TYPE_INFO) as ChartType[]).map((k) => ({ value: k, label: TYPE_INFO[k].label.split(' (')[0] }))}
        />
        <span className="small muted">{TYPE_INFO[type].label}</span>
      </div>
      <div className="side-layout" style={{ gridTemplateColumns: 'minmax(0,1fr) 300px' }}>
        <div className="stack">
          <Panel>
            <XYChart
              title={`Gráfico ${TYPE_INFO[type].label}`}
              series={main}
              refs={refs}
              bands={bands}
              xDomain={[0.5, PH1 + PH2 + 0.5]}
              yDomain={[yMin - pad, yMax + pad]}
              xLabel="Subgrupo / muestra"
              yLabel={TYPE_INFO[type].y}
              yFormat={(v) => fmt(v, TYPE_INFO[type].digits)}
              xFormat={(v) => fmt(v, 0)}
              height={320}
              legend={false}
            />
          </Panel>
          {lim.rcl !== undefined && (
            <Panel>
              <XYChart
                title={type === 'xbar' ? 'Gráfico R' : 'Gráfico MR'}
                series={[
                  {
                    name: type === 'xbar' ? 'Rango' : 'Rango móvil',
                    color: 'var(--s7)',
                    showPoints: true,
                    points: visible.map((p, i) => ({ x: i + 1, y: p.r ?? NaN })),
                    pointColor: (p) => (p.y > lim.rucl! && help ? 'var(--bad)' : undefined),
                  },
                ]}
                refs={[
                  { axis: 'y', value: lim.rcl, label: 'LC', color: 'var(--ink)', dashed: false },
                  { axis: 'y', value: lim.rucl!, label: 'LSC', color: 'var(--bad)' },
                ]}
                xDomain={[0.5, PH1 + PH2 + 0.5]}
                yLabel="Rango (mm)"
                yFormat={(v) => fmt(v, 3)}
                xFormat={(v) => fmt(v, 0)}
                height={200}
                legend={false}
                zeroY
              />
            </Panel>
          )}
        </div>
        <div className="stack">
          <div className="row">
            <button className="btn" onClick={() => setRunning(!running)} disabled={flagAt !== null || shown >= PH1 + PH2}>
              {running ? <Pause size={16} /> : <Play size={16} />} {running ? 'Pausar' : shown === PH1 ? 'Iniciar vigilancia' : 'Continuar'}
            </button>
            <button className="btn ghost" onClick={() => reset()}>
              <RotateCcw size={16} /> Nueva ronda
            </button>
          </div>
          <button className="btn signal" onClick={flag} disabled={flagAt !== null || shown <= PH1}>
            <Flag size={16} /> Señalar causa especial
          </button>
          <Slider label="Puntos por segundo" value={speed} min={0.5} max={3} step={0.1} onChange={setSpeed} digits={1} />
          <label className="row small" style={{ gap: 8 }}>
            <input type="checkbox" checked={help} onChange={(e) => setHelp(e.target.checked)} /> Ayuda: resaltar violaciones (puntaje × 0,5)
          </label>
          <div className="kpis" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <Kpi label="Puntos vigilados" value={Math.max(0, shown - PH1)} sub={`de ${PH2}`} />
            <Kpi label="Falsas alarmas" value={falseAlarms} tone={falseAlarms ? 'bad' : undefined} />
          </div>
          {falseAlarms > 0 && flagAt === null && <Feedback tone="warn">Ese punto todavía era variación común. Sigue vigilando.</Feedback>}
          {flagAt !== null && !done && (
            <Panel title="¿Qué patrón viste?">
              <div className="option-list">
                {CAUSES.map((c) => (
                  <button
                    key={c.id}
                    className="option"
                    onClick={() => {
                      setGuess(c.id)
                      setDone(true)
                      const sc = Math.max(0, Math.min(100, detectScore + (c.id === scenario.cause ? 30 : 0) - falseAlarms * 20)) * (help ? 0.5 : 1)
                      submit(sc)
                    }}
                  >
                    {c.label} <span className="muted small">— {c.hint}</span>
                  </button>
                ))}
              </div>
            </Panel>
          )}
          {shown >= PH1 + PH2 && flagAt === null && <Feedback tone="bad">Terminó la vigilancia sin señalar la causa especial (comenzó en el punto {scenario.onset + 1}).</Feedback>}
          {done && (
            <>
              <ScoreCard
                score={score}
                detail={`Inicio real: punto ${scenario.onset + 1} · señalaste en el ${flagAt! + 1} · patrón: ${CAUSES.find((c) => c.id === scenario.cause)!.label.toLowerCase()}`}
                onRetry={() => reset()}
              />
              <Feedback tone="info">
                {firstSignal >= 0
                  ? `La primera regla se violó en el punto ${firstSignal + 1}: ${viol[firstSignal].map((r) => RULE_TEXT[r]).join('; ')}.`
                  : 'Las reglas no se dispararon de forma clara en esta ronda.'}{' '}
                σ estimada = {fmtFixed(lim.sigma(0), 4)}.
              </Feedback>
            </>
          )}
        </div>
      </div>
    </>
  )
}
