import { useMemo, useRef, useState } from 'react'
import { Play, RotateCcw, Send } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { BarChart, XYChart } from '../../engines/charts/Charts'
import { fmt } from '../../lib/format'

const ROLES = ['Minorista', 'Mayorista', 'Distribuidor', 'Fábrica']
const WEEKS = 36
const HOLD = 0.5
const BACK = 1
const customer = (t: number) => (t < 4 ? 4 : 8) // t = 0-indexed; semana 5 en adelante = 8

interface State {
  t: number
  inv: number[]
  back: number[]
  shipIn: number[][]
  orderIn: number[][] // orderIn[i] = pedidos que viajan hacia la etapa i (i ≥ 1)
  supplier: number[]
  expect: number[]
  onOrder: number[] // pedido acumulado − recibido acumulado (incluye lo que el proveedor te debe)
  hist: { orders: number[]; inv: number[]; back: number[]; demand: number[]; recv: number[] }[]
  lastIncoming: number[]
  lastRecv: number[]
}
function init(): State {
  return {
    t: 0,
    inv: [12, 12, 12, 12],
    back: [0, 0, 0, 0],
    shipIn: [
      [4, 4],
      [4, 4],
      [4, 4],
      [4, 4],
    ],
    orderIn: [[], [4, 4], [4, 4], [4, 4]],
    supplier: [4, 4],
    expect: [4, 4, 4, 4],
    onOrder: [16, 16, 16, 16],
    hist: [],
    lastIncoming: [4, 4, 4, 4],
    lastRecv: [4, 4, 4, 4],
  }
}
const supplyLine = (s: State, i: number) => s.onOrder[i]

/** Heurística de anclaje y ajuste estimada por Sterman (1989) */
const THETA = 0.36
const ALPHA = 0.26
const BETA = 0.34
const S_STAR = 17
function aiOrder(s: State, i: number, incoming: number) {
  const E = THETA * incoming + (1 - THETA) * s.expect[i]
  s.expect[i] = E
  return Math.max(0, Math.round(E + ALPHA * (S_STAR - (s.inv[i] - s.back[i]) - BETA * supplyLine(s, i))))
}

/** Avanza una semana. `userOrder` se usa para la etapa del jugador (null = todas con IA). */
function step(prev: State, role: number | null, userOrder: number | ((s: State, incoming: number[]) => number)): State {
  const s: State = {
    ...prev,
    inv: [...prev.inv],
    back: [...prev.back],
    shipIn: prev.shipIn.map((x) => [...x]),
    orderIn: prev.orderIn.map((x) => [...x]),
    supplier: [...prev.supplier],
    expect: [...prev.expect],
    onOrder: [...prev.onOrder],
    hist: prev.hist,
  }
  const recv = s.shipIn.map((line, i) => {
    const r = line.shift() ?? 0
    s.inv[i] += r
    return r
  })
  const incoming = [0, 1, 2, 3].map((i) => (i === 0 ? customer(s.t) : (s.orderIn[i].shift() ?? 0)))
  const shipped = incoming.map((d, i) => {
    const want = d + s.back[i]
    const sh = Math.min(s.inv[i], want)
    s.inv[i] -= sh
    s.back[i] = want - sh
    return sh
  })
  for (let i = 1; i < 4; i++) s.shipIn[i - 1].push(shipped[i])
  s.shipIn[3].push(s.supplier.shift() ?? 0)
  const orders = [0, 1, 2, 3].map((i) => (role === i ? (typeof userOrder === 'function' ? userOrder(s, incoming) : userOrder) : aiOrder(s, i, incoming[i])))
  for (let i = 0; i < 4; i++) s.onOrder[i] += orders[i] - recv[i]
  for (let i = 0; i < 3; i++) s.orderIn[i + 1].push(orders[i])
  s.supplier.push(orders[3])
  s.hist = [...prev.hist, { orders, inv: [...s.inv], back: [...s.back], demand: incoming, recv }]
  s.lastIncoming = incoming
  s.lastRecv = recv
  s.t += 1
  return s
}
const stageCost = (s: State, i: number) => s.hist.reduce((c, h) => c + h.inv[i] * HOLD + h.back[i] * BACK, 0)
const variance = (a: number[]) => {
  const m = a.reduce((x, y) => x + y, 0) / a.length
  return a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length
}
function runAll(): State {
  let s = init()
  for (let w = 0; w < WEEKS; w++) s = step(s, null, 0)
  return s
}
const BASELINE = runAll()
const BASE_COST = [0, 1, 2, 3].reduce((c, i) => c + stageCost(BASELINE, i), 0)

export default function BeerGame() {
  const [role, setRole] = useState<number | null>(null)
  const [share, setShare] = useState(false)
  const [s, setS] = useState<State>(init)
  const [order, setOrder] = useState('4')
  const [scored, setScored] = useState<number | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const { submit } = useScore()
  const finished = s.t >= WEEKS

  const place = () => {
    if (role === null || finished) return
    const q = Math.max(0, Math.round(Number(order) || 0))
    const ns = step(s, role, q)
    setS(ns)
    if (ns.t >= WEEKS) {
      const cost = [0, 1, 2, 3].reduce((c, i) => c + stageCost(ns, i), 0)
      const sc = Math.max(0, Math.min(100, ((1.5 * BASE_COST - cost) / (0.9 * BASE_COST)) * 100))
      setScored(sc)
      submit(sc)
    }
    inputRef.current?.focus()
    inputRef.current?.select()
  }
  const restart = () => {
    setS(init())
    setScored(null)
    setOrder('4')
  }

  const view = finished ? s : null
  const totalCost = [0, 1, 2, 3].reduce((c, i) => c + stageCost(s, i), 0)
  const bullwhip = useMemo(() => {
    const src = view ?? BASELINE
    const dv = variance(src.hist.map((_, t) => customer(t)))
    return [0, 1, 2, 3].map((i) => variance(src.hist.map((h) => h.orders[i])) / dv)
  }, [view])

  return (
    <>
      <Theory>
        <h4>Juego de la cerveza (MIT, década de 1960)</h4>
        <p>
          Cuatro empresas en serie: minorista, mayorista, distribuidor y fábrica. Cada semana cada una recibe pedidos de su cliente, despacha lo que puede y pide a su proveedor. Los pedidos tardan 2
          semanas en llegar al proveedor y los envíos 2 semanas en llegar al cliente.
        </p>
        <p>
          La demanda del consumidor es de 4 cajas por semana y salta a 8 en la semana 5, y ahí se queda. Nada más cambia. Costos: {HOLD} $ por caja en inventario y {BACK} $ por caja pendiente, cada
          semana.
        </p>
        <h4>Efecto látigo</h4>
        <Formula>Razón de látigo = Var(pedidos de la etapa) / Var(demanda del consumidor)</Formula>
        <p>
          Las oscilaciones crecen aguas arriba porque cada decisor ignora el inventario en tránsito (la «línea de suministro»), reacciona tarde y pide de más. Antídotos: compartir información de
          ventas, reducir tiempos de entrega y decidir con base en la posición de inventario completa.
        </p>
        <p>Los otros tres roles siguen la regla de decisión que Sterman (1989) estimó con jugadores reales.</p>
      </Theory>

      {role === null && (
        <Panel title="Elige tu rol">
          <div className="grid g4">
            {ROLES.map((r, i) => (
              <button key={r} className="option" onClick={() => setRole(i)}>
                <strong>{r}</strong>
                <div className="small muted">{i === 0 ? 'Ves la demanda del consumidor' : i === 3 ? 'Produces con 2 semanas de retraso' : 'Solo ves los pedidos de tu cliente'}</div>
              </button>
            ))}
          </div>
          <label className="row small mt" style={{ gap: 8 }}>
            <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Compartir los datos de venta del minorista con toda la cadena
          </label>
        </Panel>
      )}

      {role !== null && (
        <div className="side-layout">
          <div className="stack">
            <Panel title={`${ROLES[role]} · semana ${Math.min(s.t + 1, WEEKS)} de ${WEEKS}`}>
              <div className="kpis">
                <Kpi label="Inventario" value={s.inv[role]} tone={s.inv[role] > 30 ? 'warn' : undefined} />
                <Kpi label="Pedidos pendientes" value={s.back[role]} tone={s.back[role] > 0 ? 'bad' : 'good'} />
                <Kpi label="Pedido recibido" value={s.lastIncoming[role]} sub="de tu cliente, esta semana" />
                <Kpi label="Envío recibido" value={s.lastRecv[role]} />
                <Kpi label="En camino hacia ti" value={supplyLine(s, role)} sub="línea de suministro" />
                {share && <Kpi label="Venta al consumidor" value={s.t > 0 ? customer(s.t - 1) : 4} />}
              </div>
              {!finished && (
                <form
                  className="row mt"
                  onSubmit={(e) => {
                    e.preventDefault()
                    place()
                  }}
                >
                  <label className="field" style={{ width: 160 }}>
                    <span>Tu pedido (cajas)</span>
                    <input ref={inputRef} className="input" type="number" min={0} value={order} onChange={(e) => setOrder(e.target.value)} autoFocus />
                  </label>
                  <button className="btn" type="submit">
                    <Send size={16} /> Enviar pedido
                  </button>
                  <button
                    className="btn ghost"
                    type="button"
                    onClick={() => {
                      let ns = s
                      while (ns.t < WEEKS) ns = step(ns, role, Math.max(0, Math.round(Number(order) || 0)))
                      setS(ns)
                      const cost = [0, 1, 2, 3].reduce((c, i) => c + stageCost(ns, i), 0)
                      const sc = Math.max(0, Math.min(100, ((1.5 * BASE_COST - cost) / (0.9 * BASE_COST)) * 100))
                      setScored(sc)
                      submit(sc)
                    }}
                    title="Repetir el mismo pedido todas las semanas restantes"
                  >
                    <Play size={16} /> Repetir hasta el final
                  </button>
                </form>
              )}
              <div className="row mt small">
                <span>Tu costo acumulado: {fmt(stageCost(s, role), 1)} $</span>
                <button className="btn ghost sm" onClick={restart}>
                  <RotateCcw size={14} /> Reiniciar
                </button>
                <button
                  className="btn ghost sm"
                  onClick={() => {
                    setRole(null)
                    restart()
                  }}
                >
                  Cambiar de rol
                </button>
              </div>
            </Panel>
            <Panel title="Tu historial">
              <XYChart
                series={[
                  { name: 'Pedidos recibidos', color: 'var(--s1)', type: 'step', points: s.hist.map((h, t) => ({ x: t + 1, y: h.demand[role] })) },
                  { name: 'Tus pedidos', color: 'var(--s2)', type: 'step', points: s.hist.map((h, t) => ({ x: t + 1, y: h.orders[role] })) },
                  { name: 'Inventario − pendientes', color: 'var(--ink)', type: 'line', points: s.hist.map((h, t) => ({ x: t + 1, y: h.inv[role] - h.back[role] })) },
                ]}
                refs={[{ axis: 'y', value: 0 }]}
                xDomain={[1, WEEKS]}
                xLabel="Semana"
                xFormat={(v) => fmt(v, 0)}
                yFormat={(v) => fmt(v, 0)}
                height={240}
              />
            </Panel>
          </div>
          <div className="stack">
            <Panel title="La cadena">
              <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                {['Consumidor', ...ROLES].map((r, k) => {
                  const i = k - 1
                  const me = i === role
                  return (
                    <div key={r} style={{ flex: 1, border: '1.5px solid var(--ink)', borderRadius: 6, padding: 8, background: me ? 'var(--signal-soft)' : 'var(--sheet)', textAlign: 'center' }}>
                      <div className="small" style={{ fontWeight: 750 }}>
                        {r}
                      </div>
                      <div className="num small">{i < 0 ? `${s.t > 0 ? customer(s.t - 1) : 4}/sem` : me || finished ? `I ${s.inv[i]} · P ${s.back[i]}` : 'I ? · P ?'}</div>
                    </div>
                  )
                })}
              </div>
              <p className="small muted mt">Como en el juego real, no ves el estado de las demás empresas hasta terminar.</p>
            </Panel>
            {finished && (
              <>
                {scored !== null && (
                  <ScoreCard score={scored} detail={`Costo total de la cadena ${fmt(totalCost, 0)} $ vs. ${fmt(BASE_COST, 0)} $ si los cuatro roles usan la regla típica`} onRetry={restart} />
                )}
                <Panel>
                  <XYChart
                    title="Pedidos de cada etapa"
                    series={[
                      { name: 'Consumidor', color: 'var(--ink)', type: 'step', width: 3, points: s.hist.map((_, t) => ({ x: t + 1, y: customer(t) })) },
                      ...ROLES.map((r, i) => ({ name: r, color: `var(--s${i + 1})`, type: 'step' as const, points: s.hist.map((h, t) => ({ x: t + 1, y: h.orders[i] })) })),
                    ]}
                    xLabel="Semana"
                    xFormat={(v) => fmt(v, 0)}
                    yFormat={(v) => fmt(v, 0)}
                    height={260}
                  />
                </Panel>
                <Panel>
                  <XYChart
                    title="Inventario neto (inventario − pendientes)"
                    series={ROLES.map((r, i) => ({ name: r, color: `var(--s${i + 1})`, type: 'line' as const, points: s.hist.map((h, t) => ({ x: t + 1, y: h.inv[i] - h.back[i] })) }))}
                    refs={[{ axis: 'y', value: 0 }]}
                    xLabel="Semana"
                    xFormat={(v) => fmt(v, 0)}
                    yFormat={(v) => fmt(v, 0)}
                    height={240}
                  />
                </Panel>
                <div className="grid g2">
                  <Panel>
                    <BarChart
                      title="Costo por etapa ($)"
                      categories={ROLES}
                      series={[
                        { name: 'Tu partida', color: 'var(--s1)', values: ROLES.map((_, i) => stageCost(s, i)) },
                        { name: 'Todos con la regla típica', color: 'var(--s2)', values: ROLES.map((_, i) => stageCost(BASELINE, i)) },
                      ]}
                      highlight={(i) => i === role}
                      yFormat={(v) => fmt(v, 0)}
                      height={240}
                    />
                  </Panel>
                  <Panel>
                    <BarChart
                      title="Razón de látigo"
                      categories={ROLES}
                      series={[{ name: 'Var(pedidos)/Var(demanda)', color: 'var(--s1)', values: bullwhip }]}
                      refs={[{ axis: 'y', value: 1, label: 'sin amplificación', dashed: true }]}
                      yFormat={(v) => fmt(v, 1)}
                      height={240}
                    />
                  </Panel>
                </div>
                <Feedback tone="info">
                  La demanda del consumidor solo cambió una vez, de 4 a 8. Todo lo demás lo creó la estructura del sistema: retrasos y decisiones que no consideran lo que ya viene en camino. Una regla
                  sencilla que funciona: pedir lo que te piden más una corrección suave hacia tu inventario objetivo, restando lo que ya está en camino.
                </Feedback>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
