import { useMemo, useState, type ReactNode } from 'react'
import { fmt } from '../../lib/format'
import { niceTicks } from './scales'
import { useWidth } from './useWidth'

export type Scale = (v: number) => number
const linear =
  (d0: number, d1: number, r0: number, r1: number): Scale =>
  (v) =>
    r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0)

export interface Pt {
  x: number
  y: number
  label?: string
}
export interface Series {
  name: string
  color: string
  points: Pt[]
  type?: 'line' | 'scatter' | 'step' | 'area' | 'bar'
  dashed?: boolean
  width?: number
  r?: number
  showPoints?: boolean
  pointColor?: (p: Pt, i: number) => string | undefined
  barWidth?: number
  hideInLegend?: boolean
  opacity?: number
}
export interface RefLine {
  axis: 'x' | 'y'
  value: number
  label?: string
  color?: string
  dashed?: boolean
}
export interface Band {
  axis: 'x' | 'y'
  from: number
  to: number
  color: string
}

interface XYProps {
  series: Series[]
  refs?: RefLine[]
  bands?: Band[]
  xDomain?: [number, number]
  yDomain?: [number, number]
  height?: number
  xLabel?: string
  yLabel?: string
  xFormat?: (v: number) => string
  yFormat?: (v: number) => string
  xTicks?: number[]
  legend?: boolean
  title?: ReactNode
  onClick?: (x: number, y: number) => void
  overlay?: (sx: Scale, sy: Scale, dims: { w: number; h: number; ml: number; mt: number }) => ReactNode
  zeroY?: boolean
}

export function XYChart({
  series,
  refs = [],
  bands = [],
  xDomain,
  yDomain,
  height = 280,
  xLabel,
  yLabel,
  xFormat = (v) => fmt(v, 2),
  yFormat = (v) => fmt(v, 2),
  xTicks,
  legend = true,
  title,
  onClick,
  overlay,
  zeroY,
}: XYProps) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<{ s: Series; p: Pt; px: number; py: number } | null>(null)
  const ml = 52
  const mr = refs.some((r) => r.axis === 'y' && r.label) ? 64 : 16
  const mt = 12
  const mb = xLabel ? 44 : 28
  const w = width - ml - mr
  const h = height - mt - mb

  const [x0, x1, y0, y1] = useMemo(() => {
    const xs: number[] = []
    const ys: number[] = []
    series.forEach((s) =>
      s.points.forEach((p) => {
        if (Number.isFinite(p.x)) xs.push(p.x)
        if (Number.isFinite(p.y)) ys.push(p.y)
      }),
    )
    refs.forEach((r) => (r.axis === 'y' ? ys : xs).push(r.value))
    let ya = yDomain ? yDomain[0] : Math.min(...ys)
    let yb = yDomain ? yDomain[1] : Math.max(...ys)
    if (!yDomain) {
      if (zeroY || series.some((s) => s.type === 'bar' || s.type === 'area')) ya = Math.min(0, ya)
      const pad = (yb - ya) * 0.08 || 1
      yb += pad
      if (ya !== 0) ya -= pad
    }
    let xa = xDomain ? xDomain[0] : Math.min(...xs)
    let xb = xDomain ? xDomain[1] : Math.max(...xs)
    const bw = Math.max(0, ...series.filter((s) => s.type === 'bar').map((s) => s.barWidth ?? 0))
    if (!xDomain && bw) {
      xa -= bw / 2
      xb += bw / 2
    }
    if (!Number.isFinite(xa)) [xa, xb] = [0, 1]
    if (!Number.isFinite(ya)) [ya, yb] = [0, 1]
    return [xa, xb === xa ? xa + 1 : xb, ya, yb === ya ? ya + 1 : yb]
  }, [series, refs, xDomain, yDomain, zeroY])

  const sx = linear(x0, x1, 0, w)
  const sy = linear(y0, y1, h, 0)
  const xt = xTicks ?? niceTicks(x0, x1, Math.max(3, Math.floor(w / 80)))
  const yt = niceTicks(y0, y1, Math.max(3, Math.floor(h / 45)))

  const pathOf = (s: Series) => {
    const pts = s.points.filter((p) => Number.isFinite(p.y) && Number.isFinite(p.x))
    if (!pts.length) return ''
    if (s.type === 'step') return pts.map((p, i) => (i === 0 ? `M${sx(p.x)},${sy(p.y)}` : `H${sx(p.x)}V${sy(p.y)}`)).join('')
    return pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x)},${sy(p.y)}`).join('')
  }

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const rect = (e.currentTarget as SVGRectElement).getBoundingClientRect()
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top
    let best: typeof hover = null
    let bd = Infinity
    for (const s of series) {
      const lineLike = s.type === 'line' || s.type === 'step' || s.type === 'area' || s.type === undefined
      for (const p of s.points) {
        if (!Number.isFinite(p.y)) continue
        const px = sx(p.x)
        const py = sy(p.y)
        const d = lineLike ? Math.abs(px - mx) * 3 + Math.abs(py - my) * 0.3 : Math.hypot(px - mx, py - my)
        if (d < bd) {
          bd = d
          best = { s, p, px, py }
        }
      }
    }
    setHover(bd < 90 ? best : null)
  }

  const legendItems = series.filter((s) => !s.hideInLegend)

  return (
    <div className="chart-wrap" ref={ref}>
      {title && <div className="chart-title">{title}</div>}
      {legend && legendItems.length > 1 && (
        <div className="chart-legend">
          {legendItems.map((s) => (
            <span key={s.name}>
              <i style={{ background: s.color, height: s.type === 'line' || s.type === 'step' ? 3 : 10, verticalAlign: s.type === 'line' ? 3 : -1 }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
      <svg width={width} height={height} role="img" aria-label={typeof title === 'string' ? title : 'Gráfico'}>
        <g transform={`translate(${ml},${mt})`}>
          {bands.map((b, i) =>
            b.axis === 'y' ? (
              <rect
                key={i}
                x={0}
                width={w}
                y={sy(Math.min(y1, Math.max(b.from, b.to)))}
                height={Math.max(0, Math.abs(sy(Math.max(y0, Math.min(b.from, b.to))) - sy(Math.min(y1, Math.max(b.from, b.to)))))}
                fill={b.color}
              />
            ) : (
              <rect
                key={i}
                y={0}
                height={h}
                x={sx(Math.max(x0, Math.min(b.from, b.to)))}
                width={Math.max(0, sx(Math.min(x1, Math.max(b.from, b.to))) - sx(Math.max(x0, Math.min(b.from, b.to))))}
                fill={b.color}
              />
            ),
          )}
          {yt.map((t) => (
            <g key={'y' + t}>
              <line x1={0} x2={w} y1={sy(t)} y2={sy(t)} stroke="var(--grid)" />
              <text x={-8} y={sy(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--ink-2)" className="num">
                {yFormat(t)}
              </text>
            </g>
          ))}
          {xt.map((t) => (
            <text key={'x' + t} x={sx(t)} y={h + 16} textAnchor="middle" fontSize={11} fill="var(--ink-2)" className="num">
              {xFormat(t)}
            </text>
          ))}
          <line x1={0} x2={w} y1={sy(Math.max(y0, Math.min(y1, 0)))} y2={sy(Math.max(y0, Math.min(y1, 0)))} stroke="var(--axis)" />
          {xLabel && (
            <text x={w / 2} y={h + 36} textAnchor="middle" fontSize={12} fill="var(--ink-2)">
              {xLabel}
            </text>
          )}
          {yLabel && (
            <text transform={`translate(${-40},${h / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fill="var(--ink-2)">
              {yLabel}
            </text>
          )}
          {series.map((s) => {
            if (s.type === 'bar') {
              const bw = Math.max(2, Math.abs(sx(x0 + (s.barWidth ?? 1)) - sx(x0)) - 2)
              return (
                <g key={s.name}>
                  {s.points.map((p, i) => {
                    const top = sy(Math.max(0, p.y))
                    const bot = sy(Math.min(0, p.y))
                    return (
                      <rect key={i} x={sx(p.x) - bw / 2} y={top} width={bw} height={Math.max(0, bot - top)} rx={Math.min(3, bw / 3)} fill={s.pointColor?.(p, i) ?? s.color} opacity={s.opacity ?? 1} />
                    )
                  })}
                </g>
              )
            }
            if (s.type === 'scatter') {
              return (
                <g key={s.name}>
                  {s.points.map((p, i) =>
                    Number.isFinite(p.y) ? (
                      <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r={s.r ?? 4} fill={s.pointColor?.(p, i) ?? s.color} stroke="#fff" strokeWidth={1.5} opacity={s.opacity ?? 0.9} />
                    ) : null,
                  )}
                </g>
              )
            }
            const d = pathOf(s)
            return (
              <g key={s.name}>
                {s.type === 'area' && d && <path d={`${d}L${sx(s.points[s.points.length - 1].x)},${sy(Math.max(y0, 0))}L${sx(s.points[0].x)},${sy(Math.max(y0, 0))}Z`} fill={s.color} opacity={0.18} />}
                <path
                  d={d}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={s.width ?? 2}
                  strokeDasharray={s.dashed ? '5 4' : undefined}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  opacity={s.opacity ?? 1}
                />
                {s.showPoints &&
                  s.points.map((p, i) =>
                    Number.isFinite(p.y) ? <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r={s.r ?? 3.5} fill={s.pointColor?.(p, i) ?? s.color} stroke="#fff" strokeWidth={1.2} /> : null,
                  )}
              </g>
            )
          })}
          {refs.map((r, i) =>
            r.axis === 'y' ? (
              <g key={'r' + i}>
                <line x1={0} x2={w} y1={sy(r.value)} y2={sy(r.value)} stroke={r.color ?? 'var(--ink-2)'} strokeWidth={1.5} strokeDasharray={r.dashed === false ? undefined : '6 4'} />
                {r.label && (
                  <text x={w + 4} y={sy(r.value)} dy="0.32em" fontSize={10.5} fill="var(--ink-2)" fontWeight={600}>
                    {r.label}
                  </text>
                )}
              </g>
            ) : (
              <g key={'r' + i}>
                <line y1={0} y2={h} x1={sx(r.value)} x2={sx(r.value)} stroke={r.color ?? 'var(--ink-2)'} strokeWidth={1.5} strokeDasharray={r.dashed === false ? undefined : '6 4'} />
                {r.label && (
                  <text x={sx(r.value)} y={-2} textAnchor="middle" fontSize={10.5} fill="var(--ink-2)" fontWeight={600}>
                    {r.label}
                  </text>
                )}
              </g>
            ),
          )}
          {overlay?.(sx, sy, { w, h, ml, mt })}
          {hover && (
            <g pointerEvents="none">
              <line x1={hover.px} x2={hover.px} y1={0} y2={h} stroke="var(--ink-3)" strokeDasharray="2 3" />
              <circle cx={hover.px} cy={hover.py} r={5} fill={hover.s.color} stroke="#fff" strokeWidth={2} />
            </g>
          )}
          <rect
            x={0}
            y={0}
            width={w}
            height={h}
            fill="transparent"
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
            onClick={(e) => {
              if (!onClick) return
              const rect = (e.currentTarget as SVGRectElement).getBoundingClientRect()
              const vx = x0 + ((e.clientX - rect.left) / w) * (x1 - x0)
              const vy = y1 - ((e.clientY - rect.top) / h) * (y1 - y0)
              onClick(vx, vy)
            }}
            style={{ cursor: onClick ? 'crosshair' : undefined }}
          />
        </g>
      </svg>
      {hover && (
        <div className="tooltip" style={{ left: hover.px + ml, top: hover.py + mt + (title ? 24 : 0) + (legend && legendItems.length > 1 ? 22 : 0) }}>
          <strong>{hover.s.name}</strong>
          <br />
          {hover.p.label ?? `${xLabel ?? 'x'}: ${xFormat(hover.p.x)}`}
          <br />
          {yLabel ?? 'y'}: {yFormat(hover.p.y)}
        </div>
      )}
    </div>
  )
}

// ---------- Barras categóricas ----------
interface BarSeries {
  name: string
  color: string
  values: number[]
}
interface BarProps {
  categories: string[]
  series: BarSeries[]
  stacked?: boolean
  height?: number
  yLabel?: string
  yFormat?: (v: number) => string
  refs?: RefLine[]
  line?: { name: string; color: string; values: number[] }
  title?: ReactNode
  highlight?: (cat: number) => boolean
  yMax?: number
  onBarClick?: (i: number) => void
}

export function BarChart({ categories, series, stacked, height = 280, yLabel, yFormat = (v) => fmt(v, 1), refs = [], line, title, highlight, yMax, onBarClick }: BarProps) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null)
  const longest = Math.max(...categories.map((c) => c.length))
  const rotate = categories.length * Math.max(40, longest * 6.5) > width - 80
  const ml = 52
  const mr = refs.some((r) => r.label) ? 64 : 12
  const mt = 10
  const mb = rotate ? Math.min(110, 20 + longest * 5.2) : 30
  const w = width - ml - mr
  const h = height - mt - mb
  const totals = categories.map((_, i) => (stacked ? series.reduce((s, se) => s + Math.max(0, se.values[i] ?? 0), 0) : Math.max(...series.map((se) => se.values[i] ?? 0))))
  const top = yMax ?? (Math.max(...totals, ...(line?.values ?? []), ...refs.filter((r) => r.axis === 'y').map((r) => r.value), 0) * 1.08 || 1)
  const minV = Math.min(0, ...series.flatMap((s) => s.values))
  const sy = linear(minV, top, h, 0)
  const band = w / categories.length
  const gap = Math.min(18, band * 0.25)
  const inner = band - gap
  const bw = stacked ? inner : inner / series.length
  const yt = niceTicks(minV, top, Math.max(3, Math.floor(h / 45)))

  return (
    <div className="chart-wrap" ref={ref}>
      {title && <div className="chart-title">{title}</div>}
      {(series.length > 1 || line) && (
        <div className="chart-legend">
          {series.map((s) => (
            <span key={s.name}>
              <i style={{ background: s.color }} />
              {s.name}
            </span>
          ))}
          {line && (
            <span>
              <i style={{ background: line.color, height: 3, verticalAlign: 3 }} />
              {line.name}
            </span>
          )}
        </div>
      )}
      <svg width={width} height={height} role="img" aria-label={typeof title === 'string' ? title : 'Gráfico de barras'}>
        <g transform={`translate(${ml},${mt})`}>
          {yt.map((t) => (
            <g key={t}>
              <line x1={0} x2={w} y1={sy(t)} y2={sy(t)} stroke="var(--grid)" />
              <text x={-8} y={sy(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--ink-2)" className="num">
                {yFormat(t)}
              </text>
            </g>
          ))}
          {yLabel && (
            <text transform={`translate(${-40},${h / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fill="var(--ink-2)">
              {yLabel}
            </text>
          )}
          {categories.map((c, i) => {
            let acc = 0
            const x = i * band + gap / 2
            return (
              <g key={c + i} opacity={highlight && !highlight(i) ? 0.35 : 1} onClick={() => onBarClick?.(i)} style={{ cursor: onBarClick ? 'pointer' : undefined }}>
                {series.map((s, si) => {
                  const v = s.values[i] ?? 0
                  let y: number
                  let hh: number
                  let xx: number
                  if (stacked) {
                    y = sy(acc + v)
                    hh = sy(acc) - sy(acc + v)
                    acc += v
                    xx = x
                  } else {
                    y = sy(Math.max(0, v))
                    hh = Math.abs(sy(v) - sy(0))
                    xx = x + si * bw
                  }
                  return (
                    <rect
                      key={s.name}
                      x={xx + (stacked ? 0 : 1)}
                      y={y + (stacked && si > 0 ? 1 : 0)}
                      width={Math.max(1, bw - (stacked ? 0 : 2))}
                      height={Math.max(0, hh - (stacked && si > 0 ? 2 : 0))}
                      rx={3}
                      fill={s.color}
                    />
                  )
                })}
                <text
                  transform={rotate ? `translate(${x + inner / 2},${h + 10}) rotate(-40)` : `translate(${x + inner / 2},${h + 16})`}
                  textAnchor={rotate ? 'end' : 'middle'}
                  fontSize={11}
                  fill="var(--ink-2)"
                >
                  {c}
                </text>
                <rect x={i * band} y={0} width={band} height={h} fill="transparent" onPointerEnter={() => setHover({ i, x: x + inner / 2, y: sy(totals[i]) })} onPointerLeave={() => setHover(null)} />
              </g>
            )
          })}
          <line x1={0} x2={w} y1={sy(0)} y2={sy(0)} stroke="var(--axis)" />
          {line && (
            <g pointerEvents="none">
              <path d={line.values.map((v, i) => `${i ? 'L' : 'M'}${i * band + band / 2},${sy(v)}`).join('')} fill="none" stroke={line.color} strokeWidth={2} />
              {line.values.map((v, i) => (
                <circle key={i} cx={i * band + band / 2} cy={sy(v)} r={3.5} fill={line.color} stroke="#fff" strokeWidth={1.5} />
              ))}
            </g>
          )}
          {refs
            .filter((r) => r.axis === 'y')
            .map((r, i) => (
              <g key={i} pointerEvents="none">
                <line x1={0} x2={w} y1={sy(r.value)} y2={sy(r.value)} stroke={r.color ?? 'var(--ink)'} strokeWidth={1.5} strokeDasharray={r.dashed === false ? undefined : '6 4'} />
                {r.label && (
                  <text x={w + 4} y={sy(r.value)} dy="0.32em" fontSize={10.5} fill="var(--ink-2)" fontWeight={600}>
                    {r.label}
                  </text>
                )}
              </g>
            ))}
        </g>
      </svg>
      {hover && (
        <div className="tooltip" style={{ left: hover.x + ml, top: hover.y + mt + (title ? 24 : 0) + (series.length > 1 || line ? 22 : 0) }}>
          <strong>{categories[hover.i]}</strong>
          {series.map((s) => (
            <div key={s.name}>
              {s.name}: {yFormat(s.values[hover.i] ?? 0)}
            </div>
          ))}
          {line && (
            <div>
              {line.name}: {yFormat(line.values[hover.i])}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** Histograma con curva normal opcional y líneas de especificación */
export function HistogramChart({
  bins,
  curve,
  refs,
  height = 260,
  xLabel,
  title,
  color = 'var(--s1)',
}: {
  bins: { x0: number; x1: number; count: number }[]
  curve?: Pt[]
  refs?: RefLine[]
  height?: number
  xLabel?: string
  title?: ReactNode
  color?: string
}) {
  const bw = bins.length ? bins[0].x1 - bins[0].x0 : 1
  const series: Series[] = [{ name: 'Frecuencia', color, type: 'bar', barWidth: bw, points: bins.map((b) => ({ x: (b.x0 + b.x1) / 2, y: b.count, label: `${fmt(b.x0, 3)} – ${fmt(b.x1, 3)}` })) }]
  if (curve) series.push({ name: 'Normal ajustada', color: 'var(--ink)', type: 'line', points: curve, width: 2 })
  const xs = [...bins.flatMap((b) => [b.x0, b.x1]), ...(refs ?? []).filter((r) => r.axis === 'x').map((r) => r.value)]
  const lo = Math.min(...xs)
  const hi = Math.max(...xs)
  const pad = (hi - lo) * 0.04
  return (
    <XYChart
      series={series}
      refs={refs}
      height={height}
      xLabel={xLabel}
      yLabel="Frecuencia"
      title={title}
      xDomain={[lo - pad, hi + pad]}
      legend={!!curve}
      xFormat={(v) => fmt(v, 3)}
      yFormat={(v) => fmt(v, 0)}
    />
  )
}
