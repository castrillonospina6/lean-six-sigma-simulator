import { useState } from 'react'
import { Feedback, Kpi, Panel, ScoreCard, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { fmt } from '../../lib/format'

interface Act {
  id: number
  name: string
  t: number
  truth: 'int' | 'ext'
}
const ACTS: Act[] = [
  { id: 1, name: 'Buscar el molde nuevo en la bodega', t: 8, truth: 'ext' },
  { id: 2, name: 'Traer el puente grúa y las herramientas', t: 5, truth: 'ext' },
  { id: 3, name: 'Detener la máquina y purgar el material', t: 4, truth: 'int' },
  { id: 4, name: 'Desconectar mangueras de agua', t: 5, truth: 'int' },
  { id: 5, name: 'Aflojar 8 tornillos de las bridas', t: 8, truth: 'int' },
  { id: 6, name: 'Retirar el molde viejo con la grúa', t: 5, truth: 'int' },
  { id: 7, name: 'Montar el molde nuevo', t: 7, truth: 'int' },
  { id: 8, name: 'Ajustar la altura con suplementos', t: 8, truth: 'int' },
  { id: 9, name: 'Apretar los tornillos de las bridas', t: 8, truth: 'int' },
  { id: 10, name: 'Conectar mangueras de agua', t: 5, truth: 'int' },
  { id: 11, name: 'Calentar el molde hasta 55 °C en la máquina', t: 12, truth: 'int' },
  { id: 12, name: 'Cargar los parámetros del programa', t: 3, truth: 'int' },
  { id: 13, name: 'Piezas de prueba y ajustes', t: 10, truth: 'int' },
  { id: 14, name: 'Llevar el molde viejo a bodega y limpiarlo', t: 5, truth: 'ext' },
  { id: 15, name: 'Diligenciar el registro del cambio', t: 2, truth: 'ext' },
]
const BEFORE = ACTS.reduce((s, a) => s + a.t, 0)

interface Imp {
  id: string
  name: string
  cost: number
  apply: (t: Record<number, number>, ext: Set<number>) => void
  good: boolean
}
const IMPS: Imp[] = [
  { id: 'pre', name: 'Precalentador externo de moldes', cost: 18, good: true, apply: (_t, ext) => ext.add(11) },
  {
    id: 'acop',
    name: 'Acoples rápidos de agua',
    cost: 6,
    good: true,
    apply: (t) => {
      t[4] = 1
      t[10] = 1
    },
  },
  {
    id: 'clamp',
    name: 'Clamps hidráulicos rápidos',
    cost: 25,
    good: true,
    apply: (t) => {
      t[5] = 1.5
      t[9] = 1.5
    },
  },
  {
    id: 'alt',
    name: 'Estandarizar la altura de los moldes (placas adaptadoras)',
    cost: 12,
    good: true,
    apply: (t) => {
      t[8] = 0
      t[7] = 4
    },
  },
  {
    id: 'rec',
    name: 'Recetas de parámetros guardadas por molde',
    cost: 2,
    good: true,
    apply: (t) => {
      t[12] = 1
      t[13] = 5
    },
  },
  { id: 'par', name: 'Operaciones en paralelo con dos técnicos', cost: 4, good: true, apply: (t) => [4, 5, 6, 7, 9, 10].forEach((k) => (t[k] = t[k] * 0.6)) },
  { id: 'iny', name: 'Comprar una inyectora dedicada para no cambiar molde', cost: 300, good: false, apply: () => {} },
]
const BUDGET = 70
const TARGET = 20

function Gantt({ rows, title }: { rows: { name: string; start: number; t: number; kind: 'int' | 'ext' }[]; title: string }) {
  const total = Math.max(...rows.map((r) => r.start + r.t), 1)
  const W = 640
  const sx = (v: number) => 200 + (v / total) * (W - 210)
  return (
    <div>
      <div className="chart-title">{title}</div>
      <svg viewBox={`0 0 ${W} ${rows.length * 20 + 30}`} width="100%" role="img" aria-label={title}>
        {rows.map((r, i) => (
          <g key={i}>
            <text x={194} y={i * 20 + 14} textAnchor="end" fontSize={10.5}>
              {r.name.length > 34 ? r.name.slice(0, 33) + '…' : r.name}
            </text>
            {r.t > 0 && <rect x={sx(r.start)} y={i * 20 + 4} width={Math.max(2, sx(r.start + r.t) - sx(r.start))} height={13} rx={3} fill={r.kind === 'int' ? 'var(--s8)' : 'var(--s3)'} />}
          </g>
        ))}
        <line x1={200} x2={W - 10} y1={rows.length * 20 + 6} y2={rows.length * 20 + 6} stroke="var(--axis)" />
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <text key={f} x={sx(total * f)} y={rows.length * 20 + 22} textAnchor="middle" fontSize={10} className="num">
            {fmt(total * f, 0)} min
          </text>
        ))}
      </svg>
    </div>
  )
}

type GanttRow = { name: string; start: number; t: number; kind: 'int' | 'ext' }

/** Coloca filas consecutivas a partir de `start` y devuelve el tiempo final. */
function stack(rows: GanttRow[], acts: Act[], dur: (a: Act) => number, kind: GanttRow['kind'], start: number) {
  let s = start
  for (const a of acts) {
    rows.push({ name: a.name, start: s, t: dur(a), kind })
    s += dur(a)
  }
  return s
}

const BEFORE_ROWS: GanttRow[] = []
stack(BEFORE_ROWS, ACTS, (a) => a.t, 'int', 0)

function afterRows(ext: Set<number>, times: Record<number, number>) {
  const pre = ACTS.filter((a) => ext.has(a.id) && a.id !== 14 && a.id !== 15)
  const post = ACTS.filter((a) => a.id === 14 || a.id === 15)
  const rows: GanttRow[] = []
  const dur = (a: Act) => times[a.id]
  const preDur = stack(rows, pre, dur, 'ext', 0)
  const end = stack(
    rows,
    ACTS.filter((a) => !ext.has(a.id)),
    dur,
    'int',
    preDur,
  )
  stack(rows, post, dur, 'ext', end)
  return rows
}

export default function Smed() {
  const [tab, setTab] = useState<'clasificar' | 'mejorar'>('clasificar')
  const [cls, setCls] = useState<Record<number, 'int' | 'ext'>>({})
  const [imps, setImps] = useState<Set<string>>(new Set())
  const [checked, setChecked] = useState(false)
  const { submit } = useScore()

  const times: Record<number, number> = Object.fromEntries(ACTS.map((a) => [a.id, a.t]))
  const ext = new Set(ACTS.filter((a) => a.truth === 'ext').map((a) => a.id))
  IMPS.filter((i) => imps.has(i.id)).forEach((i) => i.apply(times, ext))
  const internal = ACTS.filter((a) => !ext.has(a.id)).reduce((s, a) => s + times[a.id], 0)
  const cost = IMPS.filter((i) => imps.has(i.id)).reduce((s, i) => s + i.cost, 0)
  const clsScore = (ACTS.filter((a) => cls[a.id] === a.truth).length / ACTS.length) * 100
  const redScore = Math.max(0, Math.min(1, (BEFORE - internal) / (BEFORE - TARGET)))
  const score = clsScore * 0.4 + redScore * 45 + (cost <= BUDGET ? 15 : 0)

  const after = afterRows(ext, times)

  return (
    <>
      <Theory>
        <h4>SMED — cambio de herramental en minutos de un dígito</h4>
        <ol style={{ paddingLeft: 18 }}>
          <li>Observar el cambio actual y listar todas las actividades con su duración.</li>
          <li>Separar internas (solo con la máquina parada) de externas (se pueden hacer con la máquina en marcha).</li>
          <li>Convertir internas en externas (precalentar, preparar, estandarizar).</li>
          <li>Racionalizar todo: sujeciones rápidas, eliminar ajustes, operaciones en paralelo.</li>
        </ol>
        <h4>El caso</h4>
        <p>
          El cambio de molde de la inyectora dura {BEFORE} minutos y hoy todo se hace con la máquina parada. Meta: menos de {TARGET} minutos de máquina detenida con un presupuesto de {BUDGET} M$.
        </p>
        <h4>Por qué importa</h4>
        <p>Cambios cortos permiten lotes pequeños, menos inventario y responder a la mezcla real de la demanda.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'clasificar', label: '1. Separar internas y externas' },
          { id: 'mejorar', label: '2. Convertir y racionalizar' },
        ]}
      />
      {tab === 'clasificar' && (
        <div className="grid g2">
          <Panel title="Actividades del cambio actual">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Actividad</th>
                  <th className="num">min</th>
                  <th>Clasificación</th>
                </tr>
              </thead>
              <tbody>
                {ACTS.map((a) => (
                  <tr key={a.id} className={checked ? (cls[a.id] === a.truth ? 'ok' : 'crit') : ''}>
                    <td>{a.id}</td>
                    <td>{a.name}</td>
                    <td className="num">{a.t}</td>
                    <td>
                      <div className="seg">
                        <button
                          aria-pressed={cls[a.id] === 'int'}
                          onClick={() => {
                            setCls({ ...cls, [a.id]: 'int' })
                            setChecked(false)
                          }}
                        >
                          Interna
                        </button>
                        <button
                          aria-pressed={cls[a.id] === 'ext'}
                          onClick={() => {
                            setCls({ ...cls, [a.id]: 'ext' })
                            setChecked(false)
                          }}
                        >
                          Externa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="btn mt" disabled={Object.keys(cls).length < ACTS.length} onClick={() => setChecked(true)}>
              Revisar clasificación
            </button>
            {checked && <p className="small mt">Clasificación: {Math.round(clsScore)} / 100. Calentar el molde es interna hoy, pero se puede convertir en externa: lo verás en el paso 2.</p>}
          </Panel>
          <Panel>
            <Gantt rows={BEFORE_ROWS} title={`Cambio actual: ${BEFORE} min con la máquina parada`} />
          </Panel>
        </div>
      )}
      {tab === 'mejorar' && (
        <div className="grid g2">
          <div className="stack">
            <Panel title="Mejoras disponibles">
              <div className="stack" style={{ gap: 6 }}>
                {IMPS.map((i) => (
                  <label key={i.id} className="row" style={{ gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={imps.has(i.id)}
                      onChange={(e) => {
                        const n = new Set(imps)
                        if (e.target.checked) n.add(i.id)
                        else n.delete(i.id)
                        setImps(n)
                      }}
                    />
                    {i.name} <span className="chip">{i.cost} M$</span>
                  </label>
                ))}
              </div>
            </Panel>
            <div className="kpis">
              <Kpi label="Máquina parada" value={`${fmt(internal, 1)} min`} tone={internal <= TARGET ? 'good' : 'warn'} sub={`antes ${BEFORE} min · meta ≤ ${TARGET}`} />
              <Kpi label="Reducción" value={`${fmt((1 - internal / BEFORE) * 100, 0)} %`} />
              <Kpi label="Inversión" value={`${cost} M$`} tone={cost <= BUDGET ? 'good' : 'bad'} sub={`presupuesto ${BUDGET} M$`} />
            </div>
            <button
              className="btn"
              disabled={Object.keys(cls).length < ACTS.length}
              onClick={() => {
                setChecked(true)
                submit(score)
              }}
            >
              Evaluar propuesta SMED
            </button>
            {Object.keys(cls).length < ACTS.length && <span className="small muted">Primero clasifica todas las actividades en el paso 1.</span>}
            {checked && tab === 'mejorar' && (
              <>
                <ScoreCard score={score} detail={`Clasificación ${Math.round(clsScore)}/100 (40 %) · reducción ${Math.round(redScore * 45)}/45 · presupuesto ${cost <= BUDGET ? 15 : 0}/15`} />
                {imps.has('iny') && <Feedback tone="warn">Una inyectora dedicada evita el cambio pero cuesta cinco veces el presupuesto y no mejora la flexibilidad.</Feedback>}
              </>
            )}
          </div>
          <Panel>
            <Gantt rows={after} title={`Cambio propuesto: ${fmt(internal, 1)} min con la máquina parada`} />
            <div className="row small">
              <span className="row" style={{ gap: 5 }}>
                <i style={{ width: 12, height: 12, background: 'var(--s8)', display: 'inline-block', borderRadius: 2 }} />
                Interna (máquina parada)
              </span>
              <span className="row" style={{ gap: 5 }}>
                <i style={{ width: 12, height: 12, background: 'var(--s3)', display: 'inline-block', borderRadius: 2 }} />
                Externa (máquina en marcha)
              </span>
            </div>
          </Panel>
        </div>
      )}
    </>
  )
}
