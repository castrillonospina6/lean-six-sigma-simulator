import { useMemo, useState } from 'react'
import { Calculator, Dices, Send } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Slider, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { BarChart, HistogramChart } from '../../engines/charts/Charts'
import { makeRng, randomSeed, triangular } from '../../lib/random'
import { histogram, normCdf } from '../../lib/stats'
import { fmt, fmtFixed, pct } from '../../lib/format'

interface Act {
  id: string
  name: string
  pred: string[]
  a: number
  m: number
  b: number
  crashMax: number
  crashCost: number
}
const ACTS: Act[] = [
  { id: 'A', name: 'Especificar inyectora y molde', pred: [], a: 2, m: 3, b: 5, crashMax: 1, crashCost: 6 },
  { id: 'B', name: 'Comprar e importar la inyectora', pred: ['A'], a: 6, m: 8, b: 12, crashMax: 3, crashCost: 4 },
  { id: 'C', name: 'Diseñar el molde CX-300', pred: ['A'], a: 3, m: 4, b: 6, crashMax: 1, crashCost: 3 },
  { id: 'D', name: 'Fabricar el molde', pred: ['C'], a: 5, m: 6, b: 9, crashMax: 2, crashCost: 5 },
  { id: 'E', name: 'Cimentación y servicios', pred: ['A'], a: 2, m: 3, b: 4, crashMax: 1, crashCost: 2 },
  { id: 'F', name: 'Instalar la inyectora', pred: ['B', 'E'], a: 1, m: 2, b: 3, crashMax: 1, crashCost: 7 },
  { id: 'G', name: 'Capacitar a los operarios', pred: ['F'], a: 1, m: 2, b: 3, crashMax: 0, crashCost: 0 },
  { id: 'H', name: 'Prueba de molde (T1)', pred: ['D', 'F'], a: 1, m: 1, b: 2, crashMax: 0, crashCost: 0 },
  { id: 'I', name: 'Ajustes del molde', pred: ['H'], a: 1, m: 2, b: 4, crashMax: 1, crashCost: 8 },
  { id: 'J', name: 'Aprobación del cliente (PPAP)', pred: ['I', 'G'], a: 2, m: 3, b: 5, crashMax: 1, crashCost: 10 },
  { id: 'K', name: 'Arranque de producción', pred: ['J'], a: 1, m: 1, b: 1, crashMax: 0, crashCost: 0 },
  { id: 'L', name: 'Plan de control y documentación', pred: ['H'], a: 1, m: 2, b: 3, crashMax: 1, crashCost: 2 },
]
const DEADLINE = 17
const te = (x: Act) => (x.a + 4 * x.m + x.b) / 6
const vr = (x: Act) => ((x.b - x.a) / 6) ** 2

function cpm(dur: Record<string, number>) {
  const ES: Record<string, number> = {}
  const EF: Record<string, number> = {}
  for (const x of ACTS) {
    ES[x.id] = Math.max(0, ...x.pred.map((p) => EF[p]))
    EF[x.id] = ES[x.id] + dur[x.id]
  }
  const T = Math.max(...ACTS.map((x) => EF[x.id]))
  const LS: Record<string, number> = {}
  const LF: Record<string, number> = {}
  for (const x of [...ACTS].reverse()) {
    const succ = ACTS.filter((s) => s.pred.includes(x.id))
    LF[x.id] = succ.length ? Math.min(...succ.map((s) => LS[s.id])) : T
    LS[x.id] = LF[x.id] - dur[x.id]
  }
  const slack = Object.fromEntries(ACTS.map((x) => [x.id, LS[x.id] - ES[x.id]]))
  const critical = ACTS.filter((x) => Math.abs(slack[x.id]) < 1e-9).map((x) => x.id)
  return { ES, EF, LS, LF, slack, T, critical }
}
const BASE_DUR = Object.fromEntries(ACTS.map((x) => [x.id, x.m]))
const BASE = cpm(BASE_DUR)
const RES_TE = cpm(Object.fromEntries(ACTS.map((x) => [x.id, (x.a + 4 * x.m + x.b) / 6])))
const BEST_CRASH = (() => {
  const crashable = ACTS.filter((x) => x.crashMax > 0)
  let best = Infinity
  const rec = (k: number, cur: Record<string, number>, cost: number) => {
    if (cost >= best) return
    if (k === crashable.length) {
      const d = Object.fromEntries(ACTS.map((x) => [x.id, x.m - (cur[x.id] ?? 0)]))
      if (cpm(d).T <= DEADLINE) best = cost
      return
    }
    const a = crashable[k]
    for (let c = 0; c <= a.crashMax; c++) rec(k + 1, { ...cur, [a.id]: c }, cost + c * a.crashCost)
  }
  rec(0, {}, 0)
  return best
})()

function levels() {
  const lv: Record<string, number> = {}
  for (const x of ACTS) lv[x.id] = x.pred.length ? Math.max(...x.pred.map((p) => lv[p] + 1)) : 0
  return lv
}
function Network({ res, picked, onPick, reveal }: { res: ReturnType<typeof cpm>; picked: string[]; onPick?: (id: string) => void; reveal: boolean }) {
  const lv = levels()
  const cols: Record<number, string[]> = {}
  ACTS.forEach((x) => (cols[lv[x.id]] ??= []).push(x.id))
  const NW = 104
  const NH = 58
  const GX = 140
  const GY = 78
  const maxRows = Math.max(...Object.values(cols).map((c) => c.length))
  const pos: Record<string, { x: number; y: number }> = {}
  Object.entries(cols).forEach(([l, ids]) => ids.forEach((id, r) => (pos[id] = { x: 10 + Number(l) * GX, y: 10 + (r + (maxRows - ids.length) / 2) * GY })))
  const W = 10 + (Math.max(...Object.keys(cols).map(Number)) + 1) * GX
  const H = 20 + maxRows * GY
  return (
    <div className="scroll-x">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ minWidth: 720 }} role="img" aria-label="Red de actividades del proyecto">
        <defs>
          <marker id="pjArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="var(--ink-2)" />
          </marker>
        </defs>
        {ACTS.flatMap((x) =>
          x.pred.map((p) => {
            const a = pos[p]
            const b = pos[x.id]
            const crit = reveal && res.critical.includes(p) && res.critical.includes(x.id) && Math.abs(res.EF[p] - res.ES[x.id]) < 1e-9
            return (
              <path
                key={p + x.id}
                d={`M${a.x + NW},${a.y + NH / 2} C${a.x + NW + 22},${a.y + NH / 2} ${b.x - 22},${b.y + NH / 2} ${b.x - 2},${b.y + NH / 2}`}
                fill="none"
                stroke={crit ? 'var(--bad)' : 'var(--ink-3)'}
                strokeWidth={crit ? 3 : 1.4}
                markerEnd="url(#pjArr)"
              />
            )
          }),
        )}
        {ACTS.map((x) => {
          const p = pos[x.id]
          const sel = picked.includes(x.id)
          const crit = reveal && res.critical.includes(x.id)
          return (
            <g
              key={x.id}
              transform={`translate(${p.x},${p.y})`}
              onClick={() => onPick?.(x.id)}
              style={{ cursor: onPick ? 'pointer' : 'default' }}
              role={onPick ? 'button' : undefined}
              tabIndex={onPick ? 0 : undefined}
              aria-pressed={onPick ? sel : undefined}
              aria-label={`Actividad ${x.id}: ${x.name}`}
              onKeyDown={(e) => {
                if (onPick && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  onPick(x.id)
                }
              }}
            >
              <rect
                width={NW}
                height={NH}
                rx={6}
                fill={sel ? 'var(--signal-soft)' : 'var(--sheet)'}
                stroke={crit ? 'var(--bad)' : sel ? 'var(--signal)' : 'var(--ink)'}
                strokeWidth={crit || sel ? 3 : 1.4}
              />
              <text x={8} y={18} fontWeight={800} fontSize={14}>
                {x.id}
              </text>
              <text x={NW - 8} y={18} textAnchor="end" fontSize={11} className="num">
                {fmt(res.EF[x.id] - res.ES[x.id], 1)} sem
              </text>
              {reveal ? (
                <>
                  <text x={8} y={36} fontSize={10} className="num">
                    ES {fmt(res.ES[x.id], 1)} · EF {fmt(res.EF[x.id], 1)}
                  </text>
                  <text x={8} y={50} fontSize={10} className="num">
                    LS {fmt(res.LS[x.id], 1)} · LF {fmt(res.LF[x.id], 1)}
                  </text>
                </>
              ) : (
                <text x={8} y={40} fontSize={10}>
                  {x.name.length > 17 ? x.name.slice(0, 16) + '…' : x.name}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function Gantt({ res, dur }: { res: ReturnType<typeof cpm>; dur: Record<string, number> }) {
  const T = res.T
  const SC = 30
  return (
    <div className="scroll-x">
      <svg viewBox={`0 0 ${260 + T * SC + 20} ${30 + ACTS.length * 26}`} width="100%" style={{ minWidth: 720 }} role="img" aria-label="Diagrama de Gantt">
        {Array.from({ length: Math.ceil(T) + 1 }, (_, w) => (
          <g key={w}>
            <line x1={260 + w * SC} x2={260 + w * SC} y1={18} y2={24 + ACTS.length * 26} stroke="var(--rule-2)" />
            <text x={260 + w * SC} y={12} fontSize={10} textAnchor="middle" className="num">
              {w}
            </text>
          </g>
        ))}
        {ACTS.map((x, i) => {
          const y = 24 + i * 26
          const crit = res.critical.includes(x.id)
          return (
            <g key={x.id}>
              <text x={4} y={y + 13} fontSize={11.5}>
                <tspan fontWeight={800}>{x.id}</tspan> {x.name}
              </text>
              <rect x={260 + res.ES[x.id] * SC} y={y + 3} width={dur[x.id] * SC} height={16} rx={3} fill={crit ? 'var(--bad)' : 'var(--s1)'} />
              {res.slack[x.id] > 1e-9 && <rect x={260 + res.EF[x.id] * SC} y={y + 9} width={res.slack[x.id] * SC} height={4} fill="var(--ink-3)" opacity={0.5} />}
            </g>
          )
        })}
      </svg>
      <p className="small muted">Rojo: actividades críticas (holgura cero). La línea gris después de una barra es su holgura total.</p>
    </div>
  )
}

export default function Proyectos() {
  const [tab, setTab] = useState<'red' | 'gantt' | 'pert' | 'crash'>('red')
  const [picked, setPicked] = useState<string[]>([])
  const [reveal, setReveal] = useState(false)
  const [tries, setTries] = useState(0)
  const [cpScore, setCpScore] = useState<number | null>(null)
  const [crash, setCrash] = useState<Record<string, number>>({})
  const [crashScore, setCrashScore] = useState<number | null>(null)
  const [deadline, setDeadline] = useState(22)
  const [mc, setMc] = useState<{ T: number[]; crit: Record<string, number> } | null>(null)
  const { submit } = useScore()

  const durC = Object.fromEntries(ACTS.map((x) => [x.id, x.m - (crash[x.id] ?? 0)]))
  const resC = useMemo(() => cpm(Object.fromEntries(ACTS.map((x) => [x.id, x.m - (crash[x.id] ?? 0)]))), [crash])
  const crashCost = ACTS.reduce((s, x) => s + (crash[x.id] ?? 0) * x.crashCost, 0)

  const sigCP = Math.sqrt(ACTS.filter((x) => RES_TE.critical.includes(x.id)).reduce((s, x) => s + vr(x), 0))
  const pPert = normCdf((deadline - RES_TE.T) / sigCP)

  const report = (a: number | null, b: number | null) => submit((a ?? 0) + (b ?? 0))
  const checkCp = () => {
    const ok = BASE.critical.length === picked.length && BASE.critical.every((c) => picked.includes(c))
    const nt = tries + 1
    setTries(nt)
    if (ok) {
      const s = nt === 1 ? 30 : nt === 2 ? 20 : 10
      setCpScore(s)
      setReveal(true)
      report(s, crashScore)
    }
  }
  const runMc = () => {
    const rng = makeRng(randomSeed())
    const T: number[] = []
    const crit: Record<string, number> = Object.fromEntries(ACTS.map((x) => [x.id, 0]))
    const N = 3000
    for (let i = 0; i < N; i++) {
      const d = Object.fromEntries(ACTS.map((x) => [x.id, x.a === x.b ? x.m : triangular(rng, x.a, x.m, x.b)]))
      const r = cpm(d)
      T.push(r.T)
      r.critical.forEach((c) => crit[c]++)
    }
    Object.keys(crit).forEach((k) => (crit[k] /= N))
    setMc({ T, crit })
  }
  const mcP = mc ? mc.T.filter((t) => t <= deadline).length / mc.T.length : null

  return (
    <>
      <Theory>
        <h4>Proyecto: instalar la nueva inyectora y lanzar la CX-300</h4>
        <p>Doce actividades con sus precedencias. Las duraciones están en semanas, con estimaciones optimista (a), más probable (m) y pesimista (b).</p>
        <h4>Método de la ruta crítica (CPM)</h4>
        <Formula>ES = máx(EF predecesoras) · EF = ES + d · LF = mín(LS sucesoras) · LS = LF − d · Holgura = LS − ES</Formula>
        <p>La ruta crítica es la cadena de actividades sin holgura: cualquier retraso en ella retrasa el proyecto. Puede haber más de una.</p>
        <h4>PERT</h4>
        <Formula>tₑ = (a + 4m + b)/6 · σ² = ((b − a)/6)² · P(T ≤ D) = Φ((D − Σtₑ)/√Σσ²)</Formula>
        <p>PERT solo mira la ruta crítica, así que es optimista cuando hay rutas casi críticas que se juntan. La simulación Monte Carlo corrige este sesgo de convergencia.</p>
        <h4>Compresión (crashing)</h4>
        <p>Acortar el proyecto cuesta dinero. Se comprime primero la actividad crítica con menor costo por semana; si hay varias rutas críticas, hay que acortarlas todas a la vez.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'red', label: `Red y ruta crítica${cpScore !== null ? ' ✓' : ''}` },
          { id: 'gantt', label: 'Gantt' },
          { id: 'pert', label: 'PERT y Monte Carlo' },
          { id: 'crash', label: `Reto: comprimir a ${DEADLINE} semanas${crashScore !== null ? ' ✓' : ''}` },
        ]}
      />
      {tab === 'red' && (
        <div className="stack">
          <Panel title={reveal ? `Red con tiempos (duración total ${BASE.T} semanas)` : 'Haz clic en las actividades que crees que forman la ruta crítica (usa m como duración)'}>
            <Network res={BASE} picked={picked} reveal={reveal} onPick={reveal ? undefined : (id) => setPicked(picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id])} />
          </Panel>
          {!reveal && (
            <div className="row">
              <button className="btn" onClick={checkCp} disabled={!picked.length}>
                Revisar ruta crítica
              </button>
              <button className="btn ghost" onClick={() => setReveal(true)}>
                <Calculator size={16} /> Calcular CPM sin responder
              </button>
              {tries > 0 && <Feedback tone="bad">Todavía no. Pista: calcula el inicio temprano de H por las dos ramas que llegan a ella.</Feedback>}
            </div>
          )}
          {reveal && (
            <Feedback tone={cpScore ? 'good' : 'info'}>
              Hay dos rutas críticas que se unen en la prueba de molde: A-B-F-H-I-J-K y A-C-D-H-I-J-K, ambas de {BASE.T} semanas. {cpScore ? `Puntaje: ${cpScore}/30.` : ''}
            </Feedback>
          )}
          <Panel title="Tabla de actividades">
            <div className="scroll-x">
              <table className="table">
                <thead>
                  <tr>
                    <th>Act.</th>
                    <th>Descripción</th>
                    <th>Predecesoras</th>
                    <th className="num">a</th>
                    <th className="num">m</th>
                    <th className="num">b</th>
                    <th className="num">tₑ</th>
                    <th className="num">σ²</th>
                    {reveal && (
                      <>
                        <th className="num">ES</th>
                        <th className="num">EF</th>
                        <th className="num">LS</th>
                        <th className="num">LF</th>
                        <th className="num">Holgura</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {ACTS.map((x) => (
                    <tr key={x.id} style={{ fontWeight: reveal && BASE.critical.includes(x.id) ? 700 : 400 }}>
                      <td>{x.id}</td>
                      <td>{x.name}</td>
                      <td>{x.pred.join(', ') || '—'}</td>
                      <td className="num">{x.a}</td>
                      <td className="num">{x.m}</td>
                      <td className="num">{x.b}</td>
                      <td className="num">{fmtFixed(te(x), 2)}</td>
                      <td className="num">{fmtFixed(vr(x), 3)}</td>
                      {reveal && (
                        <>
                          <td className="num">{BASE.ES[x.id]}</td>
                          <td className="num">{BASE.EF[x.id]}</td>
                          <td className="num">{BASE.LS[x.id]}</td>
                          <td className="num">{BASE.LF[x.id]}</td>
                          <td className="num">{BASE.slack[x.id]}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
      {tab === 'gantt' && (
        <Panel title={`Cronograma con duraciones más probables · ${BASE.T} semanas`}>
          <Gantt res={BASE} dur={BASE_DUR} />
        </Panel>
      )}
      {tab === 'pert' && (
        <div className="side-layout">
          <Panel title="Probabilidad de cumplir">
            <Slider label="Fecha comprometida D" value={deadline} min={16} max={30} step={0.5} unit=" sem" digits={1} onChange={setDeadline} />
            <div className="kpis mt">
              <Kpi label="Duración esperada (PERT)" value={`${fmtFixed(RES_TE.T, 2)} sem`} />
              <Kpi label="σ de la ruta crítica" value={`${fmtFixed(sigCP, 2)} sem`} />
              <Kpi label="P(T ≤ D) según PERT" value={pct(pPert, 1)} />
              {mcP !== null && <Kpi label="P(T ≤ D) Monte Carlo" value={pct(mcP, 1)} tone={mcP < pPert - 0.03 ? 'warn' : undefined} />}
            </div>
            <p className="small mt">Ruta crítica PERT (con tₑ): {RES_TE.critical.join('-')}</p>
            <button className="btn mt" onClick={runMc}>
              <Dices size={16} /> Simular 3.000 proyectos
            </button>
          </Panel>
          <div className="stack">
            {mc ? (
              <>
                <Panel>
                  <HistogramChart
                    title="Duración simulada del proyecto (semanas)"
                    bins={histogram(mc.T, 30)}
                    refs={[
                      { axis: 'x', value: deadline, label: 'D', color: 'var(--bad)' },
                      { axis: 'x', value: RES_TE.T, label: 'PERT', dashed: true },
                    ]}
                    xLabel="Semanas"
                    height={260}
                  />
                </Panel>
                <Panel>
                  <BarChart
                    title="Índice de criticidad (% de simulaciones en que la actividad fue crítica)"
                    categories={ACTS.map((x) => x.id)}
                    series={[{ name: 'Criticidad', color: 'var(--s1)', values: ACTS.map((x) => mc.crit[x.id] * 100) }]}
                    yMax={100}
                    yFormat={(v) => `${fmt(v, 0)} %`}
                    height={220}
                  />
                </Panel>
                <Feedback tone="info">
                  Como dos rutas casi iguales se unen en H, el proyecto termina cuando la más lenta de las dos llega. Por eso la simulación da una probabilidad menor que PERT para la misma fecha.
                </Feedback>
              </>
            ) : (
              <Feedback tone="info">Simula para comparar la estimación PERT con la distribución real de la duración.</Feedback>
            )}
          </div>
        </div>
      )}
      {tab === 'crash' && (
        <div className="stack">
          <Feedback tone="info">
            El cliente adelantó el lanzamiento: el proyecto debe durar {DEADLINE} semanas o menos (hoy {BASE.T}). Elige cuántas semanas acortar cada actividad al menor costo posible (millones de $ por
            semana).
          </Feedback>
          <div className="side-layout">
            <Panel title="Compresión">
              <table className="table">
                <thead>
                  <tr>
                    <th>Act.</th>
                    <th className="num">m</th>
                    <th className="num">Máx.</th>
                    <th className="num">M$/sem</th>
                    <th>Acortar</th>
                  </tr>
                </thead>
                <tbody>
                  {ACTS.map((x) => (
                    <tr key={x.id} style={{ fontWeight: resC.critical.includes(x.id) ? 700 : 400 }}>
                      <td>{x.id}</td>
                      <td className="num">{x.m}</td>
                      <td className="num">{x.crashMax}</td>
                      <td className="num">{x.crashMax ? x.crashCost : '—'}</td>
                      <td>
                        {x.crashMax > 0 ? (
                          <select
                            className="input"
                            value={crash[x.id] ?? 0}
                            onChange={(e) => {
                              setCrash({ ...crash, [x.id]: Number(e.target.value) })
                              setCrashScore(null)
                            }}
                            aria-label={`Semanas a acortar en ${x.id}`}
                          >
                            {Array.from({ length: x.crashMax + 1 }, (_, k) => (
                              <option key={k} value={k}>
                                {k}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="muted small">no se puede</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="small muted">En negrita, las actividades críticas con la compresión actual.</p>
            </Panel>
            <div className="stack">
              <div className="kpis">
                <Kpi label="Duración" value={`${resC.T} sem`} tone={resC.T <= DEADLINE ? 'good' : 'bad'} />
                <Kpi label="Costo de compresión" value={`${crashCost} M$`} />
                <Kpi label="Rutas críticas" value={resC.critical.join(' ')} />
              </div>
              <Panel>
                <Gantt res={resC} dur={durC} />
              </Panel>
              <div>
                <button
                  className="btn"
                  onClick={() => {
                    const s = resC.T <= DEADLINE ? Math.round(70 * Math.min(1, BEST_CRASH / Math.max(1, crashCost))) : 0
                    setCrashScore(s)
                    report(cpScore, s)
                  }}
                >
                  <Send size={16} /> Entregar plan comprimido
                </button>
              </div>
              {crashScore !== null && (
                <ScoreCard
                  score={(cpScore ?? 0) + crashScore}
                  detail={
                    resC.T <= DEADLINE
                      ? `Compresión ${crashCost} M$ vs. mínimo ${BEST_CRASH} M$ (${crashScore}/70) · ruta crítica ${cpScore ?? 0}/30`
                      : `El proyecto todavía dura ${resC.T} semanas: no cumple. Ruta crítica ${cpScore ?? 0}/30.`
                  }
                />
              )}
              {crashScore !== null && crashScore < 70 && resC.T <= DEADLINE && (
                <Feedback tone="info">Pista: las actividades comunes a las dos rutas críticas (A, I, J) acortan ambas con un solo pago; compáralas con acortar una actividad de cada rama.</Feedback>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
