import { useState } from 'react'
import { Play, Wand2 } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Slider, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { BarChart } from '../../engines/charts/Charts'
import { SERIES } from '../../engines/charts/scales'
import { LineSim } from '../../engines/line/lineSim'
import { useSaved } from '../../store/progress'
import { fmt, fmtFixed, pct } from '../../lib/format'

interface Task {
  id: string
  name: string
  t: number
  pred: string[]
}
const TASKS: Task[] = [
  { id: 'A', name: 'Colocar base en plantilla', t: 12, pred: [] },
  { id: 'B', name: 'Montar inserto metálico', t: 24, pred: ['A'] },
  { id: 'C', name: 'Colocar empaque', t: 18, pred: ['A'] },
  { id: 'D', name: 'Atornillar inserto', t: 30, pred: ['B'] },
  { id: 'E', name: 'Aplicar adhesivo', t: 16, pred: ['C'] },
  { id: 'F', name: 'Montar tapa', t: 22, pred: ['D', 'E'] },
  { id: 'G', name: 'Insertar clip', t: 10, pred: ['F'] },
  { id: 'H', name: 'Prueba de hermeticidad', t: 26, pred: ['F'] },
  { id: 'I', name: 'Etiquetar', t: 14, pred: ['G', 'H'] },
  { id: 'J', name: 'Inspección final', t: 20, pred: ['I'] },
  { id: 'K', name: 'Empacar', t: 8, pred: ['J'] },
]
const SUM = TASKS.reduce((s, t) => s + t.t, 0)
const AVAIL = 54000
const MAX_ST = 8

const successors = (id: string) => TASKS.filter((t) => t.pred.includes(id))
function followers(id: string, acc = new Set<string>()): Set<string> {
  successors(id).forEach((s) => {
    if (!acc.has(s.id)) {
      acc.add(s.id)
      followers(s.id, acc)
    }
  })
  return acc
}
const rpw = (id: string) => TASKS.find((t) => t.id === id)!.t + [...followers(id)].reduce((s, f) => s + TASKS.find((t) => t.id === f)!.t, 0)

function heuristicBalance(takt: number, rule: 'lcr' | 'rpw'): Record<string, number> {
  const assign: Record<string, number> = {}
  let st = 1
  let load = 0
  const key = (t: Task) => (rule === 'lcr' ? t.t : rpw(t.id))
  let guard = 0
  while (Object.keys(assign).length < TASKS.length && guard++ < 100) {
    const cand = TASKS.filter((t) => !assign[t.id] && t.pred.every((p) => assign[p]) && load + t.t <= takt).sort((a, b) => key(b) - key(a))
    if (!cand.length) {
      st++
      load = 0
      if (st > 20) break
      continue
    }
    assign[cand[0].id] = st
    load += cand[0].t
  }
  return assign
}

function levels() {
  const LEVELS: Record<string, number> = {}
  const get = (id: string): number => {
    if (LEVELS[id] !== undefined) return LEVELS[id]
    const t = TASKS.find((x) => x.id === id)!
    LEVELS[id] = t.pred.length ? Math.max(...t.pred.map(get)) + 1 : 0
    return LEVELS[id]
  }
  TASKS.forEach((t) => get(t.id))
  return LEVELS
}
const LEVELS = levels()

export default function Balanceo() {
  const [demand, setDemand] = useState(920)
  const [assign, setAssign] = useSaved<Record<string, number>>('balanceo:assign', {})
  const [sel, setSel] = useState<string | null>(null)
  const [simOut, setSimOut] = useState<{ out: number; req: number; util: number[] } | null>(null)
  const [checked, setChecked] = useState(false)
  const { submit } = useScore()
  const takt = AVAIL / demand
  const nMin = Math.ceil(SUM / takt)
  const used = Math.max(0, ...Object.values(assign))
  const loads = Array.from({ length: Math.max(used, 1) }, (_, i) => TASKS.filter((t) => assign[t.id] === i + 1).reduce((s, t) => s + t.t, 0))
  const maxLoad = Math.max(...loads)
  const precOk = TASKS.every((t) => !assign[t.id] || t.pred.every((p) => assign[p] && assign[p] <= assign[t.id]))
  const allAssigned = TASKS.every((t) => assign[t.id])
  const taktOk = loads.every((l) => l <= takt + 1e-9)
  const emptyStations = loads.filter((l) => l === 0).length
  const feasible = allAssigned && precOk && taktOk && emptyStations === 0
  const eff = used ? SUM / (used * takt) : 0
  const si = Math.sqrt(loads.reduce((s, l) => s + (maxLoad - l) ** 2, 0))
  const score = feasible ? 50 + 50 * (nMin / used) : ((allAssigned ? 1 : 0) + (precOk ? 1 : 0) + (taktOk ? 1 : 0)) * 15

  const canPlace = (id: string, st: number) => {
    const t = TASKS.find((x) => x.id === id)!
    const predOk = t.pred.every((p) => assign[p] && assign[p] <= st)
    const succOk = TASKS.filter((x) => x.pred.includes(id)).every((s) => !assign[s.id] || assign[s.id] >= st)
    return predOk && succOk
  }
  const place = (st: number) => {
    if (!sel) return
    if (!canPlace(sel, st)) return
    setAssign({ ...assign, [sel]: st })
    setSel(null)
    setChecked(false)
    setSimOut(null)
  }

  const simulate = () => {
    if (!used) return
    const sim = new LineSim({
      stations: loads.map((l, i) => ({ name: `E${i + 1}`, ct: { kind: 'normal', mean: Math.max(1, l), sd: Math.max(0.5, l * 0.08) } })),
      mode: 'push',
      limits: [...loads.map(() => 2), Infinity],
      release: null,
      demand: null,
      seed: 5,
    }).run(3600, 1, 60)
    const s = sim.summary()
    setSimOut({ out: s.produced, req: 3600 / takt, util: s.stations.map((x) => x.util) })
  }

  const byLevel: Record<number, Task[]> = {}
  TASKS.forEach((t) => (byLevel[LEVELS[t.id]] = [...(byLevel[LEVELS[t.id]] ?? []), t]))
  const pos = (id: string) => {
    const L = LEVELS[id]
    const i = byLevel[L].findIndex((t) => t.id === id)
    return { x: 50 + L * 105, y: 50 + i * 80 + (byLevel[L].length === 1 ? 40 : 0) }
  }

  return (
    <>
      <Theory>
        <h4>Balanceo de líneas</h4>
        <p>Asignar las tareas a estaciones respetando la precedencia, sin que la carga de ninguna estación supere el tiempo de ciclo (takt), usando el menor número de estaciones.</p>
        <Formula>Takt = tiempo disponible / demanda ; N mín = ⌈Σt / takt⌉</Formula>
        <Formula>Eficiencia = Σt / (N × takt) ; Retraso de balance = 1 − eficiencia</Formula>
        <Formula>Índice de suavidad = √Σ (carga máx − cargaᵢ)²</Formula>
        <h4>Heurísticas</h4>
        <p>
          <strong>Mayor candidato (LCR):</strong> asigna primero la tarea más larga disponible. <strong>Peso posicional (RPW):</strong> prioriza la tarea cuyo tiempo más el de todas sus sucesoras es
          mayor.
        </p>
        <h4>Cómo usar el simulador</h4>
        <p>Haz clic en una tarea (diagrama o tabla) y luego en la estación. Solo se permite si respeta la precedencia. Compara tu balance con las heurísticas y verifícalo simulando una hora.</p>
      </Theory>
      <div className="side-layout">
        <div className="stack">
          <Panel title="Demanda">
            <Slider
              label="Demanda diaria"
              value={demand}
              min={500}
              max={1600}
              step={10}
              onChange={(v) => {
                setDemand(v)
                setChecked(false)
              }}
              unit="pzs"
              digits={0}
            />
            <p className="small muted">Tiempo disponible: {fmt(AVAIL, 0)} s/día (2 turnos)</p>
          </Panel>
          <div className="kpis" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <Kpi label="Takt" value={`${fmtFixed(takt, 1)} s`} />
            <Kpi label="Σ tiempos" value={`${SUM} s`} />
            <Kpi label="Estaciones mín." value={nMin} />
            <Kpi label="Estaciones usadas" value={used || '—'} tone={used && used === nMin ? 'good' : used ? 'warn' : undefined} />
            <Kpi label="Eficiencia" value={used ? pct(eff, 1) : '—'} />
            <Kpi label="Índice de suavidad" value={used ? fmt(si, 1) : '—'} />
          </div>
          <div className="row">
            <button
              className="btn ghost sm"
              onClick={() => {
                setAssign(heuristicBalance(takt, 'lcr'))
                setChecked(false)
              }}
            >
              <Wand2 size={14} /> Heurística LCR
            </button>
            <button
              className="btn ghost sm"
              onClick={() => {
                setAssign(heuristicBalance(takt, 'rpw'))
                setChecked(false)
              }}
            >
              <Wand2 size={14} /> Heurística RPW
            </button>
            <button
              className="btn ghost sm"
              onClick={() => {
                setAssign({})
                setChecked(false)
              }}
            >
              Limpiar
            </button>
          </div>
          <button
            className="btn"
            onClick={() => {
              setChecked(true)
              submit(score)
            }}
            disabled={!allAssigned}
          >
            Evaluar balance
          </button>
          {checked && (
            <>
              <ScoreCard
                score={score}
                detail={feasible ? `Balance factible con ${used} estaciones (mínimo teórico ${nMin}).` : 'El balance no es factible: revisa precedencias, estaciones vacías o cargas sobre el takt.'}
              />
              <Feedback tone="info">Las heurísticas son buenas referencias, pero no garantizan el óptimo. Si usaste una, intenta mejorarla a mano antes de evaluar.</Feedback>
            </>
          )}
        </div>
        <div className="stack">
          <Panel title="Diagrama de precedencia">
            <div className="canvas scroll-x">
              <svg width={Math.max(...TASKS.map((t) => pos(t.id).x)) + 80} height={300} role="img" aria-label="Diagrama de precedencia">
                <defs>
                  <marker id="bal-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M0,0 L10,5 L0,10 z" fill="var(--ink-2)" />
                  </marker>
                </defs>
                {TASKS.flatMap((t) =>
                  t.pred.map((p) => {
                    const a = pos(p)
                    const b = pos(t.id)
                    const dx = b.x - a.x
                    const dy = b.y - a.y
                    const d = Math.hypot(dx, dy)
                    return <line key={p + t.id} x1={a.x + (dx / d) * 24} y1={a.y + (dy / d) * 24} x2={b.x - (dx / d) * 26} y2={b.y - (dy / d) * 26} stroke="var(--ink-2)" markerEnd="url(#bal-arr)" />
                  }),
                )}
                {TASKS.map((t) => {
                  const p = pos(t.id)
                  const st = assign[t.id]
                  return (
                    <g key={t.id} transform={`translate(${p.x},${p.y})`} onClick={() => setSel(t.id)} style={{ cursor: 'pointer' }} role="button" aria-label={`Tarea ${t.id}`}>
                      <circle
                        r={24}
                        fill={st ? SERIES[(st - 1) % 8] : '#fff'}
                        fillOpacity={st ? 0.25 : 1}
                        stroke={sel === t.id ? 'var(--signal)' : 'var(--ink)'}
                        strokeWidth={sel === t.id ? 4 : 1.5}
                      />
                      <text textAnchor="middle" y={-3} fontWeight={800} fontSize={13}>
                        {t.id}
                      </text>
                      <text textAnchor="middle" y={12} fontSize={10.5} className="num">
                        {t.t} s
                      </text>
                      {st && (
                        <text textAnchor="middle" y={38} fontSize={10} fontWeight={700}>
                          E{st}
                        </text>
                      )}
                    </g>
                  )
                })}
              </svg>
            </div>
          </Panel>
          <Panel title={sel ? `Asignar tarea ${sel} a una estación` : 'Estaciones (selecciona una tarea primero)'}>
            <div className="sort-cols" style={{ gridTemplateColumns: `repeat(${Math.min(MAX_ST, Math.max(used + 1, nMin))}, minmax(0,1fr))` }}>
              {Array.from({ length: Math.min(MAX_ST, Math.max(used + 1, nMin)) }, (_, i) => i + 1).map((st) => {
                const load = TASKS.filter((t) => assign[t.id] === st).reduce((s, t) => s + t.t, 0)
                const ok = sel ? canPlace(sel, st) : false
                return (
                  <div key={st} className={`sort-col ${sel && ok ? 'armed' : ''}`} onClick={() => place(st)} style={{ opacity: sel && !ok ? 0.5 : 1, minHeight: 90 }}>
                    <h4 style={{ color: load > takt ? 'var(--bad-ink)' : undefined }}>
                      E{st} · {load} s
                    </h4>
                    <div className="drop small">
                      {TASKS.filter((t) => assign[t.id] === st).map((t) => (
                        <span key={t.id}>
                          {t.id} ({t.t})
                        </span>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </Panel>
          <Panel>
            <BarChart
              title="Carga por estación vs. takt"
              categories={loads.map((_, i) => `E${i + 1}`)}
              series={[{ name: 'Carga', color: 'var(--s1)', values: loads }]}
              refs={[{ axis: 'y', value: takt, label: `Takt ${fmt(takt, 1)}`, color: 'var(--bad)' }]}
              height={220}
              yFormat={(v) => fmt(v, 0)}
            />
          </Panel>
          <Panel
            title="Tareas"
            actions={
              <button className="btn ghost sm" onClick={simulate} disabled={!allAssigned}>
                <Play size={14} /> Simular 1 hora de la línea
              </button>
            }
          >
            <table className="table">
              <thead>
                <tr>
                  <th>Tarea</th>
                  <th>Descripción</th>
                  <th className="num">t (s)</th>
                  <th>Precede</th>
                  <th>Estación</th>
                </tr>
              </thead>
              <tbody>
                {TASKS.map((t) => (
                  <tr key={t.id} className={sel === t.id ? 'hl' : ''} onClick={() => setSel(t.id)} style={{ cursor: 'pointer' }}>
                    <td>{t.id}</td>
                    <td>{t.name}</td>
                    <td className="num">{t.t}</td>
                    <td>{t.pred.join(', ') || '—'}</td>
                    <td>{assign[t.id] ? `E${assign[t.id]}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {simOut && (
              <Feedback tone={simOut.out >= simOut.req * 0.97 ? 'good' : 'warn'}>
                En una hora simulada (con variabilidad del 8 %) la línea produjo {simOut.out} piezas; la demanda requiere {fmt(simOut.req, 0)}. Utilización por estación:{' '}
                {simOut.util.map((u, i) => `E${i + 1} ${pct(u, 0)}`).join(', ')}.
              </Feedback>
            )}
          </Panel>
        </div>
      </div>
    </>
  )
}
