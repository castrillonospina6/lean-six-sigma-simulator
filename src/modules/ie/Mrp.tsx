import { useMemo, useState } from 'react'
import { Send } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, StatusChip, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { BarChart } from '../../engines/charts/Charts'
import { fmt } from '../../lib/format'
import { ITEMS, MPS, PRESS_CAP, WEEKS, bestPlan, runMrp, type Plan, type Rule } from './mrpCore'

const RULES: { value: Rule; label: string }[] = [
  { value: 'L4L', label: 'Lote a lote' },
  { value: 'FOQ', label: 'Cantidad fija' },
  { value: 'EOQ', label: 'EOQ' },
  { value: 'POQ', label: 'Periodo fijo (POQ)' },
]
const BEST = bestPlan()

function BomTree() {
  const node = (x: number, y: number, id: string, sub: string) => {
    const it = ITEMS.find((i) => i.id === id)!
    return (
      <g transform={`translate(${x},${y})`}>
        <rect x={-62} y={-20} width={124} height={40} rx={5} fill="var(--sheet)" stroke="var(--ink)" />
        <text y={-4} textAnchor="middle" fontSize={11.5} fontWeight={700}>
          {id} · {it.name}
        </text>
        <text y={12} textAnchor="middle" fontSize={10} fill="var(--ink-2)">
          {sub} · LT {it.lt} sem
        </text>
      </g>
    )
  }
  const line = (x1: number, y1: number, x2: number, y2: number, label: string) => (
    <g>
      <path d={`M${x1},${y1} L${x1},${(y1 + y2) / 2} L${x2},${(y1 + y2) / 2} L${x2},${y2}`} fill="none" stroke="var(--ink-3)" />
      <text x={x2 + 4} y={y2 - 6} fontSize={10} fontWeight={700}>
        {label}
      </text>
    </g>
  )
  return (
    <svg viewBox="0 0 640 230" width="100%" role="img" aria-label="Lista de materiales de la CX-200">
      {line(320, 40, 80, 100, '×1')}
      {line(320, 40, 240, 100, '×1')}
      {line(320, 40, 400, 100, '×1')}
      {line(320, 40, 560, 100, '×4')}
      {line(80, 140, 160, 190, '0,12 kg')}
      {line(240, 140, 160, 190, '0,15 kg')}
      {node(320, 20, 'A', 'nivel 0')}
      {node(80, 120, 'B', 'nivel 1 · prensa')}
      {node(240, 120, 'C', 'nivel 1 · prensa')}
      {node(400, 120, 'D', 'nivel 1 · compra')}
      {node(560, 120, 'E', 'nivel 1 · compra')}
      {node(160, 208, 'F', 'nivel 2 · compra')}
    </svg>
  )
}

export default function Mrp() {
  const [plans, setPlans] = useState<Record<string, Plan>>(() => Object.fromEntries(ITEMS.filter((i) => i.level > 0).map((i) => [i.id, { rule: 'L4L' as Rule, q: 200, p: 2 }])))
  const [view, setView] = useState('A')
  const [done, setDone] = useState<number | null>(null)
  const { submit } = useScore()
  const res = useMemo(() => runMrp(plans), [plans])
  const r = res.recs[view]
  const item = ITEMS.find((i) => i.id === view)!
  const dec = item.unit === 'kg' ? 1 : 0

  const setPlan = (id: string, p: Partial<Plan>) => {
    setPlans({ ...plans, [id]: { ...plans[id], ...p } })
    setDone(null)
  }
  const deliver = () => {
    const feasible = res.pastDue === 0 && res.over === 0
    const s = feasible ? 40 + 60 * Math.min(1, BEST.cost / res.cost) : res.pastDue === 0 ? 20 : 0
    setDone(s)
    submit(s)
  }

  const rows: [string, number[]][] = [
    ['Requerimiento bruto', r.gross],
    ['Recepciones programadas', r.sr],
    ['Inventario proyectado', r.proj],
    ['Requerimiento neto', r.net],
    ['Recepción de orden planeada', r.receipt],
    ['Liberación de orden planeada', r.release],
  ]

  return (
    <>
      <Theory>
        <h4>Planeación de requerimientos de materiales</h4>
        <p>
          El plan maestro (MPS) dice cuántas CX-200 se entregan cada semana. El MRP explota la lista de materiales nivel por nivel y, restando inventarios y recepciones, decide qué pedir o fabricar y
          cuándo liberar cada orden (desfasando por el tiempo de entrega).
        </p>
        <Formula>Neto = máx(0, Bruto − Disponible − Recepciones programadas + Inventario de seguridad)</Formula>
        <h4>Dimensionamiento de lotes</h4>
        <ul>
          <li>Lote a lote: pide exactamente lo neto. Muchas preparaciones, poco inventario.</li>
          <li>Cantidad fija y EOQ: múltiplos de Q. EOQ = √(2DS/H) con la demanda media del horizonte.</li>
          <li>POQ: cada pedido cubre los requerimientos de p semanas.</li>
        </ul>
        <h4>Capacidad (CRP)</h4>
        <p>
          Las carcasas B y C se moldean en la misma prensa: {PRESS_CAP} h por semana. Cada orden consume una preparación de 1,2 h más el tiempo por pieza. Un plan de materiales que no cabe en la
          capacidad no es un plan.
        </p>
        <p>Reto: elige la regla de cada artículo para minimizar el costo total (preparación/pedido + mantener) sin órdenes atrasadas ni semanas sobrecargadas.</p>
      </Theory>
      <div className="grid g2">
        <Panel title="Lista de materiales">
          <BomTree />
        </Panel>
        <Panel title="Plan maestro de producción (CX-200 por semana)">
          <div className="scroll-x">
            <table className="table">
              <thead>
                <tr>
                  {MPS.map((_, t) => (
                    <th key={t} className="num">
                      S{t + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  {MPS.map((v, t) => (
                    <td key={t} className="num">
                      {v}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <div className="kpis mt">
            <Kpi label="Costo total" value={`${fmt(res.cost, 0)} $`} />
            <Kpi label="Órdenes atrasadas" value={fmt(res.pastDue, 0)} tone={res.pastDue ? 'bad' : 'good'} />
            <Kpi label="Semanas sobrecargadas" value={res.over} tone={res.over ? 'bad' : 'good'} />
          </div>
        </Panel>
      </div>
      <div className="side-layout mt">
        <Panel title="Regla de lote por artículo">
          <table className="table">
            <thead>
              <tr>
                <th>Art.</th>
                <th>Regla</th>
                <th>Parám.</th>
                <th className="num">S / H</th>
              </tr>
            </thead>
            <tbody>
              {ITEMS.filter((i) => i.level > 0).map((i) => (
                <tr key={i.id} style={{ background: view === i.id ? 'var(--signal-soft)' : undefined }}>
                  <td>
                    <button className="btn ghost sm" onClick={() => setView(i.id)} aria-label={`Ver registro de ${i.name}`}>
                      {i.id}
                    </button>
                  </td>
                  <td>
                    <select className="input" value={plans[i.id].rule} onChange={(e) => setPlan(i.id, { rule: e.target.value as Rule })} aria-label={`Regla de lote de ${i.name}`}>
                      {RULES.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    {plans[i.id].rule === 'FOQ' && (
                      <input
                        className="input"
                        type="number"
                        min={1}
                        style={{ width: 80 }}
                        value={plans[i.id].q}
                        onChange={(e) => setPlan(i.id, { q: Math.max(1, Number(e.target.value) || 1) })}
                        aria-label="Cantidad fija"
                      />
                    )}
                    {plans[i.id].rule === 'POQ' && (
                      <input
                        className="input"
                        type="number"
                        min={1}
                        max={8}
                        style={{ width: 60 }}
                        value={plans[i.id].p}
                        onChange={(e) => setPlan(i.id, { p: Math.max(1, Math.min(8, Number(e.target.value) || 1)) })}
                        aria-label="Periodos"
                      />
                    )}
                    {plans[i.id].rule === 'EOQ' && <span className="small num">Q = {res.recs[i.id].eoq}</span>}
                  </td>
                  <td className="num small" style={{ whiteSpace: 'nowrap' }}>
                    {fmt(i.S, 0)} / {fmt(i.H, 3)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small muted">S: costo por orden o preparación ($). H: costo de mantener por unidad y semana ($). A (ensamble) se planea lote a lote.</p>
          <button className="btn mt" onClick={deliver}>
            <Send size={16} /> Liberar el plan
          </button>
        </Panel>
        <div className="stack">
          <Panel
            title={`Registro MRP · ${item.id} ${item.name}`}
            actions={
              <div className="seg" role="group" aria-label="Artículo">
                {ITEMS.map((i) => (
                  <button key={i.id} type="button" aria-pressed={view === i.id} onClick={() => setView(i.id)}>
                    {i.id}
                  </button>
                ))}
              </div>
            }
          >
            <p className="small muted">
              Unidad: {item.unit} · tiempo de entrega {item.lt} sem · inventario inicial {item.onHand}
              {item.ss ? ` · inventario de seguridad ${item.ss}` : ''}
            </p>
            <div className="scroll-x">
              <table className="table">
                <thead>
                  <tr>
                    <th>Semana</th>
                    {Array.from({ length: WEEKS }, (_, t) => (
                      <th key={t} className="num">
                        {t + 1}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([name, vals]) => (
                    <tr key={name}>
                      <td>{name}</td>
                      {vals.map((v, t) => (
                        <td
                          key={t}
                          className="num"
                          style={{ fontWeight: name.startsWith('Liberación') && v > 0 ? 800 : 400, color: name === 'Inventario proyectado' && v < item.ss ? 'var(--bad)' : undefined }}
                        >
                          {v ? fmt(v, dec) : name === 'Inventario proyectado' ? '0' : ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="row mt small">
              <span>Órdenes: {r.orders}</span>
              <span>Costo de pedir: {fmt(r.ordering, 0)} $</span>
              <span>Costo de mantener: {fmt(r.holding, 0)} $</span>
              {r.pastDue > 0 && <StatusChip ok={false}>{fmt(r.pastDue, dec)} con liberación vencida</StatusChip>}
            </div>
          </Panel>
          <Panel>
            <BarChart
              title="Carga de la prensa por semana (horas)"
              categories={Array.from({ length: WEEKS }, (_, t) => `S${t + 1}`)}
              series={[
                { name: 'Carcasa superior (B)', color: 'var(--s1)', values: Array.from({ length: WEEKS }, (_, t) => (res.recs.B.release[t] > 0 ? 1.2 + 0.012 * res.recs.B.release[t] : 0)) },
                { name: 'Carcasa inferior (C)', color: 'var(--s2)', values: Array.from({ length: WEEKS }, (_, t) => (res.recs.C.release[t] > 0 ? 1.2 + 0.014 * res.recs.C.release[t] : 0)) },
              ]}
              stacked
              refs={[{ axis: 'y', value: PRESS_CAP, label: `capacidad ${PRESS_CAP} h`, color: 'var(--bad)', dashed: true }]}
              highlight={res.over ? (i) => res.load[i] > PRESS_CAP : undefined}
              yFormat={(v) => fmt(v, 1)}
              height={240}
            />
          </Panel>
          {done !== null && (
            <>
              <ScoreCard
                score={done}
                detail={
                  res.pastDue || res.over ? 'El plan no es factible: hay órdenes vencidas o semanas sobrecargadas.' : `Costo ${fmt(res.cost, 0)} $ vs. mejor plan factible ${fmt(BEST.cost, 0)} $`
                }
              />
              {done < 100 && !(res.pastDue || res.over) && (
                <Feedback tone="info">
                  Pista: los artículos comprados baratos de mantener toleran lotes grandes; en la prensa, agrupar las dos carcasas a la vez satura la semana, pero agrupar solo una puede caber.
                </Feedback>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}
