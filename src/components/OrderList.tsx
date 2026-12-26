import { useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react'

/** Lista reordenable con arrastrar y soltar o botones (accesible por teclado) */
export function OrderList<T extends { id: string }>({
  items,
  onChange,
  render,
  status,
}: {
  items: T[]
  onChange: (items: T[]) => void
  render: (it: T, i: number) => ReactNode
  status?: (it: T, i: number) => 'right' | 'wrong' | undefined
}) {
  const [dragId, setDragId] = useState<string | null>(null)
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return
    const a = [...items]
    const [x] = a.splice(from, 1)
    a.splice(to, 0, x)
    onChange(a)
  }
  return (
    <ol className="list-plain stack" style={{ gap: 6 }}>
      {items.map((it, i) => {
        const st = status?.(it, i)
        return (
          <li
            key={it.id}
            draggable
            onDragStart={() => setDragId(it.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragId)
                move(
                  items.findIndex((x) => x.id === dragId),
                  i,
                )
              setDragId(null)
            }}
            className={`card-item ${st ?? ''}`}
            style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'grab' }}
          >
            <GripVertical size={15} className="muted" aria-hidden />
            <span className="badge-num">{i + 1}</span>
            <span style={{ flex: 1 }}>{render(it, i)}</span>
            <button className="btn ghost icon sm" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Subir">
              <ArrowUp size={14} />
            </button>
            <button className="btn ghost icon sm" onClick={() => move(i, i + 1)} disabled={i === items.length - 1} aria-label="Bajar">
              <ArrowDown size={14} />
            </button>
          </li>
        )
      })}
    </ol>
  )
}
