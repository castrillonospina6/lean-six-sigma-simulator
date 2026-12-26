import { useMemo, useState } from 'react'
import { Feedback, Kpi, Panel, ScoreCard, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { VsmMap } from './vsm'
import { CASE, vsmMetrics, type VsmData } from './vsmModel'
import { BarChart } from '../../engines/charts/Charts'
import { fmt } from '../../lib/format'

interface Action {
  id: string
  name: string
  cost: number
  desc: string
  requires?: string[]
}
const ACTIONS: Action[] = [
  { id: 'bal', name: 'Balancear ensamble (3 operarios)', cost: 30, desc: 'Redistribuye tareas y agrega un operario: C/T de ensamble baja a 41 s.' },
  {
    id: 'cell',
    name: 'Celda de flujo continuo refilado-ensamble-inspección',
    cost: 40,
    desc: 'Une tres procesos en una celda de una pieza; elimina el inventario entre ellos. Su C/T es el del paso más lento.',
  },
  { id: 'smed', name: 'SMED en inyección', cost: 25, desc: 'Cambio de molde de 95 a 18 min: permite lotes más pequeños.' },
  { id: 'super', name: 'Supermercado con kanban después de inyección', cost: 10, desc: 'Inyección produce solo lo que se consume. Inventario: 1 día con SMED, 2 días sin SMED.' },
  { id: 'tpm', name: 'TPM en inyección', cost: 20, desc: 'Uptime de 85 % a 95 %. Necesario para sostener un supermercado pequeño.' },
  { id: 'heij', name: 'Heijunka y programación solo en el marcapasos', cost: 15, desc: 'Un único punto de programación nivelado: producto terminado de 4 a 1,5 días.' },
  { id: 'milk', name: 'Entregas diarias de resina (milk run)', cost: 12, desc: 'Materia prima de 5 a 1,5 días.' },
  { id: 'iny2', name: 'Comprar una segunda inyectora', cost: 300, desc: 'Más capacidad en un proceso que no es la restricción.' },
  { id: 'insp', name: 'Agregar inspección 100 % antes de empaque', cost: 15, desc: 'Un paso más de 20 s y medio día de inventario.' },
]
const BUDGET = 150
const TARGET_LT = 5

function futureState(sel: Set<string>): VsmData {
  const daily = CASE.demandMonth / CASE.daysMonth
  const procs = CASE.processes.map((p) => ({ ...p }))
  const inv = [...CASE.inventory]
  const inj = procs[0]
  if (sel.has('bal')) {
    procs[2].ct = 41
    procs[2].ops = 3
    procs[2].kaizen = 'Balanceo'
  }
  if (sel.has('smed')) {
    inj.co = 18
    inj.kaizen = 'SMED'
  }
  if (sel.has('tpm')) {
    inj.uptime = 95
    inj.kaizen = inj.kaizen ? inj.kaizen + ' + TPM' : 'TPM'
  }
  if (sel.has('super')) {
    inv[1] = daily * (sel.has('smed') && sel.has('tpm') ? 1 : sel.has('smed') ? 1.4 : 2)
    procs[1].kind = 'super'
  }
  if (sel.has('milk')) inv[0] = daily * 1.5
  if (sel.has('heij')) {
    inv[5] = daily * 1.5
  }
  let processes = procs
  let inventory = inv
  if (sel.has('cell')) {
    const cellCt = Math.max(procs[1].ct, procs[2].ct, procs[3].ct)
    const cell = { id: 'cell', name: 'Celda ensamble', ct: cellCt, co: procs[2].co, uptime: 95, ops: procs[1].ops + procs[2].ops + procs[3].ops, kind: procs[1].kind, kaizen: 'Flujo continuo' }
    processes = [procs[0], cell, { ...procs[4], kind: 'fifo' as const }]
    inventory = [inv[0], inv[1], daily * 0.1, inv[5]]
  }
  if (sel.has('insp')) {
    const last = processes.length - 1
    processes = [...processes.slice(0, last), { id: 'insp2', name: 'Inspección 100 %', ct: 20, co: 0, uptime: 100, ops: 1, kind: 'push' }, processes[last]]
    inventory = [...inventory.slice(0, last + 1), daily * 0.5, ...inventory.slice(last + 1)]
  }
  return { ...CASE, supplierFreq: sel.has('milk') ? 'Diario' : CASE.supplierFreq, processes, inventory }
}

export default function VsmFuturo() {
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [checked, setChecked] = useState(false)
  const { submit } = useScore()
  const fut = useMemo(() => futureState(sel), [sel])
  const cur = vsmMetrics(CASE)
  const m = vsmMetrics(fut)
  const cost = ACTIONS.filter((a) => sel.has(a.id)).reduce((s, a) => s + a.cost, 0)
  const overBudget = cost > BUDGET
  const meetsTakt = m.overTakt.length === 0
  const ltScore = Math.min(1, (cur.leadDays - m.leadDays) / (cur.leadDays - TARGET_LT)) * 60
  const score = Math.max(0, ltScore) + (meetsTakt ? 25 : 0) + (overBudget ? 0 : 15)

  const toggle = (id: string) => {
    const n = new Set(sel)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    setSel(n)
    setChecked(false)
  }

  return (
    <>
      <Theory>
        <h4>Mapa de estado futuro</h4>
        <p>
          Se diseña respondiendo siete preguntas: ¿cuál es el takt?, ¿producir a supermercado o directo a despacho?, ¿dónde puede haber flujo continuo?, ¿dónde se necesitan supermercados pull?, ¿cuál
          es el proceso marcapasos?, ¿cómo nivelar la mezcla? y ¿qué mejoras de proceso (kaizen) se requieren?
        </p>
        <h4>El reto</h4>
        <p>
          Con un presupuesto de {BUDGET} M$, lleva el lead time de {fmt(cur.leadDays, 1)} días a {TARGET_LT} días o menos y haz que todos los procesos cumplan el takt de {fmt(cur.takt, 1)} s. Algunas
          acciones dependen de otras y algunas no ayudan.
        </p>
        <h4>Puntaje</h4>
        <p>60 puntos por la reducción del lead time hacia la meta, 25 por cumplir el takt en todos los procesos y 15 por no pasarse del presupuesto.</p>
      </Theory>
      <div className="side-layout wide" style={{ gridTemplateColumns: '360px minmax(0,1fr)' }}>
        <div className="stack">
          <Panel title="Explosiones kaizen disponibles">
            <div className="stack" style={{ gap: 8 }}>
              {ACTIONS.map((a) => (
                <label key={a.id} className="card-item" style={{ display: 'flex', gap: 8, cursor: 'pointer', borderColor: sel.has(a.id) ? 'var(--action)' : undefined }}>
                  <input type="checkbox" checked={sel.has(a.id)} onChange={() => toggle(a.id)} />
                  <span>
                    <strong>{a.name}</strong>{' '}
                    <span className="chip" style={{ marginLeft: 4 }}>
                      {a.cost} M$
                    </span>
                    <br />
                    <span className="muted small">{a.desc}</span>
                  </span>
                </label>
              ))}
            </div>
          </Panel>
        </div>
        <div className="stack">
          <div className="kpis">
            <Kpi label="Lead time" value={`${fmt(m.leadDays, 1)} d`} sub={`actual ${fmt(cur.leadDays, 1)} d · meta ≤ ${TARGET_LT}`} tone={m.leadDays <= TARGET_LT ? 'good' : 'warn'} />
            <Kpi label="% valor agregado" value={`${fmt(m.pce * 100, 3)} %`} sub={`actual ${fmt(cur.pce * 100, 3)} %`} />
            <Kpi label="Procesos sobre takt" value={m.overTakt.length} sub={m.overTakt.map((p) => p.name).join(', ') || 'Ninguno'} tone={meetsTakt ? 'good' : 'bad'} />
            <Kpi label="Inversión" value={`${cost} M$`} sub={`presupuesto ${BUDGET} M$`} tone={overBudget ? 'bad' : 'good'} />
          </div>
          <VsmMap d={fut} title="Estado futuro propuesto" />
          <Panel>
            <BarChart
              title="Días de inventario por punto del flujo"
              categories={['MP', ...fut.processes.map((p) => `Tras ${p.name}`)]}
              series={[{ name: 'Días', color: 'var(--s1)', values: m.invDays }]}
              height={220}
              yFormat={(v) => fmt(v, 1)}
            />
          </Panel>
          <div className="row">
            <button
              className="btn"
              onClick={() => {
                setChecked(true)
                submit(score)
              }}
            >
              Presentar estado futuro
            </button>
          </div>
          {checked && (
            <>
              <ScoreCard score={score} detail={`Lead time ${Math.round(Math.max(0, ltScore))}/60 · takt ${meetsTakt ? 25 : 0}/25 · presupuesto ${overBudget ? 0 : 15}/15`} />
              {sel.has('cell') && !sel.has('bal') && <Feedback tone="warn">La celda hereda el C/T de 62 s de ensamble: sin balancear, la celda no cumple el takt.</Feedback>}
              {sel.has('super') && !sel.has('smed') && <Feedback tone="warn">Sin SMED, inyección necesita lotes grandes y el supermercado queda en 2 días.</Feedback>}
              {sel.has('iny2') && <Feedback tone="info">La segunda inyectora agrega capacidad donde no hay restricción y consume el presupuesto.</Feedback>}
            </>
          )}
        </div>
      </div>
    </>
  )
}
