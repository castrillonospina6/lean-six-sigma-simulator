import { useState } from 'react'
import { Feedback, Formula, Panel, ScoreCard, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { SortingBoard, type SortItem } from '../../components/SortingBoard'
import { useSaved } from '../../store/progress'

const DRIVERS = [
  { id: 'entrega', label: 'Entrega confiable' },
  { id: 'ajuste', label: 'Ajuste en el ensamble' },
  { id: 'apariencia', label: 'Apariencia' },
  { id: 'servicio', label: 'Atención y documentación' },
]

const VERBATIMS: SortItem[] = [
  { id: 'v1', text: '“El camión llegó dos días tarde y paramos nuestra línea.”', answer: 'entrega' },
  { id: 'v2', text: '“Pedimos 5.000 y llegaron 4.600; tuvimos que reprogramar.”', answer: 'entrega' },
  { id: 'v3', text: '“Las carcasas no encajan con la tapa; el clip queda flojo.”', answer: 'ajuste' },
  { id: 'v4', text: '“Los agujeros de los tornillos están corridos en algunas piezas.”', answer: 'ajuste' },
  { id: 'v5', text: '“Algunas piezas vienen alabeadas y no asientan en la base.”', answer: 'ajuste' },
  { id: 'v6', text: '“Hay rayas visibles en la cara frontal.”', answer: 'apariencia' },
  { id: 'v7', text: '“El color gris varía de un lote a otro.”', answer: 'apariencia' },
  {
    id: 'v8',
    text: '“Encontramos rebabas en los bordes que lastiman al operario.”',
    answer: ['apariencia', 'ajuste'],
    why: 'La rebaba afecta la apariencia y también el ajuste: ambas categorías son válidas.',
  },
  { id: 'v9', text: '“Nunca responden los reclamos a tiempo.”', answer: 'servicio' },
  { id: 'v10', text: '“Los certificados de calidad llegan incompletos.”', answer: 'servicio' },
]

const CTQ_OPTIONS: Record<string, { id: string; text: string; good: boolean; why: string; unit: string }[]> = {
  entrega: [
    { id: 'e1', text: '% de pedidos entregados completos y a tiempo (OTIF)', good: true, why: 'Medible, ligado a lo que el cliente nota y con meta clara.', unit: '%' },
    { id: 'e2', text: 'Que los camiones salgan más rápido', good: false, why: 'No es medible tal como está escrito.', unit: '' },
    { id: 'e3', text: 'Número de camiones de la flota', good: false, why: 'Es un recurso interno, no un requisito del cliente.', unit: 'camiones' },
  ],
  ajuste: [
    { id: 'a1', text: 'Posición de agujeros respecto al dato A', good: false, why: 'Es medible pero parcial; el CTQ más amplio es la dimensión crítica del ajuste.', unit: 'mm' },
    { id: 'a2', text: 'Espesor de pared en zona del clip (mm)', good: true, why: 'Dimensión crítica que determina el ajuste del clip; tiene especificación medible.', unit: 'mm' },
    { id: 'a3', text: 'Que las piezas queden bien', good: false, why: 'Vago: no se puede medir ni especificar.', unit: '' },
  ],
  apariencia: [
    { id: 'p1', text: 'Defectos visuales por pieza en cara A (rayas, rebaba)', good: true, why: 'Conteo medible con criterio de aceptación.', unit: 'defectos/pieza' },
    { id: 'p2', text: 'Opinión del inspector', good: false, why: 'Subjetivo; no es un requisito medible.', unit: '' },
    { id: 'p3', text: 'Diferencia de color ΔE frente al patrón', good: true, why: 'Medible con colorímetro y con tolerancia definida.', unit: 'ΔE' },
  ],
  servicio: [
    { id: 's1', text: 'Tiempo de respuesta a reclamos (horas hábiles)', good: true, why: 'Medible y con meta acordada con el cliente.', unit: 'h' },
    { id: 's2', text: 'Amabilidad del personal', good: false, why: 'Importante, pero así no es medible.', unit: '' },
    { id: 's3', text: '% de certificados completos al despacho', good: true, why: 'Medible y verificable en cada envío.', unit: '%' },
  ],
}

interface CtqRow {
  ctq: string
  lsl: string
  usl: string
  target: string
}

export default function VocCtq() {
  const [tab, setTab] = useState<'agrupar' | 'arbol'>('agrupar')
  const [sortScore, setSortScore] = useState<number | null>(null)
  const [tree, setTree] = useSaved<Record<string, CtqRow>>('voc-ctq:tree', () => Object.fromEntries(DRIVERS.map((d) => [d.id, { ctq: '', lsl: '', usl: '', target: '' }])))
  const [checked, setChecked] = useState(false)
  const { submit } = useScore()

  const evalRow = (dId: string) => {
    const r = tree[dId]
    const opt = CTQ_OPTIONS[dId].find((o) => o.id === r.ctq)
    const hasSpec = r.lsl.trim() !== '' || r.usl.trim() !== '' || r.target.trim() !== ''
    const lsl = Number(r.lsl)
    const usl = Number(r.usl)
    const coherent = !(r.lsl && r.usl && lsl >= usl)
    return { opt, hasSpec, coherent, pts: (opt?.good ? 2 : 0) + (hasSpec && coherent ? 1 : 0) }
  }
  const treeScore = (DRIVERS.reduce((s, d) => s + evalRow(d.id).pts, 0) / (DRIVERS.length * 3)) * 100
  const total = sortScore === null ? treeScore : sortScore * 0.4 + treeScore * 0.6

  return (
    <>
      <Theory>
        <h4>De la voz del cliente al requisito</h4>
        <p>
          La VOC es lo que el cliente dice con sus palabras. Se agrupa en necesidades (drivers) y cada necesidad se traduce en una característica crítica para la calidad (CTQ): medible, con
          especificación y ligada a lo que el cliente percibe.
        </p>
        <Formula>Necesidad → Driver → CTQ (métrica + LIE / objetivo / LSE)</Formula>
        <h4>Un buen CTQ</h4>
        <ul>
          <li>Se puede medir con un instrumento o un conteo.</li>
          <li>Tiene una especificación o meta clara.</li>
          <li>Describe el resultado, no una solución interna.</li>
        </ul>
        <h4>Cómo usar el simulador</h4>
        <p>Primero agrupa los comentarios de clientes por necesidad. Luego construye el árbol: para cada necesidad elige el CTQ correcto y escribe su especificación.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'agrupar', label: '1. Agrupar la voz del cliente' },
          { id: 'arbol', label: '2. Construir el árbol CTQ' },
        ]}
      />
      {tab === 'agrupar' && (
        <SortingBoard
          items={VERBATIMS}
          categories={DRIVERS}
          onScore={(s) => {
            setSortScore(s)
            submit(s * 0.4 + treeScore * 0.6)
          }}
          checkLabel="Revisar agrupación"
        />
      )}
      {tab === 'arbol' && (
        <div className="stack">
          <div className="grid g2">
            {DRIVERS.map((d) => {
              const r = tree[d.id]
              const ev = evalRow(d.id)
              const set = (patch: Partial<CtqRow>) => {
                setChecked(false)
                setTree({ ...tree, [d.id]: { ...r, ...patch } })
              }
              return (
                <Panel key={d.id} title={d.label}>
                  <div className="stack">
                    <label className="field">
                      <span>CTQ medible</span>
                      <select value={r.ctq} onChange={(e) => set({ ctq: e.target.value })}>
                        <option value="">Elige un CTQ…</option>
                        {CTQ_OPTIONS[d.id].map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.text}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="grid g3" style={{ gap: 8 }}>
                      <label className="field">
                        <span>LIE</span>
                        <input value={r.lsl} onChange={(e) => set({ lsl: e.target.value })} placeholder="—" />
                      </label>
                      <label className="field">
                        <span>Objetivo</span>
                        <input value={r.target} onChange={(e) => set({ target: e.target.value })} placeholder="—" />
                      </label>
                      <label className="field">
                        <span>LSE</span>
                        <input value={r.usl} onChange={(e) => set({ usl: e.target.value })} placeholder="—" />
                      </label>
                    </div>
                    {ev.opt?.unit && <span className="small muted">Unidad: {ev.opt.unit}</span>}
                    {checked && (
                      <Feedback tone={ev.pts === 3 ? 'good' : ev.pts >= 2 ? 'warn' : 'bad'}>
                        {ev.opt ? ev.opt.why : 'Elige un CTQ.'} {!ev.hasSpec && 'Falta la especificación o meta.'} {!ev.coherent && 'El LIE debe ser menor que el LSE.'}
                      </Feedback>
                    )}
                  </div>
                </Panel>
              )
            })}
          </div>
          <Panel title="Árbol CTQ">
            <CtqTree tree={tree} />
          </Panel>
          <div className="row">
            <button
              className="btn"
              onClick={() => {
                setChecked(true)
                submit(total)
              }}
            >
              Revisar árbol CTQ
            </button>
          </div>
          {checked && (
            <ScoreCard
              score={total}
              detail={`Árbol: ${Math.round(treeScore)} / 100${sortScore !== null ? ` · Agrupación: ${Math.round(sortScore)} / 100` : ' · Completa también la agrupación (paso 1) para el puntaje total'}`}
            />
          )}
        </div>
      )}
    </>
  )
}

function CtqTree({ tree }: { tree: Record<string, CtqRow> }) {
  const h = DRIVERS.length * 80 + 20
  return (
    <div className="scroll-x">
      <svg width={980} height={h} viewBox={`0 0 980 ${h}`} role="img" aria-label="Árbol CTQ">
        <rect x={10} y={h / 2 - 30} width={170} height={60} rx={6} fill="var(--ink)" />
        <text x={95} y={h / 2 - 5} textAnchor="middle" fill="#fff" fontWeight={700} fontSize={13}>
          Carcasas que funcionen
        </text>
        <text x={95} y={h / 2 + 14} textAnchor="middle" fill="#c8d3e6" fontSize={11.5}>
          y lleguen a tiempo
        </text>
        {DRIVERS.map((d, i) => {
          const y = 20 + i * 80 + 30
          const r = tree[d.id]
          const opt = CTQ_OPTIONS[d.id].find((o) => o.id === r.ctq)
          const spec = [r.lsl && `LIE ${r.lsl}`, r.target && `obj. ${r.target}`, r.usl && `LSE ${r.usl}`].filter(Boolean).join(' · ')
          return (
            <g key={d.id}>
              <path d={`M180,${h / 2} C220,${h / 2} 220,${y} 260,${y}`} fill="none" stroke="var(--ink-2)" strokeWidth={1.5} />
              <rect x={260} y={y - 22} width={200} height={44} rx={6} fill="#fff" stroke="var(--ink)" />
              <text x={360} y={y} dy="0.32em" textAnchor="middle" fontSize={12.5} fontWeight={650}>
                {d.label}
              </text>
              <line x1={460} x2={500} y1={y} y2={y} stroke="var(--ink-2)" strokeWidth={1.5} />
              <rect x={500} y={y - 26} width={470} height={52} rx={6} fill={opt ? (opt.good ? 'var(--good-soft)' : 'var(--warn-soft)') : 'var(--paper)'} stroke="var(--rule)" />
              <text x={512} y={y - 6} fontSize={12} fontWeight={650}>
                {opt ? opt.text : 'CTQ sin definir'}
              </text>
              <text x={512} y={y + 13} fontSize={11.5} fill="var(--ink-2)">
                {spec || 'Sin especificación'}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
