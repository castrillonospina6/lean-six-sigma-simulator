import { useMemo, useState } from 'react'
import { Play } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { SortingBoard } from '../../components/SortingBoard'
import { XYChart } from '../../engines/charts/Charts'
import { binomial, exponential, makeRng, poisson, randomSeed } from '../../lib/random'
import { fmt, pct } from '../../lib/format'

const PLANNED = 450 // min por turno
const IDEAL_CT = 30 // s por pieza
const DAYS = 20
const BUDGET = 12

interface Params {
  mtbf: number
  mttr: number
  setup: number
  minorPerH: number
  minorDur: number
  ct: number
  startupSetup: number
  startupBd: number
  defect: number
}
const BASE: Params = { mtbf: 300, mttr: 25, setup: 45, minorPerH: 4, minorDur: 2, ct: 33, startupSetup: 20, startupBd: 6, defect: 0.025 }

interface Action {
  id: string
  name: string
  pillar: string
  cost: number
  apply: (p: Params) => Params
}
const ACTIONS: Action[] = [
  {
    id: 'am',
    name: 'Mantenimiento autónomo: limpieza, inspección y lubricación por los operarios',
    pillar: 'Pilar 1',
    cost: 2,
    apply: (p) => ({ ...p, minorPerH: p.minorPerH * 0.5, mtbf: p.mtbf * 1.3 }),
  },
  { id: 'pm', name: 'Mantenimiento planificado según condición del equipo', pillar: 'Pilar 2', cost: 3, apply: (p) => ({ ...p, mtbf: p.mtbf * 2.5 }) },
  { id: 'smed', name: 'SMED en el cambio de molde', pillar: 'Mejora enfocada', cost: 4, apply: (p) => ({ ...p, setup: 15, startupSetup: Math.round(p.startupSetup * 0.4) }) },
  { id: 'speed', name: 'Mejora enfocada en el ciclo: optimizar enfriamiento y expulsión', pillar: 'Mejora enfocada', cost: 3, apply: (p) => ({ ...p, ct: 30.5 }) },
  {
    id: 'qm',
    name: 'Mantenimiento de calidad: ventana de parámetros y poka-yoke',
    pillar: 'Pilar de calidad',
    cost: 3,
    apply: (p) => ({ ...p, defect: 0.006, startupSetup: Math.round(p.startupSetup * 0.5), startupBd: Math.round(p.startupBd * 0.5) }),
  },
  { id: 'spares', name: 'Repuestos críticos en almacén y kit de reparación', pillar: 'Pilar 2', cost: 2, apply: (p) => ({ ...p, mttr: 12 }) },
  { id: 'course', name: 'Curso general de OEE para supervisores', pillar: 'Educación', cost: 1, apply: (p) => p },
]
const paramsFor = (sel: string[]) => ACTIONS.filter((a) => sel.includes(a.id)).reduce((p, a) => a.apply(p), BASE)

interface Day {
  bd: number
  setup: number
  minor: number
  speed: number
  startup: number
  defects: number
  total: number
  good: number
  A: number
  P: number
  Q: number
  oee: number
}
function simDay(p: Params, rng: () => number): Day {
  let bd = 0
  let nBd = 0
  const runAvail = PLANNED - p.setup
  let t = 0
  while (true) {
    const ttf = exponential(rng, p.mtbf)
    if (t + ttf >= runAvail - bd) break
    t += ttf
    const r = Math.min(exponential(rng, p.mttr), runAvail - bd - t)
    bd += r
    nBd++
  }
  const operating = PLANNED - p.setup - bd
  const nMinor = poisson(rng, (p.minorPerH * operating) / 60)
  let minor = 0
  for (let i = 0; i < nMinor; i++) minor += exponential(rng, p.minorDur)
  minor = Math.min(minor, operating * 0.6)
  const run = operating - minor
  const total = Math.floor((run * 60) / p.ct)
  const speed = run - (total * IDEAL_CT) / 60
  const startup = Math.min(total, p.startupSetup + nBd * p.startupBd)
  const defects = binomial(rng, total - startup, p.defect)
  const good = total - startup - defects
  const A = operating / PLANNED
  const P = operating > 0 ? (total * IDEAL_CT) / 60 / operating : 0
  const Q = total > 0 ? good / total : 0
  return { bd, setup: p.setup, minor, speed, startup: (startup * IDEAL_CT) / 60, defects: (defects * IDEAL_CT) / 60, total, good, A, P, Q, oee: A * P * Q }
}
function simMonth(p: Params, seed: number) {
  const rng = makeRng(seed)
  return Array.from({ length: DAYS }, () => simDay(p, rng))
}
const avg = (d: Day[], f: (x: Day) => number) => d.reduce((s, x) => s + f(x), 0) / d.length
const BEST = (() => {
  let best = 0
  for (let m = 0; m < 2 ** ACTIONS.length; m++) {
    const sel = ACTIONS.filter((_, i) => (m >> i) & 1)
    if (sel.reduce((s, a) => s + a.cost, 0) > BUDGET) continue
    const days = simMonth(paramsFor(sel.map((a) => a.id)), 77)
    best = Math.max(
      best,
      avg(days, (d) => d.oee),
    )
  }
  return best
})()

function Waterfall({ d }: { d: Day[] }) {
  const steps = [
    { name: 'Averías', v: avg(d, (x) => x.bd), loss: 'Disponibilidad' },
    { name: 'Preparación y ajustes', v: avg(d, (x) => x.setup), loss: 'Disponibilidad' },
    { name: 'Paradas menores', v: avg(d, (x) => x.minor), loss: 'Rendimiento' },
    { name: 'Velocidad reducida', v: avg(d, (x) => x.speed), loss: 'Rendimiento' },
    { name: 'Rechazos de arranque', v: avg(d, (x) => x.startup), loss: 'Calidad' },
    { name: 'Defectos de proceso', v: avg(d, (x) => x.defects), loss: 'Calidad' },
  ]
  const valuable = PLANNED - steps.reduce((s, x) => s + x.v, 0)
  const W = 720
  const H = 260
  const bw = W / 9
  const sy = (v: number) => H - 30 - (v / PLANNED) * (H - 50)
  let level = PLANNED
  const colors: Record<string, string> = { Disponibilidad: 'var(--s4)', Rendimiento: 'var(--s2)', Calidad: 'var(--s3)' }
  return (
    <div className="scroll-x">
      <svg viewBox={`0 0 ${W} ${H + 30}`} width="100%" style={{ minWidth: 640 }} role="img" aria-label="Cascada de las seis grandes pérdidas">
        <rect x={bw * 0.15} y={sy(PLANNED)} width={bw * 0.7} height={sy(0) - sy(PLANNED)} rx={3} fill="var(--ink)" />
        <text x={bw * 0.5} y={sy(PLANNED) - 6} textAnchor="middle" fontSize={11} className="num">
          {fmt(PLANNED, 0)}
        </text>
        <foreignObject x={0} y={H - 26} width={bw} height={40}>
          <div style={{ fontSize: 10.5, textAlign: 'center', lineHeight: 1.1 }}>Tiempo planificado</div>
        </foreignObject>
        {steps.map((s, i) => {
          const top = level
          level -= s.v
          const x = bw * (i + 1)
          return (
            <g key={s.name}>
              <rect x={x + bw * 0.15} y={sy(top)} width={bw * 0.7} height={Math.max(1, sy(level) - sy(top))} rx={3} fill={colors[s.loss]} />
              <text x={x + bw * 0.5} y={sy(top) - 6} textAnchor="middle" fontSize={11} className="num">
                −{fmt(s.v, 0)}
              </text>
              <foreignObject x={x} y={H - 26} width={bw} height={40}>
                <div style={{ fontSize: 10.5, textAlign: 'center', lineHeight: 1.1 }}>{s.name}</div>
              </foreignObject>
            </g>
          )
        })}
        <rect x={bw * 7 + bw * 0.15} y={sy(valuable)} width={bw * 0.7} height={sy(0) - sy(valuable)} rx={3} fill="var(--good)" />
        <text x={bw * 7.5} y={sy(valuable) - 6} textAnchor="middle" fontSize={11} className="num" fontWeight={700}>
          {fmt(valuable, 0)}
        </text>
        <foreignObject x={bw * 7} y={H - 26} width={bw * 1.3} height={40}>
          <div style={{ fontSize: 10.5, textAlign: 'center', lineHeight: 1.1 }}>Tiempo productivo neto</div>
        </foreignObject>
        <line x1={0} x2={W} y1={sy(0)} y2={sy(0)} stroke="var(--axis)" />
      </svg>
      <div className="row small">
        {Object.entries(colors).map(([k, c]) => (
          <span key={k} className="row" style={{ gap: 5 }}>
            <i style={{ width: 12, height: 12, background: c, borderRadius: 3, display: 'inline-block' }} /> Pérdida de {k.toLowerCase()}
          </span>
        ))}
      </div>
    </div>
  )
}

const LOSS_ITEMS = [
  { id: 'l1', text: 'Se rompe la banda del robot de extracción y la máquina para 40 min', answer: 'averias' },
  { id: 'l2', text: 'Cambio de molde de CX-200 a CX-300', answer: 'setup' },
  { id: 'l3', text: 'Una pieza se queda pegada y el operario abre la puerta 1 min para retirarla', answer: 'menores' },
  { id: 'l4', text: 'Se programa un ciclo de 33 s porque «a 30 s salen rebabas»', answer: 'velocidad' },
  { id: 'l5', text: 'Las primeras 20 piezas tras el cambio salen con rechupes mientras el molde se calienta', answer: 'arranque' },
  { id: 'l6', text: 'A media tarde aparecen piezas con manchas de humedad', answer: 'defectos' },
  { id: 'l7', text: 'El sensor de la puerta falla y la máquina se detiene 3 veces en una hora, 30 s cada vez', answer: 'menores' },
  { id: 'l8', text: 'Ajustar la presión durante 15 min después de montar el molde', answer: 'setup' },
]
const LOSS_CATS = [
  { id: 'averias', label: 'Averías' },
  { id: 'setup', label: 'Preparación y ajustes' },
  { id: 'menores', label: 'Paradas menores' },
  { id: 'velocidad', label: 'Velocidad reducida' },
  { id: 'arranque', label: 'Rechazos de arranque' },
  { id: 'defectos', label: 'Defectos de proceso' },
]

export default function Tpm() {
  const [tab, setTab] = useState<'sim' | 'clasif'>('sim')
  const [sel, setSel] = useState<string[]>([])
  const [seed, setSeed] = useState(() => randomSeed())
  const [planScore, setPlanScore] = useState<number | null>(null)
  const [sortScore, setSortScore] = useState<number | null>(null)
  const { submit } = useScore()
  const p = paramsFor(sel)
  const days = useMemo(() => simMonth(paramsFor(sel), seed), [sel, seed])
  const base = useMemo(() => simMonth(BASE, seed), [seed])
  const cost = ACTIONS.filter((a) => sel.includes(a.id)).reduce((s, a) => s + a.cost, 0)
  const A = avg(days, (d) => d.A)
  const P = avg(days, (d) => d.P)
  const Q = avg(days, (d) => d.Q)
  const O = avg(days, (d) => d.oee)
  const O0 = avg(base, (d) => d.oee)

  const report = (a: number | null, b: number | null) => submit((a ?? 0) * 0.7 + (b ?? 0) * 0.3)
  const evaluate = () => {
    const evalDays = simMonth(p, 77)
    const o = avg(evalDays, (d) => d.oee)
    const o0 = avg(simMonth(BASE, 77), (d) => d.oee)
    const s = cost > BUDGET ? 0 : Math.max(0, Math.min(100, ((o - o0) / (BEST - o0)) * 100))
    setPlanScore(s)
    report(s, sortScore)
  }

  return (
    <>
      <Theory>
        <h4>Mantenimiento productivo total</h4>
        <p>TPM busca cero averías, cero defectos y cero accidentes involucrando a todos, desde la operación hasta la dirección. Su indicador principal es la eficiencia general del equipo (OEE).</p>
        <Formula>OEE = Disponibilidad × Rendimiento × Calidad</Formula>
        <Formula>D = tiempo operativo / tiempo planificado · R = (piezas × ciclo ideal) / tiempo operativo · C = piezas buenas / piezas totales</Formula>
        <h4>Las seis grandes pérdidas</h4>
        <ul>
          <li>Disponibilidad: averías; preparación y ajustes.</li>
          <li>Rendimiento: paradas menores; velocidad reducida.</li>
          <li>Calidad: rechazos de arranque; defectos de proceso.</li>
        </ul>
        <p>
          Inyectora 2: turno de {PLANNED} min planificados, ciclo ideal {IDEAL_CT} s. Un OEE de 85 % se considera clase mundial. Reto: con {BUDGET} millones mensuales, elige las acciones TPM que más
          suben el OEE.
        </p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'sim', label: `Plan TPM${planScore !== null ? ' ✓' : ''}` },
          { id: 'clasif', label: `Clasificar pérdidas${sortScore !== null ? ' ✓' : ''}` },
        ]}
      />
      {tab === 'sim' && (
        <div className="side-layout wide">
          <div className="stack">
            <Panel title={`Acciones (costo mensual, presupuesto ${BUDGET} M$)`}>
              <div className="stack">
                {ACTIONS.map((a) => (
                  <label key={a.id} className="row small" style={{ gap: 8, alignItems: 'flex-start' }}>
                    <input
                      type="checkbox"
                      checked={sel.includes(a.id)}
                      onChange={(e) => {
                        setSel(e.target.checked ? [...sel, a.id] : sel.filter((x) => x !== a.id))
                        setPlanScore(null)
                      }}
                    />
                    <span>
                      <strong>{a.name}</strong>
                      <div className="muted">
                        {a.pillar} · {a.cost} M$
                      </div>
                    </span>
                  </label>
                ))}
              </div>
              <div className="kpis mt">
                <Kpi label="Costo" value={`${cost} M$`} tone={cost <= BUDGET ? 'good' : 'bad'} />
              </div>
              <div className="row mt">
                <button className="btn ghost" onClick={() => setSeed(randomSeed())}>
                  <Play size={16} /> Simular otro mes
                </button>
                <button className="btn" onClick={evaluate}>
                  Evaluar plan
                </button>
              </div>
            </Panel>
            {planScore !== null && (
              <ScoreCard
                score={(planScore ?? 0) * 0.7 + (sortScore ?? 0) * 0.3}
                detail={`Plan TPM ${Math.round(planScore)}/100 (70 %) · clasificación ${sortScore !== null ? Math.round(sortScore) : '—'}/100 (30 %)${cost > BUDGET ? ' · el plan excede el presupuesto' : ''}`}
              />
            )}
          </div>
          <div className="stack">
            <div className="kpis">
              <Kpi label="Disponibilidad" value={pct(A, 1)} />
              <Kpi label="Rendimiento" value={pct(P, 1)} />
              <Kpi label="Calidad" value={pct(Q, 1)} />
              <Kpi label="OEE" value={pct(O, 1)} tone={O >= 0.85 ? 'good' : O >= 0.65 ? 'warn' : 'bad'} sub={`antes ${pct(O0, 1)}`} />
              <Kpi
                label="Piezas buenas por turno"
                value={fmt(
                  avg(days, (d) => d.good),
                  0,
                )}
                sub={`antes ${fmt(
                  avg(base, (d) => d.good),
                  0,
                )}`}
              />
            </div>
            <Panel title="Cascada de pérdidas (minutos promedio por turno)">
              <Waterfall d={days} />
            </Panel>
            <Panel>
              <XYChart
                title="OEE diario durante el mes"
                series={[
                  { name: 'Sin acciones', color: 'var(--s5)', type: 'line', dashed: true, points: base.map((d, i) => ({ x: i + 1, y: d.oee })) },
                  { name: 'Con tu plan', color: 'var(--s1)', type: 'line', showPoints: true, points: days.map((d, i) => ({ x: i + 1, y: d.oee })) },
                ]}
                refs={[{ axis: 'y', value: 0.85, label: 'clase mundial 85 %', color: 'var(--good)', dashed: true }]}
                yDomain={[0.3, 1]}
                xLabel="Día"
                xFormat={(v) => fmt(v, 0)}
                yFormat={(v) => pct(v, 0)}
                height={240}
              />
            </Panel>
            {planScore !== null && planScore < 70 && <Feedback tone="info">Mira la cascada: ataca primero las barras más altas. El curso general no mueve ninguna pérdida.</Feedback>}
          </div>
        </div>
      )}
      {tab === 'clasif' && (
        <Panel title="¿A cuál de las seis grandes pérdidas corresponde cada evento?">
          <SortingBoard
            items={LOSS_ITEMS}
            categories={LOSS_CATS}
            columns={3}
            onScore={(s) => {
              setSortScore(s)
              report(planScore, s)
            }}
          />
        </Panel>
      )}
    </>
  )
}
