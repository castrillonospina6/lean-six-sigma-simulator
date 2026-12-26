import { useMemo, useState, type ReactNode } from 'react'
import { RotateCcw, CheckCheck } from 'lucide-react'
import { Feedback, ScoreCard } from './ui'

export interface SortItem {
  id: string
  text: ReactNode
  answer: string | string[]
  why?: string
}
export interface SortCategory {
  id: string
  label: ReactNode
  hint?: string
}

interface Props {
  items: SortItem[]
  categories: SortCategory[]
  columns?: number
  onScore?: (score: number) => void
  bankLabel?: string
  checkLabel?: string
}

const isRight = (it: SortItem, cat: string | undefined) => (cat ? (Array.isArray(it.answer) ? it.answer.includes(cat) : it.answer === cat) : false)

/** Tablero de clasificación: arrastrar y soltar, o seleccionar y luego hacer clic en la columna (accesible por teclado). */
export function SortingBoard({ items, categories, columns, onScore, bankLabel = 'Tarjetas por clasificar', checkLabel = 'Revisar clasificación' }: Props) {
  const [place, setPlace] = useState<Record<string, string>>({})
  const [sel, setSel] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)

  const bank = items.filter((i) => !place[i.id])
  const score = useMemo(() => (items.filter((i) => isRight(i, place[i.id])).length / items.length) * 100, [items, place])

  const drop = (itemId: string, cat: string | null) => {
    setChecked(false)
    setPlace((p) => {
      const n = { ...p }
      if (cat) n[itemId] = cat
      else delete n[itemId]
      return n
    })
    setSel(null)
  }

  const renderCard = (it: SortItem) => {
    const cls = checked ? (isRight(it, place[it.id]) ? 'right' : 'wrong') : ''
    return (
      <button
        key={it.id}
        type="button"
        className={`card-item ${cls} ${sel === it.id ? 'selected' : ''}`}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', it.id)
          e.dataTransfer.effectAllowed = 'move'
        }}
        onClick={() => setSel(sel === it.id ? null : it.id)}
        aria-pressed={sel === it.id}
        title={checked && it.why ? it.why : undefined}
      >
        {it.text}
      </button>
    )
  }

  const wrong = checked ? items.filter((i) => !isRight(i, place[i.id]) && i.why) : []

  return (
    <div className="stack">
      <div
        className="sort-bank"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          drop(e.dataTransfer.getData('text/plain'), null)
        }}
        aria-label={bankLabel}
      >
        {bank.length === 0 ? <span className="muted small">Todas las tarjetas están clasificadas.</span> : bank.map(renderCard)}
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        Arrastra cada tarjeta a su categoría, o selecciónala y luego haz clic en la columna.
      </p>
      <div className="sort-cols" style={{ gridTemplateColumns: `repeat(${columns ?? Math.min(categories.length, 4)}, minmax(0, 1fr))` }}>
        {categories.map((c) => (
          <div
            key={c.id}
            className={`sort-col ${over === c.id ? 'over' : ''} ${sel ? 'armed' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setOver(c.id)
            }}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => {
              e.preventDefault()
              setOver(null)
              drop(e.dataTransfer.getData('text/plain'), c.id)
            }}
            onClick={(e) => {
              if (sel && (e.target as HTMLElement).closest('.card-item') === null) drop(sel, c.id)
            }}
          >
            <h4 title={c.hint}>{c.label}</h4>
            <div className="drop">{items.filter((i) => place[i.id] === c.id).map(renderCard)}</div>
          </div>
        ))}
      </div>
      <div className="row">
        <button
          className="btn"
          disabled={bank.length > 0}
          onClick={() => {
            setChecked(true)
            onScore?.(score)
          }}
        >
          <CheckCheck size={16} /> {checkLabel}
        </button>
        <button
          className="btn ghost"
          onClick={() => {
            setPlace({})
            setChecked(false)
          }}
        >
          <RotateCcw size={16} /> Empezar de nuevo
        </button>
        {bank.length > 0 && <span className="small muted">Faltan {bank.length} tarjetas por ubicar.</span>}
      </div>
      {checked && (
        <>
          <ScoreCard score={score} detail={`${items.filter((i) => isRight(i, place[i.id])).length} de ${items.length} bien ubicadas. Las tarjetas en rojo están en la categoría equivocada.`} />
          {wrong.length > 0 && (
            <Feedback tone="info">
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {wrong.map((w) => (
                  <li key={w.id}>{w.why}</li>
                ))}
              </ul>
            </Feedback>
          )}
        </>
      )}
    </div>
  )
}
