import { useState } from 'react'
import { Download, Plus, X } from 'lucide-react'
import { Panel, ScoreCard, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { SortingBoard, type SortItem } from '../../components/SortingBoard'
import { OrderList } from '../../components/OrderList'
import { useSaved } from '../../store/progress'
import { downloadText, toCSV, uid } from '../../lib/format'

const COLS = [
  { id: 'S', label: 'Proveedores (S)' },
  { id: 'I', label: 'Entradas (I)' },
  { id: 'P', label: 'Proceso (P)' },
  { id: 'O', label: 'Salidas (O)' },
  { id: 'C', label: 'Clientes (C)' },
]

const ITEMS: SortItem[] = [
  { id: 's1', text: 'Proveedor de resina ABS', answer: 'S' },
  { id: 's2', text: 'Taller de moldes', answer: 'S' },
  { id: 's3', text: 'Proveedor de colorante', answer: 'S' },
  { id: 'i1', text: 'Resina ABS seca', answer: 'I' },
  { id: 'i2', text: 'Molde CX-200', answer: 'I' },
  { id: 'i3', text: 'Orden de producción', answer: 'I' },
  { id: 'i4', text: 'Masterbatch gris', answer: 'I' },
  { id: 'p1', text: 'Secar y dosificar material', answer: 'P' },
  { id: 'p2', text: 'Inyectar carcasa', answer: 'P' },
  { id: 'p3', text: 'Desmoldar y refilar', answer: 'P' },
  { id: 'p4', text: 'Inspeccionar', answer: 'P' },
  { id: 'p5', text: 'Empacar y despachar', answer: 'P' },
  { id: 'o1', text: 'Carcasas conformes', answer: 'O' },
  { id: 'o2', text: 'Registro de inspección', answer: 'O' },
  { id: 'o3', text: 'Certificado de calidad', answer: 'O' },
  { id: 'c1', text: 'Planta de ensamble de lavadoras', answer: 'C' },
  { id: 'c2', text: 'Área de calidad del cliente', answer: 'C' },
]

const STEPS = ITEMS.filter((i) => i.answer === 'P').map((i) => ({ id: i.id, text: String(i.text) }))
const CORRECT_ORDER = ['p1', 'p2', 'p3', 'p4', 'p5']

type MySipoc = Record<string, { id: string; text: string }[]>

export default function Sipoc() {
  const [tab, setTab] = useState<'caso' | 'orden' | 'propio'>('caso')
  const [order, setOrder] = useState(() => [...STEPS].reverse())
  const [orderChecked, setOrderChecked] = useState(false)
  const [sortScore, setSortScore] = useState<number | null>(null)
  const [mine, setMine] = useSaved<MySipoc>('sipoc:mine', () => Object.fromEntries(COLS.map((c) => [c.id, []])))
  const [title, setTitle] = useSaved('sipoc:title', 'Mi proceso')
  const { submit } = useScore()
  const orderScore = (order.filter((s, i) => s.id === CORRECT_ORDER[i]).length / CORRECT_ORDER.length) * 100

  return (
    <>
      <Theory>
        <h4>SIPOC</h4>
        <p>Mapa de alto nivel que fija los límites del proceso antes de medir: quién provee (S), qué entra (I), los 4–7 pasos principales (P), qué sale (O) y quién lo recibe (C).</p>
        <h4>Reglas prácticas</h4>
        <ul>
          <li>Empieza por el proceso: define dónde inicia y dónde termina.</li>
          <li>Luego salidas y clientes; al final entradas y proveedores.</li>
          <li>El proceso se escribe con verbo + objeto (“Inyectar carcasa”).</li>
          <li>Entre 4 y 7 pasos: si hay más, es un diagrama de flujo, no un SIPOC.</li>
        </ul>
        <h4>Cómo usar el simulador</h4>
        <p>Arrastra los elementos del caso a su columna, ordena los pasos del proceso y luego construye el SIPOC de tu propio proceso para exportarlo.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'caso', label: '1. Clasificar el caso' },
          { id: 'orden', label: '2. Ordenar el proceso' },
          { id: 'propio', label: '3. Mi propio SIPOC' },
        ]}
      />
      {tab === 'caso' && (
        <SortingBoard
          items={ITEMS}
          categories={COLS}
          columns={5}
          onScore={(s) => {
            setSortScore(s)
            submit(orderChecked ? s * 0.7 + orderScore * 0.3 : s * 0.7)
          }}
        />
      )}
      {tab === 'orden' && (
        <div className="grid g2">
          <Panel title="Ordena los pasos de inicio a fin">
            <OrderList
              items={order}
              onChange={(o) => {
                setOrder(o)
                setOrderChecked(false)
              }}
              render={(s) => s.text}
              status={orderChecked ? (s, i) => (s.id === CORRECT_ORDER[i] ? 'right' : 'wrong') : undefined}
            />
            <button
              className="btn mt"
              onClick={() => {
                setOrderChecked(true)
                submit((sortScore ?? 0) * 0.7 + orderScore * 0.3)
              }}
            >
              Revisar orden
            </button>
          </Panel>
          {orderChecked && (
            <ScoreCard
              score={(sortScore ?? 0) * 0.7 + orderScore * 0.3}
              detail={`Orden del proceso: ${Math.round(orderScore)} / 100 · Clasificación: ${sortScore === null ? 'pendiente' : Math.round(sortScore) + ' / 100'}`}
            />
          )}
        </div>
      )}
      {tab === 'propio' && (
        <Panel
          title={<input className="input" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Nombre del proceso" style={{ fontWeight: 700, fontSize: '1rem' }} />}
          actions={
            <button
              className="btn ghost sm"
              onClick={() => {
                const max = Math.max(...COLS.map((c) => mine[c.id].length))
                const rows: string[][] = [COLS.map((c) => c.label)]
                for (let i = 0; i < max; i++) rows.push(COLS.map((c) => mine[c.id][i]?.text ?? ''))
                downloadText(`SIPOC-${title}.csv`, '\ufeff' + toCSV(rows), 'text/csv')
              }}
            >
              <Download size={14} /> Exportar CSV
            </button>
          }
        >
          <div className="sort-cols" style={{ gridTemplateColumns: 'repeat(5, minmax(0,1fr))' }}>
            {COLS.map((c) => (
              <div key={c.id} className="sort-col">
                <h4>{c.label}</h4>
                <div className="drop">
                  {mine[c.id].map((it, idx) => (
                    <div key={it.id} className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                      {c.id === 'P' && <span className="badge-num">{idx + 1}</span>}
                      <input
                        className="input"
                        style={{ flex: 1 }}
                        value={it.text}
                        onChange={(e) => setMine({ ...mine, [c.id]: mine[c.id].map((x) => (x.id === it.id ? { ...x, text: e.target.value } : x)) })}
                        aria-label={`${c.label} ${idx + 1}`}
                      />
                      <button className="btn ghost icon sm" onClick={() => setMine({ ...mine, [c.id]: mine[c.id].filter((x) => x.id !== it.id) })} aria-label="Quitar">
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                  <button className="btn ghost sm" onClick={() => setMine({ ...mine, [c.id]: [...mine[c.id], { id: uid(), text: '' }] })}>
                    <Plus size={13} /> Agregar
                  </button>
                </div>
              </div>
            ))}
          </div>
          {mine.P.length > 0 && (mine.P.length < 4 || mine.P.length > 7) && (
            <p className="small mt" style={{ color: 'var(--warn-ink)' }}>
              Un SIPOC suele tener entre 4 y 7 pasos de proceso; ahora tienes {mine.P.length}.
            </p>
          )}
        </Panel>
      )}
    </>
  )
}
