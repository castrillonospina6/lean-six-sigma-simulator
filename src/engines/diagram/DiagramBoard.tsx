// Motor de editor de diagramas: nodos arrastrables, conexiones y etiquetas.
import { useRef, useState, type ReactNode } from 'react'
import { Link2, Trash2 } from 'lucide-react'
import { uid } from '../../lib/format'

export type Shape = 'terminal' | 'process' | 'decision' | 'document' | 'data' | 'inspection' | 'storage' | 'box' | 'circle'

export interface DNode {
  id: string
  x: number
  y: number
  label: string
  shape: Shape
  w?: number
  h?: number
  color?: string
}
export interface DEdge {
  id: string
  from: string
  to: string
  label?: string
}
export interface Diagram {
  nodes: DNode[]
  edges: DEdge[]
}

const SIZE: Record<Shape, [number, number]> = {
  terminal: [130, 44],
  process: [150, 52],
  decision: [150, 76],
  document: [140, 56],
  data: [140, 50],
  inspection: [120, 52],
  storage: [96, 70],
  box: [150, 52],
  circle: [64, 64],
}
const nodeSize = (n: DNode): [number, number] => [n.w ?? SIZE[n.shape][0], n.h ?? SIZE[n.shape][1]]

function ShapePath({ n, selected }: { n: DNode; selected: boolean }) {
  const [w, h] = nodeSize(n)
  const stroke = selected ? 'var(--action)' : 'var(--ink)'
  const sw = selected ? 2.5 : 1.5
  const fill = n.color ?? '#fff'
  switch (n.shape) {
    case 'terminal':
      return <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2} fill={fill} stroke={stroke} strokeWidth={sw} />
    case 'decision':
      return <path d={`M0,${-h / 2} L${w / 2},0 L0,${h / 2} L${-w / 2},0 Z`} fill={fill} stroke={stroke} strokeWidth={sw} />
    case 'document':
      return <path d={`M${-w / 2},${-h / 2} H${w / 2} V${h / 2 - 8} Q${w / 4},${h / 2 + 6} 0,${h / 2 - 6} T${-w / 2},${h / 2 - 6} Z`} fill={fill} stroke={stroke} strokeWidth={sw} />
    case 'data':
      return <path d={`M${-w / 2 + 14},${-h / 2} H${w / 2} L${w / 2 - 14},${h / 2} H${-w / 2} Z`} fill={fill} stroke={stroke} strokeWidth={sw} />
    case 'inspection':
      return <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray="0" />
    case 'storage':
      return <path d={`M${-w / 2},${-h / 2} H${w / 2} L0,${h / 2} Z`} fill={fill} stroke={stroke} strokeWidth={sw} />
    case 'circle':
      return <circle r={w / 2} fill={fill} stroke={stroke} strokeWidth={sw} />
    default:
      return <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
  }
}

/** Punto en el borde del nodo hacia otro punto */
function borderPoint(n: DNode, tx: number, ty: number): [number, number] {
  const [w, h] = nodeSize(n)
  const dx = tx - n.x
  const dy = ty - n.y
  if (dx === 0 && dy === 0) return [n.x, n.y]
  if (n.shape === 'circle') {
    const d = Math.hypot(dx, dy)
    return [n.x + (dx / d) * (w / 2), n.y + (dy / d) * (w / 2)]
  }
  if (n.shape === 'decision') {
    const s = 1 / (Math.abs(dx) / (w / 2) + Math.abs(dy) / (h / 2))
    return [n.x + dx * s, n.y + dy * s]
  }
  const s = Math.min(w / 2 / Math.abs(dx || 1e-9), h / 2 / Math.abs(dy || 1e-9))
  return [n.x + dx * s, n.y + dy * s]
}

function wrap(label: string, max = 18): string[] {
  const words = label.split(' ')
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max && cur) {
      lines.push(cur)
      cur = w
    } else cur = (cur + ' ' + w).trim()
  }
  if (cur) lines.push(cur)
  return lines.slice(0, 3)
}

interface Props {
  value: Diagram
  onChange: (d: Diagram) => void
  height?: number
  edgeLabels?: string[] // etiquetas disponibles para conexiones desde decisiones
  toolbar?: ReactNode
  readOnly?: boolean
  renderNodeExtra?: (n: DNode) => ReactNode
  width?: number
}

export function DiagramBoard({ value, onChange, height = 520, edgeLabels = ['Sí', 'No'], toolbar, readOnly, renderNodeExtra, width = 1100 }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [sel, setSel] = useState<{ type: 'node' | 'edge'; id: string } | null>(null)
  const [connectFrom, setConnectFrom] = useState<string | null>(null)
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null)
  const [editing, setEditing] = useState<string | null>(null)

  const toLocal = (e: { clientX: number; clientY: number }) => {
    const svg = svgRef.current!
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse())
    return { x: p.x, y: p.y }
  }

  const nodeById = (id: string) => value.nodes.find((n) => n.id === id)

  const onNodeDown = (e: React.PointerEvent, n: DNode) => {
    e.stopPropagation()
    if (readOnly) return
    if (connectFrom && connectFrom !== n.id) {
      const from = nodeById(connectFrom)!
      const existing = value.edges.filter((ed) => ed.from === from.id)
      const label = from.shape === 'decision' ? edgeLabels[existing.length % edgeLabels.length] : undefined
      onChange({ ...value, edges: [...value.edges, { id: uid('e'), from: from.id, to: n.id, label }] })
      setConnectFrom(null)
      return
    }
    setSel({ type: 'node', id: n.id })
    const p = toLocal(e)
    drag.current = { id: n.id, dx: p.x - n.x, dy: p.y - n.y }
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
  }
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return
    const p = toLocal(e)
    const { id, dx, dy } = drag.current
    const x = Math.round((p.x - dx) / 8) * 8
    const y = Math.round((p.y - dy) / 8) * 8
    onChange({ ...value, nodes: value.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)) })
  }
  const onUp = () => {
    drag.current = null
  }

  const removeSel = () => {
    if (!sel) return
    if (sel.type === 'node') onChange({ nodes: value.nodes.filter((n) => n.id !== sel.id), edges: value.edges.filter((e) => e.from !== sel.id && e.to !== sel.id) })
    else onChange({ ...value, edges: value.edges.filter((e) => e.id !== sel.id) })
    setSel(null)
  }

  const selNode = sel?.type === 'node' ? nodeById(sel.id) : undefined
  const selEdge = sel?.type === 'edge' ? value.edges.find((e) => e.id === sel.id) : undefined

  return (
    <div className="stack">
      {!readOnly && (
        <div className="row">
          {toolbar}
          <span style={{ flex: 1 }} />
          <button className={`btn sm ${connectFrom ? 'on' : 'ghost'}`} disabled={!selNode} onClick={() => selNode && setConnectFrom(connectFrom ? null : selNode.id)}>
            <Link2 size={15} /> {connectFrom ? 'Haz clic en el nodo destino…' : 'Conectar desde el seleccionado'}
          </button>
          <button className="btn sm danger" disabled={!sel} onClick={removeSel}>
            <Trash2 size={15} /> Eliminar
          </button>
        </div>
      )}
      {!readOnly && (selNode || selEdge) && (
        <div className="row small" style={{ background: 'var(--paper)', padding: '6px 10px', borderRadius: 6 }}>
          {selNode && (
            <>
              <label className="row" style={{ gap: 6 }}>
                Texto
                <input
                  className="input"
                  style={{ width: 280 }}
                  value={selNode.label}
                  onChange={(e) => onChange({ ...value, nodes: value.nodes.map((n) => (n.id === selNode.id ? { ...n, label: e.target.value } : n)) })}
                />
              </label>
            </>
          )}
          {selEdge && (
            <label className="row" style={{ gap: 6 }}>
              Etiqueta de la conexión
              <input
                className="input"
                style={{ width: 160 }}
                value={selEdge.label ?? ''}
                onChange={(e) => onChange({ ...value, edges: value.edges.map((ed) => (ed.id === selEdge.id ? { ...ed, label: e.target.value } : ed)) })}
              />
            </label>
          )}
          <span className="muted">Tecla Supr elimina el elemento seleccionado.</span>
        </div>
      )}
      <div
        className="canvas scroll-x"
        tabIndex={0}
        onKeyDown={(e) => !readOnly && !editing && (e.key === 'Delete' || e.key === 'Backspace') && (e.target as HTMLElement).tagName !== 'INPUT' && removeSel()}
      >
        <svg
          ref={svgRef}
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerDown={() => (setSel(null), setConnectFrom(null))}
          style={{ display: 'block', minWidth: width }}
        >
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="var(--ink)" />
            </marker>
          </defs>
          {value.edges.map((e) => {
            const a = nodeById(e.from)
            const b = nodeById(e.to)
            if (!a || !b) return null
            const [x1, y1] = borderPoint(a, b.x, b.y)
            const [x2, y2] = borderPoint(b, a.x, a.y)
            const isSel = sel?.type === 'edge' && sel.id === e.id
            return (
              <g key={e.id} onPointerDown={(ev) => (ev.stopPropagation(), !readOnly && setSel({ type: 'edge', id: e.id }))} style={{ cursor: 'pointer' }}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={12} />
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={isSel ? 'var(--action)' : 'var(--ink)'} strokeWidth={isSel ? 2.5 : 1.6} markerEnd="url(#arrow)" />
                {e.label && (
                  <g transform={`translate(${(x1 + x2) / 2},${(y1 + y2) / 2})`}>
                    <rect x={-16} y={-10} width={32} height={18} rx={3} fill="var(--signal-soft)" stroke="var(--rule)" />
                    <text textAnchor="middle" dy="0.32em" fontSize={11} fontWeight={700}>
                      {e.label}
                    </text>
                  </g>
                )}
              </g>
            )
          })}
          {value.nodes.map((n) => {
            const isSel = sel?.type === 'node' && sel.id === n.id
            const lines = wrap(n.label, n.shape === 'circle' ? 8 : n.shape === 'decision' ? 14 : 18)
            return (
              <g
                key={n.id}
                transform={`translate(${n.x},${n.y})`}
                onPointerDown={(e) => onNodeDown(e, n)}
                onDoubleClick={() => !readOnly && setEditing(n.id)}
                style={{ cursor: readOnly ? 'default' : connectFrom ? 'crosshair' : 'move' }}
              >
                <ShapePath n={n} selected={isSel || connectFrom === n.id} />
                {lines.map((l, i) => (
                  <text key={i} textAnchor="middle" y={(i - (lines.length - 1) / 2) * 13} dy="0.32em" fontSize={11.5} fontWeight={550} pointerEvents="none">
                    {l}
                  </text>
                ))}
                {renderNodeExtra?.(n)}
              </g>
            )
          })}
        </svg>
      </div>
      {editing && (
        <div className="row small">
          <label className="row" style={{ gap: 6 }}>
            Editar texto
            <input
              autoFocus
              className="input"
              value={nodeById(editing)?.label ?? ''}
              onChange={(e) => onChange({ ...value, nodes: value.nodes.map((n) => (n.id === editing ? { ...n, label: e.target.value } : n)) })}
              onBlur={() => setEditing(null)}
              onKeyDown={(e) => e.key === 'Enter' && setEditing(null)}
            />
          </label>
        </div>
      )}
    </div>
  )
}
