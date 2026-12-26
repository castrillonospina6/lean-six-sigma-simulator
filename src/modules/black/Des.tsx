import { useState } from 'react'
import { Minus, Play, Plus, Save } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Seg, Slider, StatusChip, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { BarChart, XYChart } from '../../engines/charts/Charts'
import { mmc, runDes, type DesModel } from '../../engines/des/des'
import { randomSeed, type Dist } from '../../lib/random'
import { mean, sd, tInv } from '../../lib/stats'
import { fmt, fmtFixed, pct } from '../../lib/format'

interface St {
  id: string
  name: string
  service: Dist
  cost: number
  x: number
}
const STATIONS: St[] = [
  { id: 'rec', name: 'Recepción', service: { kind: 'exp', mean: 3 }, cost: 20, x: 0 },
  { id: 'insp', name: 'Inspección', service: { kind: 'tri', min: 5, mode: 7, max: 10 }, cost: 35, x: 1 },
  { id: 'rep', name: 'Reproceso', service: { kind: 'exp', mean: 12 }, cost: 40, x: 1 },
  { id: 'emp', name: 'Empaque', service: { kind: 'normal', mean: 3.5, sd: 0.5 }, cost: 18, x: 2 },
]
const P_REWORK = 0.15
const ARR_MEAN = 4
const HORIZON = 540
const WARMUP = 60
const TARGET = 30
type Servers = Record<string, number>

const distLabel = (d: Dist) =>
  d.kind === 'exp'
    ? `Exponencial(media ${d.mean})`
    : d.kind === 'tri'
      ? `Triangular(${d.min}, ${d.mode}, ${d.max})`
      : d.kind === 'normal'
        ? `Normal(${d.mean}; ${d.sd})`
        : d.kind === 'const'
          ? `Constante ${d.value}`
          : `Uniforme(${d.min}, ${d.max})`

function buildModel(s: Servers): DesModel {
  return {
    stations: [
      { id: 'rec', name: 'Recepción', servers: s.rec, service: STATIONS[0].service, routes: [{ to: 'insp', p: 1 }] },
      {
        id: 'insp',
        name: 'Inspección',
        servers: s.insp,
        service: STATIONS[1].service,
        routes: [
          { to: 'rep', p: P_REWORK },
          { to: 'emp', p: 1 - P_REWORK },
        ],
      },
      { id: 'rep', name: 'Reproceso', servers: s.rep, service: STATIONS[2].service, routes: [{ to: 'insp', p: 1 }] },
      { id: 'emp', name: 'Empaque', servers: s.emp, service: STATIONS[3].service, routes: [] },
    ],
    arrivals: [{ to: 'rec', inter: { kind: 'exp', mean: ARR_MEAN } }],
    horizon: HORIZON,
    warmup: WARMUP,
  }
}
interface RepSet {
  servers: Servers
  times: number[]
  thr: number[]
  util: Record<string, number[]>
  wait: Record<string, number[]>
  first: ReturnType<typeof runDes>
}
function replicate(s: Servers, n: number, baseSeed: number): RepSet {
  const times: number[] = []
  const thr: number[] = []
  const util: Record<string, number[]> = {}
  const wait: Record<string, number[]> = {}
  let first: ReturnType<typeof runDes> | null = null
  for (let i = 0; i < n; i++) {
    const r = runDes(buildModel(s), baseSeed + i * 7919)
    if (!first) first = r
    times.push(r.avgSystemTime)
    thr.push(r.throughput * 60)
    r.stations.forEach((st) => {
      ;(util[st.id] ??= []).push(st.util)
      ;(wait[st.id] ??= []).push(st.avgWait)
    })
  }
  return { servers: s, times, thr, util, wait, first: first! }
}
function ci(x: number[]) {
  const m = mean(x)
  const h = x.length > 1 ? tInv(0.975, x.length - 1) * (sd(x) / Math.sqrt(x.length)) : NaN
  return { m, lo: m - h, hi: m + h, h }
}
const costOf = (s: Servers) => STATIONS.reduce((c, st) => c + st.cost * s[st.id], 0)

function Network({ servers, util }: { servers: Servers; util?: Record<string, number> }) {
  const box = (id: string, x: number, y: number) => {
    const st = STATIONS.find((s) => s.id === id)!
    const u = util?.[id]
    const tone = u === undefined ? 'var(--sheet)' : u > 0.9 ? 'var(--bad-soft)' : u > 0.75 ? 'var(--warn-soft)' : 'var(--good-soft)'
    return (
      <g transform={`translate(${x},${y})`}>
        <rect width={130} height={62} rx={6} fill={tone} stroke="var(--ink)" strokeWidth={1.5} />
        <text x={65} y={20} textAnchor="middle" fontWeight={700} fontSize={13}>
          {st.name}
        </text>
        <text x={65} y={37} textAnchor="middle" fontSize={11}>
          {servers[id]} servidor{servers[id] > 1 ? 'es' : ''}
        </text>
        {u !== undefined && (
          <text x={65} y={53} textAnchor="middle" fontSize={11} className="num">
            ρ = {pct(u, 0)}
          </text>
        )}
      </g>
    )
  }
  return (
    <svg viewBox="0 0 640 190" width="100%" role="img" aria-label="Red de colas: recepción, inspección con reproceso, empaque">
      <defs>
        <marker id="desArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="var(--ink)" />
        </marker>
      </defs>
      <text x={4} y={44} fontSize={11}>
        Llegadas
      </text>
      <text x={4} y={58} fontSize={11}>
        exp(4 min)
      </text>
      <line x1={62} y1={50} x2={92} y2={50} stroke="var(--ink)" markerEnd="url(#desArr)" />
      {box('rec', 94, 19)}
      <line x1={224} y1={50} x2={264} y2={50} stroke="var(--ink)" markerEnd="url(#desArr)" />
      {box('insp', 266, 19)}
      <line x1={396} y1={50} x2={436} y2={50} stroke="var(--ink)" markerEnd="url(#desArr)" />
      <text x={400} y={42} fontSize={10}>
        85 %
      </text>
      {box('emp', 438, 19)}
      <line x1={568} y1={50} x2={600} y2={50} stroke="var(--ink)" markerEnd="url(#desArr)" />
      <text x={604} y={54} fontSize={11}>
        Sale
      </text>
      {box('rep', 266, 118)}
      <path d="M311,81 L311,116" stroke="var(--ink)" markerEnd="url(#desArr)" fill="none" />
      <text x={280} y={102} fontSize={10}>
        15 %
      </text>
      <path d="M351,118 L351,83" stroke="var(--ink)" markerEnd="url(#desArr)" fill="none" />
    </svg>
  )
}

function MmcLab() {
  const [lam, setLam] = useState(10)
  const [mu, setMu] = useState(4)
  const [c, setC] = useState(3)
  const [kind, setKind] = useState<'exp' | 'normal' | 'const'>('exp')
  const [res, setRes] = useState<{ wq: number; lo: number; hi: number; util: number } | null>(null)
  const th = mmc(lam / 60, mu / 60, c)
  const run = () => {
    const svcMean = 60 / mu
    const service: Dist = kind === 'exp' ? { kind: 'exp', mean: svcMean } : kind === 'normal' ? { kind: 'normal', mean: svcMean, sd: svcMean * 0.4 } : { kind: 'const', value: svcMean }
    const wq: number[] = []
    const ut: number[] = []
    const seed = randomSeed()
    for (let i = 0; i < 20; i++) {
      const r = runDes(
        { stations: [{ id: 's', name: 'S', servers: c, service, routes: [] }], arrivals: [{ to: 's', inter: { kind: 'exp', mean: 60 / lam } }], horizon: 2000, warmup: 200 },
        seed + i * 31,
      )
      wq.push(r.stations[0].avgWait)
      ut.push(r.stations[0].util)
    }
    const k = ci(wq)
    setRes({ wq: k.m, lo: k.lo, hi: k.hi, util: mean(ut) })
  }
  return (
    <div className="side-layout">
      <Panel title="Una estación, c servidores">
        <Slider
          label="Llegadas λ (por hora)"
          value={lam}
          min={1}
          max={30}
          step={0.5}
          onChange={(v) => {
            setLam(v)
            setRes(null)
          }}
          digits={1}
        />
        <Slider
          label="Tasa de servicio μ por servidor (por hora)"
          value={mu}
          min={1}
          max={20}
          step={0.5}
          onChange={(v) => {
            setMu(v)
            setRes(null)
          }}
          digits={1}
        />
        <Slider
          label="Servidores c"
          value={c}
          min={1}
          max={10}
          onChange={(v) => {
            setC(v)
            setRes(null)
          }}
          digits={0}
        />
        <p className="small mt">Distribución del tiempo de servicio:</p>
        <Seg
          value={kind}
          onChange={(v) => {
            setKind(v)
            setRes(null)
          }}
          options={[
            { value: 'exp', label: 'Exponencial (CV = 1)' },
            { value: 'normal', label: 'Normal (CV = 0,4)' },
            { value: 'const', label: 'Constante (CV = 0)' },
          ]}
        />
        <button className="btn mt" onClick={run} disabled={th.rho >= 1}>
          <Play size={16} /> Simular 20 réplicas
        </button>
      </Panel>
      <div className="stack">
        <div className="kpis">
          <Kpi label="Utilización ρ = λ/(cμ)" value={pct(th.rho, 1)} tone={th.rho >= 1 ? 'bad' : th.rho > 0.85 ? 'warn' : 'good'} />
          <Kpi label="P(esperar) Erlang C" value={th.rho < 1 ? pct(th.pw, 1) : '—'} />
          <Kpi label="Wq teórico M/M/c" value={th.rho < 1 ? `${fmt(th.wq * 1, 2)} min` : '∞'} />
          <Kpi label="Lq teórico" value={th.rho < 1 ? fmt(th.lq, 2) : '∞'} />
        </div>
        {th.rho >= 1 && <Feedback tone="bad">Con ρ ≥ 1 la cola crece sin límite: no existe estado estable.</Feedback>}
        {res && (
          <Panel title="Simulación vs. teoría">
            <div className="kpis">
              <Kpi label="Wq simulado" value={`${fmt(res.wq, 2)} min`} sub={`IC 95 %: ${fmt(res.lo, 2)} – ${fmt(res.hi, 2)}`} />
              <Kpi label="Utilización simulada" value={pct(res.util, 1)} />
            </div>
            <Feedback tone="info">
              {kind === 'exp'
                ? th.wq >= res.lo && th.wq <= res.hi
                  ? 'El intervalo de la simulación contiene el valor teórico: el modelo M/M/c es válido aquí.'
                  : 'Con pocas réplicas el intervalo puede no cubrir el valor teórico; repite la simulación o aumenta el horizonte.'
                : `Con menos variabilidad en el servicio la espera baja respecto de M/M/c (${fmt(th.wq, 2)} min). Aproximación de Kingman/Allen-Cunneen: Wq ≈ Wq(M/M/c) · (CVa² + CVs²)/2.`}
            </Feedback>
          </Panel>
        )}
        <Panel title="Fórmulas">
          <Formula>ρ = λ/(cμ) · Wq = C(c, λ/μ) / (cμ − λ) · Lq = λ·Wq · W = Wq + 1/μ</Formula>
          <p className="small">La ley de Little (L = λW) se cumple en cualquier sistema estable, sin importar las distribuciones.</p>
        </Panel>
      </div>
    </div>
  )
}

export default function Des() {
  const [tab, setTab] = useState<'reto' | 'lab'>('reto')
  const [servers, setServers] = useState<Servers>({ rec: 1, insp: 2, rep: 1, emp: 1 })
  const [reps, setReps] = useState(10)
  const [res, setRes] = useState<RepSet | null>(null)
  const [saved, setSaved] = useState<{ A?: RepSet; B?: RepSet }>({})
  const [score, setScore] = useState<number | null>(null)
  const [seedBase, setSeedBase] = useState(() => randomSeed())
  const { submit } = useScore()

  const flows = { rec: 1 / ARR_MEAN, insp: 1 / ARR_MEAN / (1 - P_REWORK), rep: P_REWORK / ARR_MEAN / (1 - P_REWORK), emp: 1 / ARR_MEAN }
  const means: Record<string, number> = { rec: 3, insp: (5 + 7 + 10) / 3, rep: 12, emp: 3.5 }
  const roughUtil = Object.fromEntries(STATIONS.map((s) => [s.id, (flows[s.id as keyof typeof flows] * means[s.id]) / servers[s.id]]))
  const stable = Object.values(roughUtil).every((u) => u < 1)

  const run = () => {
    const r = replicate(servers, reps, seedBase)
    setRes(r)
    setScore(null)
  }
  const k = res ? ci(res.times) : null
  const change = (id: string, d: number) => {
    setServers({ ...servers, [id]: Math.max(1, Math.min(6, servers[id] + d)) })
    setRes(null)
  }

  const evaluate = () => {
    if (!res || !k) return
    // mejor configuración factible (CRN, 15 réplicas)
    const seed = 424242
    let bestCost = Infinity
    for (const rec of [1, 2])
      for (const insp of [3, 4, 5])
        for (const rep of [1, 2])
          for (const emp of [1, 2, 3]) {
            const s = { rec, insp, rep, emp }
            const c = costOf(s)
            if (c >= bestCost) continue
            const r = replicate(s, 15, seed)
            if (ci(r.times).hi <= TARGET) bestCost = c
          }
    const feasible = k.hi <= TARGET
    const precise = res.times.length >= 10
    const sc = (feasible ? 60 * Math.min(1, bestCost / costOf(servers)) + 25 : k.m <= TARGET ? 25 : 0) + (precise ? 15 : 5)
    setScore(sc)
    submit(sc)
  }

  const diff = saved.A && saved.B && saved.A.times.length === saved.B.times.length ? ci(saved.A.times.map((t, i) => t - saved.B!.times[i])) : null

  return (
    <>
      <Theory>
        <h4>Simulación de eventos discretos</h4>
        <p>
          El reloj salta de evento en evento (llegada, fin de servicio, abandono). Sirve cuando hay variabilidad, ruteo y recursos compartidos que las fórmulas cerradas no capturan, como el reproceso
          que vuelve a inspección.
        </p>
        <h4>Buenas prácticas</h4>
        <ul>
          <li>Periodo de calentamiento: se descartan los primeros {WARMUP} min para no medir el sistema vacío.</li>
          <li>Réplicas independientes: una sola corrida es una anécdota. Con n réplicas se construye un intervalo de confianza.</li>
          <li>Números aleatorios comunes: comparar escenarios con las mismas semillas reduce la varianza de la diferencia.</li>
        </ul>
        <Formula>IC 95 % = x̄ ± t(0,975; n−1) · s/√n</Formula>
        <h4>Reto</h4>
        <p>
          Área de inspección final: llegan lotes cada 4 min en promedio (exponencial). El 15 % vuelve a inspección tras reproceso. Logra un tiempo medio en el sistema ≤ {TARGET} min, con el{' '}
          <strong>límite superior del IC 95 %</strong> por debajo de la meta, al menor costo por turno. Turno de {HORIZON - WARMUP} min medidos.
        </p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'reto', label: 'Red de colas: reto' },
          { id: 'lab', label: 'Laboratorio M/M/c' },
        ]}
      />
      {tab === 'lab' && <MmcLab />}
      {tab === 'reto' && (
        <div className="stack">
          <Panel>
            <Network servers={servers} util={res ? Object.fromEntries(Object.entries(res.util).map(([kk, v]) => [kk, mean(v)])) : undefined} />
          </Panel>
          <div className="side-layout">
            <div className="stack">
              <Panel title="Recursos (costo por servidor y turno, miles de $)">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Estación</th>
                      <th>Servicio (min)</th>
                      <th>Servidores</th>
                      <th className="num">ρ aprox.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {STATIONS.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <strong>{s.name}</strong>
                          <div className="small muted">{s.cost} por servidor</div>
                        </td>
                        <td className="small">{distLabel(s.service)}</td>
                        <td>
                          <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                            <button className="btn icon sm ghost" aria-label={`Quitar servidor en ${s.name}`} onClick={() => change(s.id, -1)}>
                              <Minus size={14} />
                            </button>
                            <span className="num" style={{ minWidth: 18, textAlign: 'center', fontWeight: 700 }}>
                              {servers[s.id]}
                            </span>
                            <button className="btn icon sm ghost" aria-label={`Agregar servidor en ${s.name}`} onClick={() => change(s.id, 1)}>
                              <Plus size={14} />
                            </button>
                          </div>
                        </td>
                        <td className="num">
                          <StatusChip ok={roughUtil[s.id] < 0.85} warn={roughUtil[s.id] < 1}>
                            {pct(roughUtil[s.id], 0)}
                          </StatusChip>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="small mt">
                  Costo del turno: <strong>{costOf(servers)} mil $</strong>. La ρ aproximada usa los flujos de equilibrio: inspección recibe λ/(1 − 0,15) por el reproceso.
                </p>
              </Panel>
              <Panel title="Corrida">
                <Slider label="Réplicas" value={reps} min={3} max={30} onChange={setReps} digits={0} />
                <div className="row mt">
                  <button className="btn" onClick={run}>
                    <Play size={16} /> Simular
                  </button>
                  <button
                    className="btn ghost sm"
                    onClick={() => {
                      setSeedBase(randomSeed())
                      setRes(null)
                    }}
                    title="Usar otra secuencia de números aleatorios"
                  >
                    Nuevas semillas
                  </button>
                  {res && (
                    <>
                      <button className="btn ghost sm" onClick={() => setSaved({ ...saved, A: res })}>
                        <Save size={14} /> Guardar como A
                      </button>
                      <button className="btn ghost sm" onClick={() => setSaved({ ...saved, B: res })}>
                        <Save size={14} /> Guardar como B
                      </button>
                    </>
                  )}
                </div>
                {!stable && <Feedback tone="warn">Alguna estación tiene ρ ≥ 100 %: su cola crecerá durante todo el turno.</Feedback>}
              </Panel>
            </div>
            <div className="stack">
              {!res && <Feedback tone="info">Ajusta los servidores y simula. Observa qué estación se satura y cómo cambia el intervalo de confianza con más réplicas.</Feedback>}
              {res && k && (
                <>
                  <div className="kpis">
                    <Kpi
                      label="Tiempo medio en sistema"
                      value={`${fmt(k.m, 1)} min`}
                      sub={`IC 95 %: ${fmt(k.lo, 1)} – ${fmt(k.hi, 1)}`}
                      tone={k.hi <= TARGET ? 'good' : k.m <= TARGET ? 'warn' : 'bad'}
                    />
                    <Kpi label="Semiancho del IC" value={`± ${fmt(k.h, 2)} min`} />
                    <Kpi label="Throughput" value={`${fmt(mean(res.thr), 1)} lotes/h`} />
                    <Kpi label="Costo" value={`${costOf(servers)} mil $`} />
                  </div>
                  <div className="grid g2">
                    <Panel>
                      <BarChart
                        title="Espera media en cola por estación (min)"
                        categories={STATIONS.map((s) => s.name)}
                        series={[{ name: 'Espera', color: 'var(--s1)', values: STATIONS.map((s) => mean(res.wait[s.id])) }]}
                        yFormat={(v) => fmt(v, 1)}
                        height={240}
                      />
                    </Panel>
                    <Panel>
                      <XYChart
                        title="Tiempo en sistema por réplica"
                        series={[{ name: 'Réplica', color: 'var(--s1)', type: 'scatter', points: res.times.map((t, i) => ({ x: i + 1, y: t })) }]}
                        refs={[{ axis: 'y', value: TARGET, label: 'meta', color: 'var(--bad)', dashed: true }]}
                        bands={[{ axis: 'y', from: k.lo, to: k.hi, color: 'rgba(37,125,224,0.14)' }]}
                        xLabel="Réplica"
                        yLabel="min"
                        legend={false}
                        xFormat={(v) => fmt(v, 0)}
                        yFormat={(v) => fmt(v, 0)}
                        height={240}
                        zeroY
                      />
                    </Panel>
                  </div>
                  <Panel>
                    <XYChart
                      title="Lotes en cada estación durante la primera réplica"
                      series={STATIONS.map((s, i) => ({ name: s.name, color: `var(--s${i + 1})`, type: 'line' as const, points: res.first.series.map((p) => ({ x: p.t, y: p.q[s.id] })) }))}
                      xLabel="min"
                      yLabel="Lotes"
                      xFormat={(v) => fmt(v, 0)}
                      yFormat={(v) => fmt(v, 0)}
                      height={240}
                    />
                  </Panel>
                  <Panel>
                    <div className="row between">
                      <span className="small">Evalúa con al menos 10 réplicas para una estimación confiable.</span>
                      <button className="btn" onClick={evaluate}>
                        Entregar configuración
                      </button>
                    </div>
                  </Panel>
                </>
              )}
              {(saved.A || saved.B) && (
                <Panel title="Comparación de escenarios (números aleatorios comunes si ambos usan las mismas réplicas)">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Escenario</th>
                        <th>Servidores (R/I/Rp/E)</th>
                        <th className="num">Costo</th>
                        <th className="num">Tiempo medio</th>
                        <th className="num">IC 95 %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(['A', 'B'] as const).map((key) => {
                        const r = saved[key]
                        if (!r) return null
                        const kk = ci(r.times)
                        return (
                          <tr key={key}>
                            <td>{key}</td>
                            <td>
                              {r.servers.rec}/{r.servers.insp}/{r.servers.rep}/{r.servers.emp}
                            </td>
                            <td className="num">{costOf(r.servers)}</td>
                            <td className="num">{fmt(kk.m, 2)}</td>
                            <td className="num">
                              {fmt(kk.lo, 2)} – {fmt(kk.hi, 2)}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                  {diff && (
                    <p className="small mt">
                      Diferencia A − B: {fmt(diff.m, 2)} min, IC 95 % [{fmt(diff.lo, 2)}; {fmt(diff.hi, 2)}].{' '}
                      {diff.lo > 0 || diff.hi < 0 ? <strong>La diferencia es estadísticamente significativa.</strong> : 'El intervalo incluye 0: no hay evidencia de diferencia.'}
                    </p>
                  )}
                </Panel>
              )}
              {score !== null && k && (
                <ScoreCard score={score} detail={`Límite superior del IC ${fmtFixed(k.hi, 1)} min (meta ${TARGET}) · costo ${costOf(servers)} mil $ · ${res?.times.length} réplicas`} />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
