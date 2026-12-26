import { useRef, useState } from 'react'
import { RotateCcw, Undo2 } from 'lucide-react'
import { Feedback, Kpi, Panel, ScoreCard, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { fmt } from '../../lib/format'
import { useSaved } from '../../store/progress'

const CELL = 40
const COLS = 24
const ROWS = 14
const M_PER_CELL = 2

interface St {
  id: string
  name: string
  c: number
  r: number
  w: number
  h: number
  fixed?: boolean
}

const INITIAL: St[] = [
  { id: 'A', name: 'Almacén MP', c: 0, r: 5, w: 3, h: 4, fixed: true },
  { id: 'B', name: 'Secador', c: 18, r: 1, w: 2, h: 2 },
  { id: 'C', name: 'Inyectora', c: 6, r: 6, w: 3, h: 3 },
  { id: 'D', name: 'Of. calidad', c: 20, r: 11, w: 3, h: 2 },
  { id: 'E', name: 'Refilado', c: 14, r: 10, w: 2, h: 2 },
  { id: 'F', name: 'Inspección', c: 4, r: 11, w: 2, h: 2 },
  { id: 'G', name: 'Ensamble', c: 11, r: 1, w: 3, h: 2 },
  { id: 'H', name: 'Empaque', c: 5, r: 1, w: 2, h: 2 },
  { id: 'J', name: 'Pañol', c: 21, r: 5, w: 2, h: 2 },
  { id: 'I', name: 'Despacho', c: 21, r: 0, w: 3, h: 3, fixed: true },
]

const ROUTE = ['A', 'B', 'C', 'D', 'C', 'J', 'C', 'E', 'F', 'D', 'F', 'G', 'J', 'G', 'H', 'I']
const NARRATIVE =
  'El operario retira resina del almacén de materia prima y la lleva al secador. Con el material seco va a la inyectora. Lleva la primera pieza a la oficina de calidad para aprobarla y regresa a la inyectora. Va al pañol por una boquilla y vuelve a la inyectora. Lleva el lote a refilado y de ahí a inspección. Desde inspección consulta un criterio en la oficina de calidad y regresa a inspección. Lleva el lote a ensamble, va al pañol por un atornillador y regresa a ensamble. Lleva el lote a empaque y finalmente a despacho.'
const TRIPS_PER_DAY = 12

const center = (s: St) => ({ x: (s.c + s.w / 2) * CELL, y: (s.r + s.h / 2) * CELL })
function distance(layout: St[], route: string[]) {
  let d = 0
  for (let i = 1; i < route.length; i++) {
    const a = layout.find((s) => s.id === route[i - 1])!
    const b = layout.find((s) => s.id === route[i])!
    const ca = center(a)
    const cb = center(b)
    d += ((Math.abs(ca.x - cb.x) + Math.abs(ca.y - cb.y)) / CELL) * M_PER_CELL
  }
  return d
}
const overlaps = (a: St, b: St) => a.c < b.c + b.w && b.c < a.c + a.w && a.r < b.r + b.h && b.r < a.r + a.h

function Plan({
  layout,
  route,
  onStationClick,
  onMove,
  dragEnabled,
}: {
  layout: St[]
  route: string[]
  onStationClick?: (id: string) => void
  onMove?: (id: string, c: number, r: number) => void
  dragEnabled?: boolean
}) {
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ id: string; oc: number; or: number; sx: number; sy: number } | null>(null)
  const [ghost, setGhost] = useState<{ id: string; c: number; r: number } | null>(null)
  const toLocal = (e: React.PointerEvent) => {
    const svg = svgRef.current!
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    return pt.matrixTransform(svg.getScreenCTM()!.inverse())
  }
  const counts = new Map<string, number>()
  for (let i = 1; i < route.length; i++) {
    const k = [route[i - 1], route[i]].sort().join('-')
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  return (
    <div className="canvas scroll-x">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${COLS * CELL} ${ROWS * CELL}`}
        width="100%"
        style={{ minWidth: 640, touchAction: 'none' }}
        onPointerMove={(e) => {
          if (!drag.current) return
          const p = toLocal(e)
          const d = drag.current
          setGhost({ id: d.id, c: Math.round(d.oc + (p.x - d.sx) / CELL), r: Math.round(d.or + (p.y - d.sy) / CELL) })
        }}
        onPointerUp={() => {
          if (drag.current && ghost) onMove?.(ghost.id, ghost.c, ghost.r)
          drag.current = null
          setGhost(null)
        }}
        role="img"
        aria-label="Plano de planta"
      >
        {Array.from({ length: COLS + 1 }).map((_, i) => (
          <line key={'v' + i} x1={i * CELL} x2={i * CELL} y1={0} y2={ROWS * CELL} stroke="var(--rule-2)" />
        ))}
        {Array.from({ length: ROWS + 1 }).map((_, i) => (
          <line key={'h' + i} y1={i * CELL} y2={i * CELL} x1={0} x2={COLS * CELL} stroke="var(--rule-2)" />
        ))}
        {[...counts.entries()].map(([k, n]) => {
          const [a, b] = k.split('-').map((id) => center(layout.find((s) => s.id === id)!))
          return <path key={k} d={`M${a.x},${a.y} H${b.x} V${b.y}`} fill="none" stroke="var(--s8)" strokeWidth={2 + n * 2} opacity={0.55} strokeLinejoin="round" />
        })}
        {layout.map((s) => {
          const g = ghost?.id === s.id ? ghost : null
          const c = g ? g.c : s.c
          const r = g ? g.r : s.r
          return (
            <g
              key={s.id}
              transform={`translate(${c * CELL},${r * CELL})`}
              onPointerDown={(e) => {
                if (dragEnabled && !s.fixed) {
                  const p = toLocal(e)
                  drag.current = { id: s.id, oc: s.c, or: s.r, sx: p.x, sy: p.y }
                }
              }}
              onClick={() => onStationClick?.(s.id)}
              style={{ cursor: onStationClick ? 'pointer' : dragEnabled && !s.fixed ? 'grab' : 'default' }}
            >
              <rect width={s.w * CELL} height={s.h * CELL} rx={4} fill={s.fixed ? 'var(--paper-2)' : '#fff'} stroke="var(--ink)" strokeWidth={1.5} strokeDasharray={g ? '5 4' : undefined} />
              <text x={(s.w * CELL) / 2} y={(s.h * CELL) / 2 - 7} textAnchor="middle" fontSize={12} fontWeight={700}>
                {s.id}
              </text>
              <text x={(s.w * CELL) / 2} y={(s.h * CELL) / 2 + 9} textAnchor="middle" fontSize={10.5}>
                {s.name}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export default function Espagueti() {
  const [tab, setTab] = useState<'trazar' | 'redisenar'>('trazar')
  const [trace, setTrace] = useState<string[]>([])
  const [layout, setLayout] = useSaved<St[]>('espagueti:layout', INITIAL)
  const [warn, setWarn] = useState('')
  const [checked, setChecked] = useState(false)
  const { submit } = useScore()

  const base = distance(INITIAL, ROUTE)
  const now = distance(layout, ROUTE)
  const reduction = 1 - now / base
  let match = 0
  for (let i = 0; i < Math.min(trace.length, ROUTE.length); i++) if (trace[i] === ROUTE[i]) match++
  const traceScore = (match / ROUTE.length) * 100 - Math.max(0, trace.length - ROUTE.length) * 5
  const redesignScore = Math.min(1, Math.max(0, reduction) / 0.45) * 100
  const total = Math.max(0, traceScore) * 0.3 + redesignScore * 0.7

  const move = (id: string, c: number, r: number) => {
    const s = layout.find((x) => x.id === id)!
    const moved = { ...s, c, r }
    if (c < 0 || r < 0 || c + s.w > COLS || r + s.h > ROWS) return setWarn('La estación debe quedar dentro del edificio.')
    if (layout.some((o) => o.id !== id && overlaps(moved, o))) return setWarn('Dos estaciones no pueden ocupar el mismo espacio.')
    setWarn('')
    setChecked(false)
    setLayout(layout.map((x) => (x.id === id ? moved : x)))
  }

  return (
    <>
      <Theory>
        <h4>Diagrama de espagueti</h4>
        <p>Se dibuja sobre el plano el recorrido real de una persona o un producto. Las líneas enredadas revelan transporte y movimiento innecesarios y sugieren cómo reorganizar la planta.</p>
        <h4>Cómo se mide</h4>
        <p>Distancia rectilínea (en “L”, por los pasillos) entre centros de estaciones, sumada en todo el recorrido. Cada celda del plano mide {M_PER_CELL} m.</p>
        <h4>Principios para rediseñar</h4>
        <ul>
          <li>Ubica en secuencia las estaciones del flujo principal.</li>
          <li>Acerca los puntos de apoyo que se visitan varias veces (calidad, pañol).</li>
          <li>Almacén de materia prima y despacho están fijos junto a los muelles.</li>
        </ul>
        <h4>Cómo usar el simulador</h4>
        <p>Primero traza el recorrido observado haciendo clic en las estaciones en orden. Después arrastra las estaciones para acortarlo al menos 45 %.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'trazar', label: '1. Trazar el recorrido observado' },
          { id: 'redisenar', label: '2. Rediseñar el layout' },
        ]}
      />
      {tab === 'trazar' && (
        <div className="side-layout wide" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px' }}>
          <Plan layout={INITIAL} route={trace} onStationClick={(id) => setTrace([...trace, id])} />
          <div className="stack">
            <Panel title="Hoja de observación">
              <p className="small">{NARRATIVE}</p>
            </Panel>
            <Panel title={`Tu recorrido (${trace.length} puntos)`}>
              <p className="num" style={{ wordBreak: 'break-word' }}>
                {trace.length ? trace.join(' → ') : <span className="muted">Haz clic en la primera estación.</span>}
              </p>
              <div className="row">
                <button className="btn ghost sm" onClick={() => setTrace(trace.slice(0, -1))} disabled={!trace.length}>
                  <Undo2 size={14} /> Deshacer
                </button>
                <button className="btn ghost sm" onClick={() => setTrace([])}>
                  <RotateCcw size={14} /> Borrar
                </button>
              </div>
              {trace.length >= ROUTE.length && (
                <Feedback tone={match === ROUTE.length ? 'good' : 'warn'}>
                  {match} de {ROUTE.length} puntos coinciden con la observación. Distancia del recorrido trazado: {fmt(distance(INITIAL, trace), 0)} m.
                </Feedback>
              )}
            </Panel>
          </div>
        </div>
      )}
      {tab === 'redisenar' && (
        <div className="side-layout wide" style={{ gridTemplateColumns: 'minmax(0,1fr) 320px' }}>
          <div className="stack">
            <Plan layout={layout} route={ROUTE} onMove={move} dragEnabled />
            {warn && <Feedback tone="warn">{warn}</Feedback>}
          </div>
          <div className="stack">
            <div className="kpis" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <Kpi label="Recorrido actual" value={`${fmt(base, 0)} m`} sub={`${fmt((base * TRIPS_PER_DAY) / 1000, 1)} km/día`} />
              <Kpi label="Recorrido propuesto" value={`${fmt(now, 0)} m`} sub={`${fmt((now * TRIPS_PER_DAY) / 1000, 1)} km/día`} />
              <Kpi label="Reducción" value={`${fmt(reduction * 100, 0)} %`} tone={reduction >= 0.45 ? 'good' : reduction > 0.2 ? 'warn' : 'bad'} sub="meta: 45 %" />
              <Kpi label="Tiempo ahorrado" value={`${fmt((((base - now) * TRIPS_PER_DAY) / 1.2 / 60) * 1, 0)} min/día`} sub="caminando a 1,2 m/s" />
            </div>
            <button
              className="btn"
              onClick={() => {
                setChecked(true)
                submit(total)
              }}
            >
              Evaluar rediseño
            </button>
            <button className="btn ghost" onClick={() => setLayout(INITIAL)}>
              <RotateCcw size={15} /> Volver al layout original
            </button>
            {checked && <ScoreCard score={total} detail={`Trazado ${Math.round(Math.max(0, traceScore))}/100 (30 %) · rediseño ${Math.round(redesignScore)}/100 (70 %)`} />}
            <p className="small muted">Arrastra las estaciones blancas. El grosor de cada línea indica cuántas veces se recorre ese tramo.</p>
          </div>
        </div>
      )}
    </>
  )
}
