import type { LineSim } from './lineSim'
import { useWidth } from '../charts/useWidth'
import { STATUS_STYLE } from './status'

/** Vista animada de una línea serial: estaciones, buffers con inventario y producto terminado */
export function LineView({ sim, highlight, showRaw = true, kanban }: { sim: LineSim; highlight?: number; showRaw?: boolean; kanban?: boolean }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const n = sim.cfg.stations.length
  const slots = n * 2 + 1
  const unit = width / slots
  const bw = Math.min(120, unit * 1.15)
  const h = 150
  const cy = 66
  const triangle = (x: number, count: number, label: string, cap?: number) => (
    <g transform={`translate(${x},${cy})`}>
      <path d="M-16,14 L0,-14 L16,14 Z" fill={count > 0 ? 'var(--signal)' : '#fff'} stroke="var(--ink)" strokeWidth={1.5} />
      <text y={9} textAnchor="middle" fontSize={11} fontWeight={800}>
        I
      </text>
      <text y={34} textAnchor="middle" fontSize={13} fontWeight={700} className="num">
        {count}
        {cap !== undefined && Number.isFinite(cap) ? ` / ${cap}` : ''}
      </text>
      <text y={50} textAnchor="middle" fontSize={10} fill="var(--ink-2)">
        {label}
      </text>
      {Array.from({ length: Math.min(count, 12) }).map((_, k) => (
        <rect key={k} x={-15 + (k % 6) * 5} y={-34 - Math.floor(k / 6) * 6} width={4} height={4} fill="var(--ink-2)" />
      ))}
    </g>
  )
  return (
    <div ref={ref} className="canvas" style={{ padding: 0 }}>
      <svg width={width} height={h} role="img" aria-label="Estado de la línea de producción">
        <line x1={unit * 0.5} x2={width - unit * 0.5} y1={cy} y2={cy} stroke="var(--rule)" strokeWidth={3} />
        {showRaw && triangle(unit * 0.5, sim.raw.length, 'Material')}
        {sim.cfg.stations.map((s, i) => {
          const st = sim.st[i]
          const sty = STATUS_STYLE[st.status]
          const x = unit * (1.5 + i * 2)
          const busy = st.servers.filter((v) => v.job !== null).length
          const isLast = i === n - 1
          const bufCap = sim.cfg.mode === 'pull' ? sim.cfg.limits[i] : sim.cfg.limits[i]
          return (
            <g key={i}>
              <g transform={`translate(${x - bw / 2},${cy - 34})`}>
                <rect width={bw} height={68} rx={6} fill={sty.fill} stroke={highlight === i ? 'var(--bad)' : 'var(--ink)'} strokeWidth={highlight === i ? 3 : 1.5} />
                <text x={bw / 2} y={17} textAnchor="middle" fontSize={11.5} fontWeight={700}>
                  {s.name.length > 16 ? s.name.slice(0, 15) + '…' : s.name}
                </text>
                <text x={bw / 2} y={35} textAnchor="middle" fontSize={10.5} fill={sty.ink} fontWeight={650}>
                  {sty.label}
                </text>
                <text x={bw / 2} y={52} textAnchor="middle" fontSize={10} fill="var(--ink-2)" className="num">
                  {(s.servers ?? 1) > 1 ? `${busy}/${s.servers} ocupados · ` : ''}
                  {st.produced} hechas
                </text>
              </g>
              {kanban && sim.cfg.mode === 'pull' && (
                <text x={x} y={cy + 52} textAnchor="middle" fontSize={10} fill="#173a8f" fontWeight={650}>
                  {sim.cfg.limits[i]} tarjetas
                </text>
              )}
              {triangle(unit * (2.5 + i * 2), sim.buffers[i].length, isLast ? 'Prod. terminado' : 'Buffer', sim.cfg.mode === 'push' ? bufCap : undefined)}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function StatusLegend() {
  return (
    <div className="row small">
      {Object.entries(STATUS_STYLE).map(([k, v]) => (
        <span key={k} className="row" style={{ gap: 5 }}>
          <i style={{ width: 12, height: 12, background: v.fill, border: '1px solid var(--ink-2)', borderRadius: 3, display: 'inline-block' }} />
          {v.label}
        </span>
      ))}
    </div>
  )
}
