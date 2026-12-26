import { useMemo, useState } from 'react'
import { Play, Send } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Seg, Slider, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { XYChart } from '../../engines/charts/Charts'
import { makeRng, normal } from '../../lib/random'
import { normCdf, normInv, normPdf } from '../../lib/stats'
import { fmt, fmtFixed, pct } from '../../lib/format'

/* Caso: resina ABS, consumo diario incierto, proveedor con tiempo de entrega variable */
const MU_D = 180
const SD_D = 45
const LT_MIN = 5
const LT_MAX = 7
const S_ORDER = 250
const H_DAY = 0.02
const DAYS = 360
const REPS = 5
const FILL_TARGET = 0.95

type Policy = 'QR' | 'RS' | 'sS'
interface Pol {
  kind: Policy
  a: number // Q | T | s
  b: number // R | S | S
}
interface SimOut {
  fill: number
  cycleSL: number
  avgInv: number
  orders: number
  cost: number
  trace: { t: number; oh: number; ip: number }[]
  orderDays: number[]
}
function simulate(p: Pol, seed: number, keepTrace = false): SimOut {
  const rng = makeRng(seed)
  let oh = 1500
  let bo = 0
  const pipe: { day: number; q: number }[] = []
  let demand = 0
  let filled = 0
  let invSum = 0
  let orders = 0
  let cycles = 0
  let stockCycles = 0
  let hadStockout = false
  const trace: SimOut['trace'] = []
  const orderDays: number[] = []
  const onOrder = () => pipe.reduce((s, o) => s + o.q, 0)
  const place = (t: number, q: number) => {
    if (q <= 0) return
    const lt = LT_MIN + Math.floor(rng() * (LT_MAX - LT_MIN + 1))
    pipe.push({ day: t + lt, q })
    orders++
    if (keepTrace) orderDays.push(t)
    cycles++
    if (hadStockout) stockCycles++
    hadStockout = false
  }
  for (let t = 0; t < DAYS; t++) {
    for (let i = pipe.length - 1; i >= 0; i--)
      if (pipe[i].day <= t) {
        oh += pipe[i].q
        pipe.splice(i, 1)
      }
    if (bo > 0 && oh > 0) {
      const x = Math.min(bo, oh)
      bo -= x
      oh -= x
    }
    const d = Math.max(0, Math.round(normal(rng, MU_D, SD_D)))
    demand += d
    const fromStock = Math.min(d, oh)
    filled += fromStock
    oh -= fromStock
    if (d > fromStock) {
      bo += d - fromStock
      hadStockout = true
    }
    const ip = oh - bo + onOrder()
    if (p.kind === 'QR') {
      let pos = ip
      while (pos <= p.b) {
        place(t, p.a)
        pos += p.a
      }
    } else if (p.kind === 'sS') {
      if (ip <= p.a) place(t, p.b - ip)
    } else if (t % Math.max(1, Math.round(p.a)) === 0) place(t, p.b - ip)
    invSum += oh
    if (keepTrace) trace.push({ t, oh: oh - bo, ip: oh - bo + onOrder() })
  }
  const avgInv = invSum / DAYS
  return { fill: filled / demand, cycleSL: cycles ? 1 - stockCycles / cycles : 1, avgInv, orders, cost: orders * S_ORDER + avgInv * H_DAY * DAYS, trace, orderDays }
}
function evalPolicy(p: Pol) {
  const runs = Array.from({ length: REPS }, (_, i) => simulate(p, 1000 + i * 77))
  const avg = (f: (r: SimOut) => number) => runs.reduce((s, r) => s + f(r), 0) / runs.length
  return { fill: avg((r) => r.fill), cycleSL: avg((r) => r.cycleSL), avgInv: avg((r) => r.avgInv), orders: avg((r) => r.orders), cost: avg((r) => r.cost) }
}
const BEST = (() => {
  let best = Infinity
  for (let Q = 800; Q <= 4000; Q += 200)
    for (let R = 800; R <= 2000; R += 50) {
      const e = evalPolicy({ kind: 'QR', a: Q, b: R })
      if (e.fill >= FILL_TARGET) {
        best = Math.min(best, e.cost)
        break
      }
    }
  return best
})()

function EoqTab() {
  const [D, setD] = useState(65000)
  const [S, setS] = useState(250)
  const [H, setH] = useState(7.3)
  const [Q, setQ] = useState(1200)
  const eoq = Math.sqrt((2 * D * S) / H)
  const tc = (q: number) => (D / q) * S + (q / 2) * H
  const pts = Array.from({ length: 80 }, (_, i) => 200 + i * ((eoq * 3 - 200) / 79))
  return (
    <div className="side-layout">
      <Panel title="Parámetros (anuales)">
        <Slider label="Demanda anual D" value={D} min={10000} max={150000} step={1000} unit=" kg" digits={0} onChange={setD} />
        <Slider label="Costo por pedido S" value={S} min={20} max={1000} step={10} unit=" $" digits={0} onChange={setS} />
        <Slider label="Costo de mantener H" value={H} min={0.5} max={20} step={0.1} unit=" $/kg·año" digits={1} onChange={setH} />
        <Slider label="Tu tamaño de lote Q" value={Q} min={200} max={Math.round(eoq * 3)} step={10} unit=" kg" digits={0} onChange={setQ} />
        <Formula>EOQ = √(2DS/H) · CT(Q) = (D/Q)·S + (Q/2)·H</Formula>
      </Panel>
      <div className="stack">
        <div className="kpis">
          <Kpi label="EOQ" value={`${fmt(eoq, 0)} kg`} />
          <Kpi label="Costo con EOQ" value={`${fmt(tc(eoq), 0)} $/año`} />
          <Kpi
            label="Costo con tu Q"
            value={`${fmt(tc(Q), 0)} $/año`}
            tone={tc(Q) / tc(eoq) < 1.03 ? 'good' : tc(Q) / tc(eoq) < 1.15 ? 'warn' : 'bad'}
            sub={`${pct(tc(Q) / tc(eoq) - 1, 1)} sobre el mínimo`}
          />
          <Kpi label="Pedidos por año" value={fmt(D / Q, 1)} />
        </div>
        <Panel>
          <XYChart
            title="Costos anuales según el tamaño de lote"
            series={[
              { name: 'Costo de pedir', color: 'var(--s1)', type: 'line', points: pts.map((q) => ({ x: q, y: (D / q) * S })) },
              { name: 'Costo de mantener', color: 'var(--s2)', type: 'line', points: pts.map((q) => ({ x: q, y: (q / 2) * H })) },
              { name: 'Costo total', color: 'var(--ink)', type: 'line', width: 3, points: pts.map((q) => ({ x: q, y: tc(q) })) },
            ]}
            refs={[
              { axis: 'x', value: eoq, label: 'EOQ', dashed: true },
              { axis: 'x', value: Q, label: 'tu Q', color: 'var(--signal)' },
            ]}
            xLabel="Q (kg)"
            yLabel="$ por año"
            xFormat={(v) => fmt(v, 0)}
            yFormat={(v) => fmt(v, 0)}
            height={300}
            zeroY
          />
          <p className="small muted">
            La curva total es plana cerca del óptimo: desviarse ±20 % del EOQ sube el costo apenas un 2 %. Por eso redondear a tamaños prácticos (un camión, una tarima) casi no cuesta.
          </p>
        </Panel>
      </div>
    </div>
  )
}

function RopTab() {
  const [sl, setSl] = useState(0.95)
  const [ltSd, setLtSd] = useState(true)
  const L = (LT_MIN + LT_MAX) / 2
  const sdLt = ltSd ? Math.sqrt(((LT_MAX - LT_MIN + 1) ** 2 - 1) / 12) : 0
  const muDL = MU_D * L
  const sdDL = Math.sqrt(L * SD_D ** 2 + MU_D ** 2 * sdLt ** 2)
  const z = normInv(sl)
  const ss = z * sdDL
  const rop = muDL + ss
  const xs = Array.from({ length: 120 }, (_, i) => muDL - 4 * sdDL + (i * 8 * sdDL) / 119)
  return (
    <div className="side-layout">
      <Panel title="Punto de reorden con incertidumbre">
        <p className="small">
          Consumo diario: media {MU_D} kg, desviación {SD_D} kg. Tiempo de entrega del proveedor: entre {LT_MIN} y {LT_MAX} días.
        </p>
        <Slider label="Nivel de servicio por ciclo" value={sl} min={0.5} max={0.999} step={0.001} digits={3} onChange={setSl} />
        <label className="row small mt" style={{ gap: 8 }}>
          <input type="checkbox" checked={ltSd} onChange={(e) => setLtSd(e.target.checked)} /> Incluir la variabilidad del tiempo de entrega
        </label>
        <Formula>σ_DL = √(L·σ_d² + d̄²·σ_L²) · SS = z·σ_DL · ROP = d̄·L + SS</Formula>
      </Panel>
      <div className="stack">
        <div className="kpis">
          <Kpi label="z" value={fmtFixed(z, 2)} />
          <Kpi label="Demanda media en el LT" value={`${fmt(muDL, 0)} kg`} />
          <Kpi label="σ en el LT" value={`${fmt(sdDL, 0)} kg`} />
          <Kpi label="Inventario de seguridad" value={`${fmt(ss, 0)} kg`} />
          <Kpi label="Punto de reorden" value={`${fmt(rop, 0)} kg`} />
        </div>
        <Panel>
          <XYChart
            title="Demanda durante el tiempo de entrega"
            series={[
              { name: 'Densidad', color: 'var(--s1)', type: 'area', points: xs.map((x) => ({ x, y: normPdf(x, muDL, sdDL) })) },
              { name: 'Probabilidad de faltante', color: 'var(--bad)', type: 'area', points: xs.filter((x) => x >= rop).map((x) => ({ x, y: normPdf(x, muDL, sdDL) })) },
            ]}
            refs={[
              { axis: 'x', value: rop, label: 'ROP' },
              { axis: 'x', value: muDL, label: 'media', dashed: true },
            ]}
            xLabel="kg consumidos mientras llega el pedido"
            xFormat={(v) => fmt(v, 0)}
            yFormat={() => ''}
            height={280}
          />
          <p className="small">
            Probabilidad de agotarse en un ciclo: <strong>{pct(1 - normCdf(rop, muDL, sdDL), 1)}</strong>. Subir de 95 % a 99 % de servicio aumenta el inventario de seguridad en{' '}
            {pct(normInv(0.99) / normInv(0.95) - 1, 0)}.
          </p>
          {!ltSd && <Feedback tone="warn">Ignorar la variabilidad del proveedor subestima σ y deja la planta expuesta a faltantes.</Feedback>}
        </Panel>
      </div>
    </div>
  )
}

function SimTab() {
  const [pol, setPol] = useState<Pol>({ kind: 'QR', a: 1000, b: 900 })
  const [seedView, setSeedView] = useState(1000)
  const [res, setRes] = useState<ReturnType<typeof evalPolicy> | null>(null)
  const [done, setDone] = useState<number | null>(null)
  const { submit } = useScore()
  const trace = useMemo(() => simulate(pol, seedView, true), [pol, seedView])
  const setKind = (k: Policy) => {
    setPol(k === 'QR' ? { kind: k, a: 1000, b: 900 } : k === 'RS' ? { kind: k, a: 7, b: 2500 } : { kind: k, a: 900, b: 2500 })
    setRes(null)
    setDone(null)
  }
  const labels = pol.kind === 'QR' ? ['Cantidad a pedir Q', 'Punto de reorden R'] : pol.kind === 'RS' ? ['Periodo de revisión T (días)', 'Nivel máximo S'] : ['Punto de reorden s', 'Nivel máximo S']
  const deliver = () => {
    const e = evalPolicy(pol)
    setRes(e)
    const s = e.fill >= FILL_TARGET ? 50 + 50 * Math.min(1, BEST / e.cost) : Math.max(0, (e.fill / FILL_TARGET) * 40)
    setDone(s)
    submit(s)
  }
  return (
    <div className="side-layout">
      <div className="stack">
        <Panel title="Política de inventario">
          <Seg
            value={pol.kind}
            onChange={setKind}
            options={[
              { value: 'QR', label: '(Q, R) continua' },
              { value: 'RS', label: '(T, S) periódica' },
              { value: 'sS', label: '(s, S) continua' },
            ]}
          />
          <div className="mt">
            <Slider
              label={labels[0]}
              value={pol.a}
              min={pol.kind === 'RS' ? 1 : 200}
              max={pol.kind === 'RS' ? 30 : 5000}
              step={pol.kind === 'RS' ? 1 : 50}
              digits={0}
              onChange={(v) => {
                setPol({ ...pol, a: v })
                setRes(null)
              }}
            />
            <Slider
              label={labels[1]}
              value={pol.b}
              min={200}
              max={6000}
              step={50}
              digits={0}
              onChange={(v) => {
                setPol({ ...pol, b: v })
                setRes(null)
              }}
            />
          </div>
          <p className="small muted">
            Costo por pedido {S_ORDER} $ · mantener {H_DAY} $/kg·día · faltantes se atienden como pedidos pendientes. Meta: tasa de llenado ≥ 95 % al menor costo anual.
          </p>
          <div className="row mt">
            <button className="btn ghost" onClick={() => setSeedView(seedView + 1)}>
              <Play size={16} /> Otro año simulado
            </button>
            <button className="btn" onClick={deliver}>
              <Send size={16} /> Evaluar ({REPS} años)
            </button>
          </div>
        </Panel>
        {res && (
          <div className="kpis">
            <Kpi label="Tasa de llenado" value={pct(res.fill, 1)} tone={res.fill >= FILL_TARGET ? 'good' : 'bad'} />
            <Kpi label="Servicio por ciclo" value={pct(res.cycleSL, 0)} />
            <Kpi label="Inventario promedio" value={`${fmt(res.avgInv, 0)} kg`} />
            <Kpi label="Pedidos/año" value={fmt(res.orders, 0)} />
            <Kpi label="Costo anual" value={`${fmt(res.cost, 0)} $`} />
          </div>
        )}
        {done !== null && res && <ScoreCard score={done} detail={`Llenado ${pct(res.fill, 1)} · costo ${fmt(res.cost, 0)} $ vs. mejor (Q,R) ≈ ${fmt(BEST, 0)} $`} />}
      </div>
      <div className="stack">
        <div className="kpis">
          <Kpi label="Llenado (este año)" value={pct(trace.fill, 1)} tone={trace.fill >= FILL_TARGET ? 'good' : 'bad'} />
          <Kpi label="Inventario promedio" value={`${fmt(trace.avgInv, 0)} kg`} />
          <Kpi label="Pedidos" value={trace.orders} />
          <Kpi label="Costo" value={`${fmt(trace.cost, 0)} $`} />
        </div>
        <Panel>
          <XYChart
            title="Inventario neto y posición de inventario (primeros 120 días)"
            series={[
              { name: 'Inventario neto (negativo = pendientes)', color: 'var(--s1)', type: 'step', points: trace.trace.slice(0, 120).map((p) => ({ x: p.t, y: p.oh })) },
              { name: 'Posición (neto + en tránsito)', color: 'var(--s2)', type: 'step', dashed: true, points: trace.trace.slice(0, 120).map((p) => ({ x: p.t, y: p.ip })) },
            ]}
            refs={[
              { axis: 'y', value: 0 },
              ...(pol.kind !== 'RS' ? [{ axis: 'y' as const, value: pol.kind === 'QR' ? pol.b : pol.a, label: pol.kind === 'QR' ? 'R' : 's', color: 'var(--bad)', dashed: true }] : []),
            ]}
            xLabel="Día"
            yLabel="kg"
            xFormat={(v) => fmt(v, 0)}
            yFormat={(v) => fmt(v, 0)}
            height={320}
          />
        </Panel>
        <Feedback tone="info">La revisión periódica necesita más inventario de seguridad que la continua, porque debe cubrir el tiempo de entrega más el periodo de revisión (T + L).</Feedback>
      </div>
    </div>
  )
}

export default function Inventarios() {
  const [tab, setTab] = useState<'eoq' | 'rop' | 'sim'>('eoq')
  return (
    <>
      <Theory>
        <h4>Gestión de inventarios</h4>
        <p>El inventario amortigua la diferencia entre oferta y demanda, pero inmoviliza capital y esconde problemas. Las preguntas son siempre dos: cuánto pedir y cuándo pedir.</p>
        <ul>
          <li>Cuánto: EOQ equilibra el costo de pedir con el de mantener.</li>
          <li>Cuándo: el punto de reorden cubre la demanda durante el tiempo de entrega más un inventario de seguridad.</li>
          <li>Cómo revisar: continua (Q, R) o (s, S); periódica (T, S).</li>
        </ul>
        <p>Nivel de servicio por ciclo: probabilidad de no agotarse en un ciclo. Tasa de llenado: fracción de la demanda atendida de inmediato desde el inventario.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'eoq', label: 'Lote económico' },
          { id: 'rop', label: 'Punto de reorden' },
          { id: 'sim', label: 'Simulación de políticas: reto' },
        ]}
      />
      {tab === 'eoq' && <EoqTab />}
      {tab === 'rop' && <RopTab />}
      {tab === 'sim' && <SimTab />}
    </>
  )
}
