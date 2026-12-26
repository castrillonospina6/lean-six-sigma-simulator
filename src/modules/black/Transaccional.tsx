import { useMemo, useState } from 'react'
import { Minus, Play, Plus, Wand2 } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, Quiz, ScoreCard, StatusChip, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { BarChart, XYChart } from '../../engines/charts/Charts'
import { erlangC, runDes, type DesModel } from '../../engines/des/des'
import { randomSeed } from '../../lib/random'
import { sigmaLevelFromDpmo } from '../../lib/stats'
import { fmt, fmtFixed, pct } from '../../lib/format'

const HOURS = ['8', '9', '10', '11', '12', '13', '14', '15', '16', '17']
const BASE_CALLS = [60, 95, 120, 110, 80, 70, 100, 115, 85, 50]
const AHT0 = 270
const T_SL = 60
const SL_TARGET = 0.8
const PATIENCE = 120
const AGENT_COST = 25 // miles de $ por hora-agente
const CURRENT_AGENTS = 7

const REASONS = [
  { name: 'Estado de pedido', share: 0.34 },
  { name: 'Reprogramar entrega', share: 0.18 },
  { name: 'Duplicado de factura', share: 0.14 },
  { name: 'Reclamo de calidad', share: 0.12 },
  { name: 'Cotización', share: 0.09 },
  { name: 'Otros', share: 0.07 },
  { name: 'Cambio de dirección', share: 0.06 },
]

interface Improvement {
  id: string
  name: string
  detail: string
  vol: number
  aht: number
  cost: number
}
const IMPROVEMENTS: Improvement[] = [
  { id: 'portal', name: 'Portal de autoservicio para estado de pedido', detail: '70 % de quienes preguntan por su pedido lo consultan en línea', vol: -0.24, aht: 0, cost: 70 },
  { id: 'kb', name: 'Base de conocimiento y guion de atención', detail: 'baja el tiempo medio de atención de 270 s a 230 s', vol: 0, aht: -40, cost: 35 },
  { id: 'fcr', name: 'Resolución en el primer contacto', detail: 'capacitación y permisos para resolver sin escalar: elimina las llamadas repetidas', vol: -0.13, aht: 15, cost: 30 },
  { id: 'factura', name: 'Envío automático de factura por correo', detail: 'elimina casi todas las solicitudes de duplicado', vol: -0.12, aht: 0, cost: 15 },
  { id: 'musica', name: 'Mensaje de espera más amable', detail: 'no cambia la demanda ni la capacidad', vol: 0, aht: 0, cost: 10 },
]

function serviceLevel(lambdaPerHour: number, aht: number, c: number) {
  const lambda = lambdaPerHour / 3600
  const mu = 1 / aht
  if (c <= 0) return 0
  if (lambda / (c * mu) >= 1) return 0
  const pw = erlangC(lambda, mu, c)
  return 1 - pw * Math.exp(-(c * mu - lambda) * T_SL)
}
function minAgents(lambdaPerHour: number, aht: number) {
  for (let c = 1; c < 60; c++) if (serviceLevel(lambdaPerHour, aht, c) >= SL_TARGET) return c
  return 60
}
function scenario(sel: string[]) {
  const imps = IMPROVEMENTS.filter((i) => sel.includes(i.id))
  const volF = imps.reduce((f, i) => f * (1 + i.vol), 1)
  const aht = AHT0 + imps.reduce((s, i) => s + i.aht, 0)
  const calls = BASE_CALLS.map((c) => c * volF)
  const fixed = imps.reduce((s, i) => s + i.cost, 0)
  return { calls, aht, fixed }
}
const BEST = (() => {
  let best = Infinity
  for (let m = 0; m < 2 ** IMPROVEMENTS.length; m++) {
    const sel = IMPROVEMENTS.filter((_, i) => (m >> i) & 1).map((i) => i.id)
    const sc = scenario(sel)
    const agents = sc.calls.map((c) => minAgents(c, sc.aht))
    best = Math.min(best, sc.fixed + agents.reduce((a, b) => a + b, 0) * AGENT_COST)
  }
  return best
})()

function simulateDay(calls: number[], aht: number, agents: number[], seed: number) {
  let served = 0
  let late = 0
  let aband = 0
  const waits: number[] = []
  calls.forEach((lam, h) => {
    const model: DesModel = {
      stations: [{ id: 'ag', name: 'Agentes', servers: Math.max(1, agents[h]), service: { kind: 'exp', mean: aht }, patience: PATIENCE, routes: [] }],
      arrivals: [{ to: 'ag', inter: { kind: 'exp', mean: 3600 / Math.max(1, lam) } }],
      horizon: 3600 + 1800,
      warmup: 1800,
    }
    const r = runDes(model, seed + h * 97)
    const w = r.waits.ag
    served += w.length
    late += w.filter((x) => x > T_SL).length
    aband += r.stations[0].abandoned
    waits.push(w.length ? w.filter((x) => x <= T_SL).length / (w.length + r.stations[0].abandoned) : 0)
  })
  return { served, late, aband, slByHour: waits }
}

export default function Transaccional() {
  const [tab, setTab] = useState<'dm' | 'a' | 'i' | 'c'>('dm')
  const [seed, setSeed] = useState(() => randomSeed())
  const { submit } = useScore()

  // Medición del estado actual (DES con perfil de demanda y 7 agentes fijos)
  const current = useMemo(() => {
    const base = 100
    const model: DesModel = {
      stations: [{ id: 'ag', name: 'Agentes', servers: CURRENT_AGENTS, service: { kind: 'exp', mean: AHT0 }, patience: PATIENCE, routes: [] }],
      arrivals: [{ to: 'ag', inter: { kind: 'exp', mean: 3600 / base }, profile: BASE_CALLS.map((c, h) => ({ until: (h + 1) * 3600, factor: c / base })) }],
      horizon: 36000,
    }
    const r = runDes(model, seed)
    const w = r.waits.ag
    const ab = r.stations[0].abandoned
    const total = w.length + ab
    const defects = w.filter((x) => x > T_SL).length + ab
    const dpmo = (defects / total) * 1e6
    return { r, w, ab, total, defects, dpmo, sigma: sigmaLevelFromDpmo(dpmo), avgWait: r.stations[0].avgWait }
  }, [seed])

  // Mejora
  const [sel, setSel] = useState<string[]>([])
  const sc = useMemo(() => scenario(sel), [sel])
  const [agents, setAgents] = useState<number[]>(() => BASE_CALLS.map(() => CURRENT_AGENTS))
  const sl = sc.calls.map((c, h) => serviceLevel(c, sc.aht, agents[h]))
  const occ = sc.calls.map((c, h) => Math.min(1, (c * sc.aht) / 3600 / Math.max(1, agents[h])))
  const agentHours = agents.reduce((a, b) => a + b, 0)
  const cost = sc.fixed + agentHours * AGENT_COST
  const allOk = sl.every((s) => s >= SL_TARGET)
  const [sim, setSim] = useState<ReturnType<typeof simulateDay> | null>(null)
  const [plan, setPlan] = useState<number | null>(null)
  const [pareto, setPareto] = useState<string | null>(null)

  const evaluate = () => {
    const okHours = sl.filter((s) => s >= SL_TARGET).length
    const s = (okHours / HOURS.length) * 40 + (allOk ? 60 * Math.min(1, BEST / cost) : 0)
    setPlan(s)
    submit(s)
  }

  // Control: gráfico p
  const pchart = useMemo(() => {
    let st = seed
    const rnd = () => (st = (st * 1103515245 + 12345) % 2147483648) / 2147483648
    const days = Array.from({ length: 25 }, (_, d) => {
      const n = Math.round(700 + rnd() * 120)
      const p = d === 17 ? 0.29 : 0.12
      let x = 0
      for (let i = 0; i < n; i++) if (rnd() < p) x++
      return { d: d + 1, n, x, p: x / n }
    })
    const pbar = days.reduce((s, d) => s + d.x, 0) / days.reduce((s, d) => s + d.n, 0)
    return { days, pbar }
  }, [seed])

  return (
    <>
      <Theory>
        <h4>Seis Sigma en servicios</h4>
        <p>
          En un proceso transaccional el «defecto» suele ser una promesa de servicio incumplida. Aquí: la mesa de servicio al cliente de Termoplásticos Andinos promete contestar en{' '}
          <strong>60 s o menos</strong>. Una llamada contestada tarde o abandonada es un defecto.
        </p>
        <Formula>DPMO = defectos / (unidades × oportunidades) × 10⁶</Formula>
        <h4>Dimensionamiento con Erlang C</h4>
        <Formula>NS(t) = 1 − C(c, a) · e^(−(c − a)·t / TMO)</Formula>
        <p>
          a = λ · TMO es la carga en erlangs, c el número de agentes y C(c, a) la probabilidad de esperar. La meta habitual es 80/60: 80 % de llamadas contestadas en 60 s. Como la demanda cambia por
          hora, la dotación también debe cambiar.
        </p>
        <h4>Ruta</h4>
        <p>Medir el estado actual, analizar causas (Pareto, carga vs. capacidad), mejorar (reducir demanda evitable, tiempo de atención y ajustar turnos) y controlar con un gráfico p.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'dm', label: 'Definir y medir' },
          { id: 'a', label: 'Analizar' },
          { id: 'i', label: 'Mejorar' },
          { id: 'c', label: 'Controlar' },
        ]}
      />
      {tab === 'dm' && (
        <div className="stack">
          <Panel title="Proyecto">
            <p>
              <strong>Problema:</strong> los clientes se quejan de que «nadie contesta». Hoy hay {CURRENT_AGENTS} agentes fijos de 8:00 a 18:00, con un tiempo medio de atención (TMO) de {AHT0} s.{' '}
              <strong>CTQ:</strong> tiempo de espera ≤ 60 s. <strong>Meta:</strong> nivel de servicio ≥ 80 % en todas las franjas y abandono &lt; 5 %.
            </p>
          </Panel>
          <div className="kpis">
            <Kpi label="Llamadas del día (simuladas)" value={fmt(current.total, 0)} />
            <Kpi label="Contestadas en ≤ 60 s" value={pct((current.w.length - current.w.filter((x) => x > T_SL).length) / current.total)} tone="bad" />
            <Kpi label="Abandono" value={pct(current.ab / current.total)} tone={current.ab / current.total < 0.05 ? 'good' : 'bad'} />
            <Kpi label="Espera media" value={`${fmt(current.avgWait, 0)} s`} />
            <Kpi label="DPMO" value={fmt(current.dpmo, 0)} />
            <Kpi label="Nivel sigma" value={fmtFixed(current.sigma, 2)} sub="con desplazamiento de 1,5σ" />
          </div>
          <div className="grid g2">
            <Panel>
              <XYChart
                title="Llamadas en el sistema durante el día (en atención + en espera)"
                series={[{ name: 'En sistema', color: 'var(--s1)', type: 'area', points: current.r.series.map((p) => ({ x: 8 + p.t / 3600, y: p.q.ag })) }]}
                refs={[{ axis: 'y', value: CURRENT_AGENTS, label: `${CURRENT_AGENTS} agentes` }]}
                xLabel="Hora"
                yLabel="Llamadas"
                legend={false}
                xFormat={(v) => `${fmt(v, 0)}:00`}
                yFormat={(v) => fmt(v, 0)}
                height={260}
              />
            </Panel>
            <Panel>
              <BarChart
                title="Distribución de la espera de las llamadas contestadas"
                categories={['0', '1–30', '31–60', '61–120', '121–240', '> 240']}
                series={[
                  {
                    name: 'Llamadas',
                    color: 'var(--s1)',
                    values: [
                      current.w.filter((x) => x === 0).length,
                      current.w.filter((x) => x > 0 && x <= 30).length,
                      current.w.filter((x) => x > 30 && x <= 60).length,
                      current.w.filter((x) => x > 60 && x <= 120).length,
                      current.w.filter((x) => x > 120 && x <= 240).length,
                      current.w.filter((x) => x > 240).length,
                    ],
                  },
                ]}
                highlight={(i) => i >= 3}
                yLabel="Llamadas"
                yFormat={(v) => fmt(v, 0)}
                height={260}
              />
              <p className="small muted">Las barras resaltadas son defectos (espera &gt; 60 s).</p>
            </Panel>
          </div>
          <div>
            <button className="btn ghost" onClick={() => setSeed(randomSeed())}>
              <Play size={16} /> Simular otro día
            </button>
          </div>
        </div>
      )}
      {tab === 'a' && (
        <div className="grid g2">
          <Panel title="Pareto de motivos de llamada">
            <BarChart
              categories={REASONS.map((r) => r.name)}
              series={[{ name: '% de llamadas', color: 'var(--s1)', values: REASONS.map((r) => r.share * 100) }]}
              line={{ name: '% acumulado', color: 'var(--ink)', values: REASONS.map((_, i) => REASONS.slice(0, i + 1).reduce((s, r) => s + r.share, 0) * 100) }}
              yMax={100}
              yFormat={(v) => `${fmt(v, 0)} %`}
              height={280}
            />
            <p className="small mt">Además, el 15 % de las llamadas son repetidas: el cliente vuelve a llamar porque su caso no se resolvió la primera vez.</p>
            <p className="small">
              <strong>¿Qué conclusión es correcta?</strong>
            </p>
            <div className="option-list">
              {[
                { id: 'a', t: 'Hay que contratar más agentes para todo el día: la demanda es la que es.', good: false },
                { id: 'b', t: 'Parte de la demanda es evitable (consultas de estado, duplicados, repetidas): reducirla es más barato que atenderla.', good: true },
                { id: 'c', t: 'Los reclamos de calidad son la causa principal porque son los más graves.', good: false },
              ].map((o) => (
                <button key={o.id} className={`option ${pareto === o.id ? (o.good ? 'picked-good' : 'picked-bad') : ''}`} onClick={() => setPareto(o.id)}>
                  {o.t}
                </button>
              ))}
            </div>
            {pareto && (
              <Feedback tone={pareto === 'b' ? 'good' : 'bad'}>
                {pareto === 'b'
                  ? 'Correcto. La demanda de falla (failure demand) es trabajo que el propio sistema genera.'
                  : 'Revisa el Pareto: los dos primeros motivos y las repetidas son demanda que el cliente no necesitaría hacer si el proceso funcionara.'}
              </Feedback>
            )}
          </Panel>
          <Panel title="Carga ofrecida vs. agentes disponibles por hora">
            <BarChart
              categories={HOURS.map((h) => `${h}:00`)}
              series={[{ name: 'Carga (erlangs)', color: 'var(--s1)', values: BASE_CALLS.map((c) => (c * AHT0) / 3600) }]}
              refs={[{ axis: 'y', value: CURRENT_AGENTS, label: `${CURRENT_AGENTS} agentes` }]}
              highlight={(i) => (BASE_CALLS[i] * AHT0) / 3600 >= CURRENT_AGENTS * 0.9}
              yFormat={(v) => fmt(v, 1)}
              height={280}
            />
            <p className="small mt">
              Cuando la carga se acerca o supera el número de agentes, la cola crece sin límite. Con dotación plana, las horas pico (10–11 y 14–15) colapsan mientras que a las 8 y a las 17 sobra
              gente.
            </p>
          </Panel>
        </div>
      )}
      {tab === 'i' && (
        <div className="side-layout wide">
          <div className="stack">
            <Panel title="Mejoras de proceso (costo diario en miles de $)">
              <div className="stack">
                {IMPROVEMENTS.map((m) => (
                  <label key={m.id} className="row small" style={{ gap: 8, alignItems: 'flex-start' }}>
                    <input
                      type="checkbox"
                      checked={sel.includes(m.id)}
                      onChange={(e) => {
                        setSel(e.target.checked ? [...sel, m.id] : sel.filter((x) => x !== m.id))
                        setPlan(null)
                        setSim(null)
                      }}
                    />
                    <span>
                      <strong>{m.name}</strong> · {m.cost}
                      <div className="muted">{m.detail}</div>
                    </span>
                  </label>
                ))}
              </div>
            </Panel>
            <div className="kpis">
              <Kpi label="TMO" value={`${sc.aht} s`} />
              <Kpi
                label="Llamadas/día"
                value={fmt(
                  sc.calls.reduce((a, b) => a + b, 0),
                  0,
                )}
              />
              <Kpi label="Horas-agente" value={agentHours} />
              <Kpi label="Costo diario" value={`${fmt(cost, 0)} mil $`} sub={`agentes ${agentHours * AGENT_COST} + mejoras ${sc.fixed}`} />
            </div>
          </div>
          <div className="stack">
            <Panel
              title="Dotación por hora y nivel de servicio (Erlang C)"
              actions={
                <button
                  className="btn ghost sm"
                  onClick={() => {
                    setAgents(sc.calls.map((c) => minAgents(c, sc.aht)))
                    setPlan(null)
                    setSim(null)
                  }}
                >
                  <Wand2 size={14} /> Mínimo por hora para 80/60
                </button>
              }
            >
              <div className="scroll-x">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Hora</th>
                      <th className="num">Llamadas</th>
                      <th className="num">Erlangs</th>
                      <th>Agentes</th>
                      <th className="num">Ocupación</th>
                      <th>Nivel de servicio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {HOURS.map((h, i) => (
                      <tr key={h}>
                        <td>{h}:00</td>
                        <td className="num">{fmt(sc.calls[i], 0)}</td>
                        <td className="num">{fmt((sc.calls[i] * sc.aht) / 3600, 2)}</td>
                        <td>
                          <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                            <button
                              className="btn icon sm ghost"
                              aria-label={`Quitar agente a las ${h}:00`}
                              onClick={() => {
                                setAgents(agents.map((a, k) => (k === i ? Math.max(1, a - 1) : a)))
                                setPlan(null)
                                setSim(null)
                              }}
                            >
                              <Minus size={14} />
                            </button>
                            <span className="num" style={{ minWidth: 22, textAlign: 'center', fontWeight: 700 }}>
                              {agents[i]}
                            </span>
                            <button
                              className="btn icon sm ghost"
                              aria-label={`Agregar agente a las ${h}:00`}
                              onClick={() => {
                                setAgents(agents.map((a, k) => (k === i ? a + 1 : a)))
                                setPlan(null)
                                setSim(null)
                              }}
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        </td>
                        <td className="num">{pct(occ[i], 0)}</td>
                        <td>
                          <StatusChip ok={sl[i] >= SL_TARGET} warn={sl[i] >= 0.6}>
                            {pct(sl[i], 0)}
                          </StatusChip>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
            <Panel>
              <div className="row between">
                <span className="small">{allOk ? 'Todas las franjas cumplen 80/60.' : `${sl.filter((s) => s < SL_TARGET).length} franja(s) no cumplen 80/60.`}</span>
                <div className="row">
                  <button className="btn ghost" onClick={() => setSim(simulateDay(sc.calls, sc.aht, agents, randomSeed()))}>
                    <Play size={16} /> Validar con simulación
                  </button>
                  <button className="btn" onClick={evaluate}>
                    Evaluar plan
                  </button>
                </div>
              </div>
              {sim && (
                <div className="kpis mt">
                  <Kpi
                    label="NS simulado (día)"
                    value={pct((sim.served - sim.late) / (sim.served + sim.aband))}
                    tone={(sim.served - sim.late) / (sim.served + sim.aband) >= SL_TARGET ? 'good' : 'bad'}
                  />
                  <Kpi label="Abandono simulado" value={pct(sim.aband / (sim.served + sim.aband))} tone={sim.aband / (sim.served + sim.aband) < 0.05 ? 'good' : 'bad'} />
                  <Kpi label="Franja peor" value={pct(Math.min(...sim.slByHour), 0)} />
                </div>
              )}
              {sim && <p className="small muted mt">La simulación incluye abandono (paciencia media 120 s), por eso puede diferir un poco de Erlang C, que supone que nadie cuelga.</p>}
            </Panel>
            {plan !== null && (
              <ScoreCard score={plan} detail={`${sl.filter((s) => s >= SL_TARGET).length}/10 franjas cumplen · costo ${fmt(cost, 0)} mil $ vs. mejor plan posible ${fmt(BEST, 0)} mil $`} />
            )}
            {plan !== null && cost > BEST * 1.05 && allOk && (
              <Feedback tone="info">
                Hay un plan más barato. Pista: compara cuánto cuesta cada mejora con cuántas horas-agente ahorra. El mensaje de espera no reduce ni la demanda ni el tiempo de atención.
              </Feedback>
            )}
          </div>
        </div>
      )}
      {tab === 'c' && (
        <div className="grid g2">
          <Panel title="Gráfico p: proporción diaria de llamadas contestadas después de 60 s">
            <XYChart
              series={[
                {
                  name: 'p diaria',
                  color: 'var(--s1)',
                  type: 'line',
                  showPoints: true,
                  points: pchart.days.map((d) => ({ x: d.d, y: d.p, label: `Día ${d.d}: ${d.x}/${d.n}` })),
                  pointColor: (p) => {
                    const d = pchart.days[p.x - 1]
                    const ucl = pchart.pbar + 3 * Math.sqrt((pchart.pbar * (1 - pchart.pbar)) / d.n)
                    return d.p > ucl ? 'var(--bad)' : undefined
                  },
                },
                { name: 'LCS', color: 'var(--bad)', type: 'step', dashed: true, points: pchart.days.map((d) => ({ x: d.d, y: pchart.pbar + 3 * Math.sqrt((pchart.pbar * (1 - pchart.pbar)) / d.n) })) },
                {
                  name: 'p̄',
                  color: 'var(--ink-3)',
                  type: 'line',
                  points: [
                    { x: 1, y: pchart.pbar },
                    { x: 25, y: pchart.pbar },
                  ],
                },
                {
                  name: 'LCI',
                  color: 'var(--bad)',
                  type: 'step',
                  dashed: true,
                  points: pchart.days.map((d) => ({ x: d.d, y: Math.max(0, pchart.pbar - 3 * Math.sqrt((pchart.pbar * (1 - pchart.pbar)) / d.n)) })),
                },
              ]}
              xLabel="Día"
              yLabel="Proporción"
              yFormat={(v) => pct(v, 0)}
              xFormat={(v) => fmt(v, 0)}
              height={300}
            />
            <Formula>LC = p̄ ± 3·√(p̄(1 − p̄)/nᵢ)</Formula>
            <p className="small">Los límites cambian cada día porque el número de llamadas nᵢ cambia.</p>
          </Panel>
          <Panel title="Preguntas de control">
            <Quiz
              questions={[
                {
                  q: 'El día 18 la proporción sale del límite superior. ¿Qué haces?',
                  options: [
                    'Recalcular los límites incluyéndolo',
                    'Investigar la causa especial de ese día (sistema caído, ausentismo, campaña)',
                    'Ignorarlo: es un solo día',
                    'Contratar más agentes para siempre',
                  ],
                  answer: 1,
                  why: 'Un punto fuera de control indica una causa asignable. Se investiga y se corrige; no se ajusta el sistema completo por un evento puntual.',
                },
                {
                  q: '¿Por qué se usa un gráfico p y no uno X̄-R?',
                  options: [
                    'Porque el dato es una proporción de unidades defectuosas (atributo)',
                    'Porque hay muchos datos',
                    'Porque la espera es normal',
                    'Porque el gráfico p es más sensible siempre',
                  ],
                  answer: 0,
                  why: 'Cada llamada se clasifica como «a tiempo» o «tarde»: es un dato de atributo binomial.',
                },
                {
                  q: '¿Qué elemento NO debe faltar en el plan de control del call center?',
                  options: ['El pronóstico de llamadas por hora y la regla de dotación', 'El color del uniforme', 'La música de espera', 'Un bono único'],
                  answer: 0,
                  why: 'Si la demanda cambia (temporada, campañas), la dotación debe recalcularse con la misma regla Erlang C.',
                },
              ]}
              onDone={(q) => {
                if (plan !== null) submit(plan * 0.8 + q * 0.2)
              }}
            />
            {plan === null && <p className="small muted mt">Evalúa tu plan en «Mejorar» para que estas respuestas cuenten en el puntaje (20 %).</p>}
          </Panel>
        </div>
      )}
    </>
  )
}
