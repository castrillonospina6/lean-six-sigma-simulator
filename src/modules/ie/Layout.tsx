import { useMemo, useState } from 'react'
import { RotateCcw, Send, Shuffle, Wand2 } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { fmt } from '../../lib/format'

const DEPTS = [
  { id: 'R', name: 'Recepción de materia prima', short: 'Recepción de MP' },
  { id: 'S', name: 'Secado de resina', short: 'Secado de resina' },
  { id: 'I', name: 'Inyección', short: 'Inyección' },
  { id: 'E', name: 'Ensamble', short: 'Ensamble' },
  { id: 'Q', name: 'Laboratorio de calidad', short: 'Lab. de calidad' },
  { id: 'P', name: 'Empaque', short: 'Empaque' },
  { id: 'A', name: 'Almacén de producto terminado', short: 'Almacén de PT' },
  { id: 'M', name: 'Mantenimiento', short: 'Mantenimiento' },
]
const FLOWS: [string, string, number][] = [
  ['R', 'S', 40],
  ['S', 'I', 45],
  ['I', 'E', 60],
  ['E', 'Q', 30],
  ['I', 'Q', 20],
  ['Q', 'P', 35],
  ['E', 'P', 25],
  ['P', 'A', 50],
  ['R', 'A', 10],
  ['M', 'I', 15],
  ['M', 'E', 5],
]
type Rel = 'A' | 'E' | 'I' | 'O' | 'U' | 'X'
const REL: Record<string, { r: Rel; why: string }> = {
  'I-E': { r: 'A', why: 'flujo principal de piezas' },
  'P-A': { r: 'A', why: 'flujo principal de producto' },
  'S-I': { r: 'A', why: 'resina seca se enfría si viaja' },
  'R-S': { r: 'A', why: 'flujo de resina' },
  'Q-P': { r: 'E', why: 'liberación de lotes' },
  'E-Q': { r: 'E', why: 'muestreo' },
  'E-P': { r: 'I', why: 'flujo secundario' },
  'I-Q': { r: 'I', why: 'primera pieza' },
  'M-I': { r: 'I', why: 'cambios de molde' },
  'R-A': { r: 'O', why: 'retorno de tarimas' },
  'M-E': { r: 'O', why: 'herramientas' },
  'M-Q': { r: 'X', why: 'polvo y vibración del esmeril afectan la metrología' },
  'M-S': { r: 'X', why: 'chispas cerca de polvo de resina: riesgo de incendio' },
}
const rel = (a: string, b: string) => REL[`${a}-${b}`] ?? REL[`${b}-${a}`] ?? { r: 'U' as Rel, why: '' }
const REL_COLOR: Record<Rel, string> = { A: '#15233f', E: '#3b6e8f', I: '#7d9db3', O: '#c3ccd3', U: 'transparent', X: 'var(--bad)' }

const COLS = 4
const ROWS = 2
const W = 20
const H = 15
const slotXY = (s: number) => ({ x: (s % COLS) * W + W / 2, y: Math.floor(s / COLS) * H + H / 2 })
const dist = (a: number, b: number) => {
  const p = slotXY(a)
  const q = slotXY(b)
  return Math.abs(p.x - q.x) + Math.abs(p.y - q.y)
}
const adjacent = (a: number, b: number) => {
  const ca = a % COLS
  const ra = Math.floor(a / COLS)
  const cb = b % COLS
  const rb = Math.floor(b / COLS)
  return Math.abs(ca - cb) + Math.abs(ra - rb) === 1
}
/** layout[slot] = id de departamento */
function cost(layout: string[]) {
  const pos = Object.fromEntries(layout.map((d, s) => [d, s]))
  return FLOWS.reduce((c, [a, b, f]) => c + f * dist(pos[a], pos[b]), 0)
}
function slp(layout: string[]) {
  const pos = Object.fromEntries(layout.map((d, s) => [d, s]))
  const pairs = Object.keys(REL).map((k) => k.split('-'))
  const aPairs = pairs.filter(([a, b]) => rel(a, b).r === 'A')
  const aOk = aPairs.filter(([a, b]) => adjacent(pos[a], pos[b])).length
  const xBad = pairs.filter(([a, b]) => rel(a, b).r === 'X' && adjacent(pos[a], pos[b])).length
  return { aOk, aTotal: aPairs.length, xBad }
}
function permute(arr: string[]): string[][] {
  if (arr.length <= 1) return [arr]
  const out: string[][] = []
  arr.forEach((x, i) => permute([...arr.slice(0, i), ...arr.slice(i + 1)]).forEach((p) => out.push([x, ...p])))
  return out
}
const BEST = (() => {
  let best = Infinity
  for (const p of permute(DEPTS.map((d) => d.id))) best = Math.min(best, cost(p))
  return best
})()
const INITIAL = ['Q', 'A', 'S', 'M', 'I', 'R', 'P', 'E']

export default function Layout() {
  const [layout, setLayout] = useState<string[]>(INITIAL)
  const [sel, setSel] = useState<number | null>(null)
  const [log, setLog] = useState<string[]>([])
  const [usedCraft, setUsedCraft] = useState(false)
  const [done, setDone] = useState<number | null>(null)
  const { submit } = useScore()
  const c = cost(layout)
  const s = slp(layout)
  const pos = useMemo(() => Object.fromEntries(layout.map((d, i) => [d, i])), [layout])
  const maxF = Math.max(...FLOWS.map((f) => f[2]))

  const swap = (a: number, b: number, l = layout) => {
    const n = [...l]
    ;[n[a], n[b]] = [n[b], n[a]]
    return n
  }
  const click = (slot: number) => {
    if (sel === null) setSel(slot)
    else {
      if (sel !== slot) {
        setLayout(swap(sel, slot))
        setDone(null)
      }
      setSel(null)
    }
  }
  const craftStep = () => {
    let best = { c: c, l: layout, msg: '' }
    for (let i = 0; i < 8; i++)
      for (let j = i + 1; j < 8; j++) {
        const n = swap(i, j)
        const cc = cost(n)
        if (cc < best.c) best = { c: cc, l: n, msg: `Intercambiar ${layout[i]} ↔ ${layout[j]}: ${fmt(c, 0)} → ${fmt(cc, 0)}` }
      }
    setUsedCraft(true)
    setDone(null)
    if (best.l === layout) setLog([...log, 'Ningún intercambio de dos áreas mejora: óptimo local de CRAFT.'])
    else {
      setLayout(best.l)
      setLog([...log, best.msg])
    }
  }
  const deliver = () => {
    const sc = Math.min(100, 70 * (BEST / c) + (s.aOk / s.aTotal) * 20 + (s.xBad === 0 ? 10 : 0))
    const fin = usedCraft ? Math.min(75, sc) : sc
    setDone(fin)
    submit(fin)
  }

  const PX = 9
  return (
    <>
      <Theory>
        <h4>Distribución de planta</h4>
        <p>Un buen layout minimiza el manejo de materiales, que no agrega valor, y respeta las relaciones cualitativas entre áreas (seguridad, ruido, supervisión).</p>
        <Formula>Costo = Σ flujoᵢⱼ × distanciaᵢⱼ (rectilínea: |Δx| + |Δy|)</Formula>
        <h4>Planeación sistemática (SLP, Muther)</h4>
        <p>Cada par de áreas recibe una letra: A absolutamente necesario que estén cerca, E especialmente importante, I importante, O ordinario, U sin importancia, X indeseable.</p>
        <h4>CRAFT</h4>
        <p>Heurística de mejora: evalúa todos los intercambios de dos áreas y aplica el que más reduce el costo, hasta que ninguno mejora. Rápida, pero puede quedar atrapada en un óptimo local.</p>
        <p>
          Reto: reorganiza las 8 áreas (haz clic en una y luego en otra para intercambiarlas) para minimizar el costo de manejo sin poner juntas áreas con relación X. Usar CRAFT limita el puntaje a
          75.
        </p>
      </Theory>
      <div className="stack">
        <div className="stack">
          <Panel
            title="Planta (80 m × 30 m): clic en dos áreas para intercambiarlas"
            actions={
              <div className="row">
                <button className="btn ghost sm" onClick={craftStep}>
                  <Wand2 size={14} /> Paso CRAFT
                </button>
                <button
                  className="btn ghost sm"
                  onClick={() => {
                    setLayout([...layout].sort(() => Math.random() - 0.5))
                    setDone(null)
                  }}
                >
                  <Shuffle size={14} /> Aleatorio
                </button>
                <button
                  className="btn ghost sm"
                  onClick={() => {
                    setLayout(INITIAL)
                    setLog([])
                    setUsedCraft(false)
                    setDone(null)
                  }}
                >
                  <RotateCcw size={14} /> Inicial
                </button>
              </div>
            }
          >
            <svg viewBox={`0 0 ${COLS * W * PX + 2} ${ROWS * H * PX + 2}`} width="100%" role="img" aria-label="Distribución de planta">
              {layout.map((d, slot) => {
                const x = (slot % COLS) * W * PX + 1
                const y = Math.floor(slot / COLS) * H * PX + 1
                const dep = DEPTS.find((k) => k.id === d)!
                return (
                  <g
                    key={slot}
                    onClick={() => click(slot)}
                    style={{ cursor: 'pointer' }}
                    role="button"
                    tabIndex={0}
                    aria-label={`${dep.name} en la posición ${slot + 1}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        click(slot)
                      }
                    }}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={W * PX}
                      height={H * PX}
                      fill={sel === slot ? 'var(--signal-soft)' : 'var(--sheet)'}
                      stroke={sel === slot ? 'var(--signal)' : 'var(--ink)'}
                      strokeWidth={sel === slot ? 4 : 1.5}
                    />
                  </g>
                )
              })}
              {FLOWS.map(([a, b, f]) => {
                const p = slotXY(pos[a])
                const q = slotXY(pos[b])
                return (
                  <path
                    key={a + b}
                    d={`M${p.x * PX + 1},${p.y * PX + 1} L${q.x * PX + 1},${q.y * PX + 1}`}
                    fill="none"
                    stroke="var(--s1)"
                    strokeOpacity={0.55}
                    strokeWidth={2 + (f / maxF) * 8}
                    strokeLinecap="round"
                    pointerEvents="none"
                  />
                )
              })}
              {layout.map((d, slot) => {
                const x = (slot % COLS) * W * PX + 1
                const y = Math.floor(slot / COLS) * H * PX + 1
                const dep = DEPTS.find((k) => k.id === d)!
                return (
                  <g key={`l${slot}`} pointerEvents="none" style={{ paintOrder: 'stroke' }} stroke="var(--sheet)" strokeWidth={4} strokeLinejoin="round">
                    <text x={x + 12} y={y + 30} fontSize={24} fontWeight={800}>
                      {d}
                    </text>
                    <text x={x + 12} y={y + 50} fontSize={13}>
                      {dep.short}
                    </text>
                  </g>
                )
              })}
              {Object.entries(REL)
                .filter(([, v]) => v.r === 'X')
                .map(([k]) => {
                  const [a, b] = k.split('-')
                  if (!adjacent(pos[a], pos[b])) return null
                  const p = slotXY(pos[a])
                  const q = slotXY(pos[b])
                  return (
                    <text key={k} x={((p.x + q.x) / 2) * PX} y={((p.y + q.y) / 2) * PX + 8} fontSize={30} fontWeight={900} fill="var(--bad)" textAnchor="middle" pointerEvents="none">
                      ✕
                    </text>
                  )
                })}
            </svg>
            <p className="small muted">El grosor de cada línea es proporcional a los viajes por día. Una ✕ roja marca dos áreas con relación X puestas lado a lado.</p>
          </Panel>
          <div className="kpis">
            <Kpi label="Costo de manejo" value={`${fmt(c, 0)} m·viaje/día`} tone={c <= BEST * 1.02 ? 'good' : c <= BEST * 1.2 ? 'warn' : 'bad'} />
            <Kpi label="Óptimo global" value={done !== null ? `${fmt(BEST, 0)}` : 'oculto'} />
            <Kpi label="Pares A adyacentes" value={`${s.aOk} / ${s.aTotal}`} tone={s.aOk === s.aTotal ? 'good' : 'warn'} />
            <Kpi label="Relaciones X violadas" value={s.xBad} tone={s.xBad ? 'bad' : 'good'} />
          </div>
          <div>
            <button className="btn" onClick={deliver}>
              <Send size={16} /> Entregar distribución
            </button>
          </div>
          {done !== null && (
            <ScoreCard
              score={done}
              detail={`Costo ${fmt(c, 0)} vs. óptimo ${fmt(BEST, 0)} · ${s.aOk}/${s.aTotal} pares A juntos · ${s.xBad} relaciones X violadas${usedCraft ? ' · con CRAFT (máx. 75)' : ''}`}
            />
          )}
          {log.length > 0 && (
            <Panel title="Bitácora de CRAFT">
              <ol className="small">
                {log.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ol>
            </Panel>
          )}
        </div>
        <div className="grid g2">
          <Panel title="Diagrama de relaciones (SLP)">
            <div className="scroll-x">
              <table className="table" style={{ fontSize: 12 }}>
                <thead>
                  <tr>
                    <th></th>
                    {DEPTS.map((d) => (
                      <th key={d.id} className="num">
                        {d.id}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {DEPTS.map((a, i) => (
                    <tr key={a.id}>
                      <th>{a.id}</th>
                      {DEPTS.map((b, j) => {
                        if (j <= i) return <td key={b.id}></td>
                        const r = rel(a.id, b.id)
                        return (
                          <td
                            key={b.id}
                            title={r.why}
                            style={{
                              textAlign: 'center',
                              fontWeight: 800,
                              background: r.r === 'U' ? undefined : REL_COLOR[r.r],
                              color: r.r === 'A' || r.r === 'E' || r.r === 'X' ? '#fff' : 'var(--ink)',
                            }}
                          >
                            {r.r}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="small mt">
              {layout.map((d, slot) => {
                const x = (slot % COLS) * W * PX + 1
                const y = Math.floor(slot / COLS) * H * PX + 1
                const dep = DEPTS.find((k) => k.id === d)!
                return (
                  <g key={`l${slot}`} pointerEvents="none" style={{ paintOrder: 'stroke' }} stroke="var(--sheet)" strokeWidth={4} strokeLinejoin="round">
                    <text x={x + 12} y={y + 30} fontSize={24} fontWeight={800}>
                      {d}
                    </text>
                    <text x={x + 12} y={y + 50} fontSize={13}>
                      {dep.short}
                    </text>
                  </g>
                )
              })}
              {Object.entries(REL)
                .filter(([, v]) => v.r === 'X')
                .map(([k, v]) => (
                  <li key={k}>
                    <strong>{k} (X):</strong> {v.why}
                  </li>
                ))}
            </ul>
          </Panel>
          <Panel title="Matriz desde-hacia (viajes por día)">
            <table className="table" style={{ fontSize: 12 }}>
              <thead>
                <tr>
                  <th>Par</th>
                  <th className="num">Viajes</th>
                  <th className="num">Distancia (m)</th>
                  <th className="num">Costo</th>
                </tr>
              </thead>
              <tbody>
                {[...FLOWS]
                  .sort((x, y) => y[2] * dist(pos[y[0]], pos[y[1]]) - x[2] * dist(pos[x[0]], pos[x[1]]))
                  .map(([a, b, f]) => (
                    <tr key={a + b}>
                      <td>
                        {a} – {b}
                      </td>
                      <td className="num">{f}</td>
                      <td className="num">{dist(pos[a], pos[b])}</td>
                      <td className="num">{fmt(f * dist(pos[a], pos[b]), 0)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </Panel>
        </div>
        {usedCraft && (
          <Feedback tone="info">CRAFT solo prueba intercambios de dos áreas. Compara su resultado con el óptimo global al entregar: a veces hace falta mover tres áreas a la vez.</Feedback>
        )}
      </div>
    </>
  )
}
