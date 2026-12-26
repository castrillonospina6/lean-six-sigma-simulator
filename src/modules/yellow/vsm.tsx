// Dibujo y editor de Value Stream Map compartidos por los módulos de estado actual y futuro
import { Plus, Trash2 } from 'lucide-react'
import { fmt, uid } from '../../lib/format'
import { vsmMetrics, type VsmData, type VsmProcess } from './vsmModel'

function Factory({ x, y, label, sub }: { x: number; y: number; label: string; sub: string }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <path d="M0,60 V20 L25,0 V20 L50,0 V20 L75,0 V20 L100,0 V60 Z" fill="#fff" stroke="var(--ink)" strokeWidth={1.5} />
      <text x={50} y={78} textAnchor="middle" fontSize={11} fontWeight={700}>
        {label.length > 22 ? label.slice(0, 21) + '…' : label}
      </text>
      <text x={50} y={92} textAnchor="middle" fontSize={10.5} fill="var(--ink-2)">
        {sub}
      </text>
    </g>
  )
}

function Truck({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <rect x={0} y={0} width={44} height={22} fill="#fff" stroke="var(--ink)" />
      <path d="M44,6 H56 L62,14 V22 H44 Z" fill="#fff" stroke="var(--ink)" />
      <circle cx={12} cy={25} r={5} fill="var(--ink)" />
      <circle cx={52} cy={25} r={5} fill="var(--ink)" />
      <text x={31} y={44} textAnchor="middle" fontSize={10.5}>
        {label}
      </text>
    </g>
  )
}

/** Dibujo VSM con íconos estándar, cajas de datos y escalera de tiempos */
export function VsmMap({ d, title }: { d: VsmData; title?: string }) {
  const m = vsmMetrics(d)
  const n = d.processes.length
  const colW = 170
  const left = 150
  const W = left + n * colW + 170
  const H = 520
  const py = 230
  const invX = (i: number) => left + i * colW - 30
  return (
    <div className="canvas scroll-x" style={{ background: '#fff' }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title ?? 'Mapa de flujo de valor'} style={{ display: 'block' }}>
        <defs>
          <pattern id="push" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="5" height="10" fill="var(--ink)" />
          </pattern>
          <marker id="vsm-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill="var(--ink)" />
          </marker>
        </defs>
        {title && (
          <text x={16} y={22} fontWeight={750} fontSize={14}>
            {title}
          </text>
        )}
        <Factory x={20} y={40} label={d.supplier} sub={`Entregas: ${d.supplierFreq.toLowerCase()}`} />
        <Factory x={W - 130} y={40} label={d.customer} sub={`${fmt(d.demandMonth, 0)} pzs/mes`} />
        <rect x={W / 2 - 90} y={36} width={180} height={50} fill="#fff" stroke="var(--ink)" strokeWidth={1.5} />
        <text x={W / 2} y={56} textAnchor="middle" fontSize={12} fontWeight={700}>
          Control de producción
        </text>
        <text x={W / 2} y={73} textAnchor="middle" fontSize={10.5} fill="var(--ink-2)">
          MRP · programa semanal
        </text>
        {/* flujo de información */}
        <path d={`M${W / 2 - 90},60 L130,60`} stroke="var(--ink)" fill="none" markerEnd="url(#vsm-arr)" strokeDasharray="0" />
        <path d={`M${W - 130},60 L${W / 2 + 90},60`} stroke="var(--ink)" fill="none" markerEnd="url(#vsm-arr)" />
        <text x={(W / 2 + W - 130) / 2 + 45} y={52} textAnchor="middle" fontSize={10}>
          Pedidos
        </text>
        {d.processes.map((p, i) => {
          const x = left + i * colW + 20
          return <path key={p.id} d={`M${W / 2},86 L${x + 55},${py - 40}`} stroke="var(--ink-3)" fill="none" strokeDasharray="3 3" markerEnd="url(#vsm-arr)" />
        })}
        <Truck x={60} y={py - 70} label={d.supplierFreq} />
        <Truck x={W - 110} y={py - 70} label={d.customerFreq} />
        {/* procesos */}
        {d.processes.map((p, i) => {
          const x = left + i * colW + 20
          const over = p.ct > m.takt
          return (
            <g key={p.id}>
              <rect x={x} y={py - 30} width={110} height={44} fill={over ? 'var(--bad-soft)' : '#fff'} stroke="var(--ink)" strokeWidth={1.5} />
              <text x={x + 55} y={py - 10} textAnchor="middle" fontSize={12} fontWeight={700}>
                {p.name.length > 15 ? p.name.slice(0, 14) + '…' : p.name}
              </text>
              <g transform={`translate(${x + 40},${py + 2})`}>
                <circle cx={6} cy={2} r={3.5} fill="none" stroke="var(--ink)" />
                <path d="M0,12 Q6,4 12,12" fill="none" stroke="var(--ink)" />
                <text x={18} y={10} fontSize={10.5}>
                  {p.ops}
                </text>
              </g>
              <rect x={x} y={py + 14} width={110} height={70} fill="#fff" stroke="var(--ink)" />
              {[`C/T = ${fmt(p.ct, 1)} s`, `C/O = ${fmt(p.co, 0)} min`, `Uptime = ${fmt(p.uptime, 0)} %`, `Operarios = ${p.ops}`].map((t, k) => (
                <text key={k} x={x + 6} y={py + 30 + k * 15} fontSize={10.5} fill={k === 0 && over ? 'var(--bad-ink)' : 'var(--ink)'} fontWeight={k === 0 && over ? 700 : 400}>
                  {t}
                </text>
              ))}
              {p.kaizen && (
                <g transform={`translate(${x + 82},${py - 58})`}>
                  <path d="M0,-14 L5,-5 L15,-8 L9,1 L16,9 L5,8 L0,16 L-4,7 L-15,9 L-9,0 L-15,-8 L-5,-5 Z" fill="var(--signal)" stroke="var(--ink)" />
                  <text x={20} y={4} fontSize={10} fontWeight={700}>
                    {p.kaizen}
                  </text>
                </g>
              )}
            </g>
          )
        })}
        {/* inventarios y flechas */}
        {d.inventory.map((q, i) => {
          const x = i === 0 ? left - 25 : i === n ? left + n * colW + 15 : invX(i) + 5
          const kind = i > 0 && i < n ? d.processes[i].kind : 'push'
          return (
            <g key={i}>
              {kind === 'super' ? (
                <g transform={`translate(${x - 16},${py - 22})`}>
                  <path d="M0,0 H32 V36 H0 M0,12 H32 M0,24 H32" fill="none" stroke="var(--ink)" strokeWidth={1.5} />
                </g>
              ) : kind === 'fifo' ? (
                <g transform={`translate(${x - 22},${py - 12})`}>
                  <path d="M0,0 H44 M0,18 H44" stroke="var(--ink)" strokeWidth={1.5} />
                  <text x={22} y={13} textAnchor="middle" fontSize={10} fontWeight={700}>
                    FIFO
                  </text>
                </g>
              ) : (
                <g transform={`translate(${x},${py - 6})`}>
                  <path d="M-16,14 L0,-14 L16,14 Z" fill="#fff" stroke="var(--ink)" strokeWidth={1.5} />
                  <text y={10} textAnchor="middle" fontSize={11} fontWeight={800}>
                    I
                  </text>
                </g>
              )}
              <text x={x} y={py + 102} textAnchor="middle" fontSize={10.5} className="num">
                {fmt(q, 0)} pzs
              </text>
              {i > 0 && i < n && kind === 'push' && <rect x={x - 30} y={py + 36} width={60} height={8} fill="url(#push)" />}
            </g>
          )
        })}
        {/* escalera de tiempos */}
        {(() => {
          const ly = 410
          const pts: string[] = []
          let cx = left - 40
          d.inventory.forEach((_, i) => {
            const nx = i < n ? left + i * colW + 20 : W - 160
            pts.push(`M${cx},${ly} H${nx}`)
            if (i < n) {
              pts.push(`M${nx},${ly} V${ly + 30} H${nx + 110} V${ly}`)
              cx = nx + 110
            }
          })
          return (
            <g>
              <path d={pts.join(' ')} fill="none" stroke="var(--ink)" strokeWidth={1.5} />
              {d.inventory.map((_, i) => {
                const a = i === 0 ? left - 40 : left + (i - 1) * colW + 130
                const b = i < n ? left + i * colW + 20 : W - 160
                return (
                  <text key={'d' + i} x={(a + b) / 2} y={ly - 6} textAnchor="middle" fontSize={10.5} className="num">
                    {fmt(m.invDays[i], 1)} d
                  </text>
                )
              })}
              {d.processes.map((p, i) => (
                <text key={'c' + i} x={left + i * colW + 75} y={ly + 46} textAnchor="middle" fontSize={10.5} className="num">
                  {fmt(p.ct, 1)} s
                </text>
              ))}
              <rect x={W - 150} y={ly - 22} width={140} height={78} fill="var(--paper)" stroke="var(--ink)" />
              <text x={W - 142} y={ly - 4} fontSize={11} fontWeight={700}>
                Lead time = {fmt(m.leadDays, 1)} d
              </text>
              <text x={W - 142} y={ly + 14} fontSize={11}>
                VA = {fmt(m.va, 0)} s
              </text>
              <text x={W - 142} y={ly + 32} fontSize={11}>
                % VA = {fmt(m.pce * 100, 3)} %
              </text>
              <text x={W - 142} y={ly + 50} fontSize={11}>
                Takt = {fmt(m.takt, 1)} s
              </text>
            </g>
          )
        })()}
      </svg>
    </div>
  )
}

/** Editor tabular del mapa */
export function VsmEditor({ d, onChange }: { d: VsmData; onChange: (d: VsmData) => void }) {
  const setP = (i: number, patch: Partial<VsmProcess>) => onChange({ ...d, processes: d.processes.map((p, k) => (k === i ? { ...p, ...patch } : p)) })
  const num = (v: string) => (v === '' ? 0 : Number(v))
  return (
    <div className="stack">
      <div className="grid g4" style={{ gap: 8 }}>
        <label className="field">
          <span>Demanda (pzs/mes)</span>
          <input type="number" value={d.demandMonth} onChange={(e) => onChange({ ...d, demandMonth: num(e.target.value) })} />
        </label>
        <label className="field">
          <span>Días hábiles/mes</span>
          <input type="number" value={d.daysMonth} onChange={(e) => onChange({ ...d, daysMonth: num(e.target.value) })} />
        </label>
        <label className="field">
          <span>Tiempo disponible/día (s)</span>
          <input type="number" value={d.availPerDay} onChange={(e) => onChange({ ...d, availPerDay: num(e.target.value) })} />
        </label>
        <label className="field">
          <span>Inventario de materia prima (pzs)</span>
          <input type="number" value={d.inventory[0]} onChange={(e) => onChange({ ...d, inventory: d.inventory.map((q, k) => (k === 0 ? num(e.target.value) : q)) })} />
        </label>
      </div>
      <div className="scroll-x">
        <table className="table">
          <thead>
            <tr>
              <th>#</th>
              <th>Proceso</th>
              <th className="num">C/T (s)</th>
              <th className="num">C/O (min)</th>
              <th className="num">Uptime (%)</th>
              <th className="num">Operarios</th>
              <th className="num">Inventario después (pzs)</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {d.processes.map((p, i) => (
              <tr key={p.id}>
                <td>{i + 1}</td>
                <td>
                  <input value={p.name} onChange={(e) => setP(i, { name: e.target.value })} aria-label="Nombre del proceso" />
                </td>
                <td>
                  <input type="number" value={p.ct} onChange={(e) => setP(i, { ct: num(e.target.value) })} aria-label="Tiempo de ciclo" />
                </td>
                <td>
                  <input type="number" value={p.co} onChange={(e) => setP(i, { co: num(e.target.value) })} aria-label="Cambio de referencia" />
                </td>
                <td>
                  <input type="number" value={p.uptime} onChange={(e) => setP(i, { uptime: num(e.target.value) })} aria-label="Uptime" />
                </td>
                <td>
                  <input type="number" value={p.ops} onChange={(e) => setP(i, { ops: num(e.target.value) })} aria-label="Operarios" />
                </td>
                <td>
                  <input
                    type="number"
                    value={d.inventory[i + 1]}
                    onChange={(e) => onChange({ ...d, inventory: d.inventory.map((q, k) => (k === i + 1 ? num(e.target.value) : q)) })}
                    aria-label="Inventario después"
                  />
                </td>
                <td>
                  <button
                    className="btn ghost icon sm"
                    aria-label="Quitar proceso"
                    onClick={() => onChange({ ...d, processes: d.processes.filter((_, k) => k !== i), inventory: d.inventory.filter((_, k) => k !== i + 1) })}
                    disabled={d.processes.length <= 1}
                  >
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <button
          className="btn ghost sm"
          onClick={() => onChange({ ...d, processes: [...d.processes, { id: uid('p'), name: 'Nuevo proceso', ct: 30, co: 0, uptime: 100, ops: 1, kind: 'push' }], inventory: [...d.inventory, 0] })}
        >
          <Plus size={14} /> Agregar proceso
        </button>
      </div>
    </div>
  )
}
