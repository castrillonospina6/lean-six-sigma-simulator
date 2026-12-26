import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Feedback, Panel, ScoreCard, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { useSaved } from '../../store/progress'
import { uid } from '../../lib/format'

const CATS = [
  { id: 'maq', label: 'Máquina' },
  { id: 'met', label: 'Método' },
  { id: 'mat', label: 'Material' },
  { id: 'mo', label: 'Mano de obra' },
  { id: 'med', label: 'Medición' },
  { id: 'amb', label: 'Medio ambiente' },
]

const CLUES = [
  { id: 'c1', text: 'Línea de partición del molde con desgaste de 0,08 mm', cat: 'maq', evidence: 'Rebaba concentrada en la línea de partición (82 % de los casos).', root: true },
  { id: 'c2', text: 'Fuerza de cierre calibrada hace 2 años', cat: 'maq', evidence: 'Verificación reciente: fuerza real 96 % de la nominal.', root: false },
  { id: 'c3', text: 'Presión de sostenimiento ajustada “a ojo” por cada técnico', cat: 'met', evidence: 'Rango observado 58–84 bar entre turnos; con > 75 bar la rebaba se triplica.', root: true },
  { id: 'c4', text: 'No existe hoja de parámetros estándar', cat: 'met', evidence: 'Cada turno usa su propia configuración.', root: false },
  { id: 'c5', text: 'Resina con humedad de 0,25 % (máx. 0,10 %)', cat: 'mat', evidence: 'Los lotes con humedad alta muestran 2,4 veces más rebaba.', root: true },
  { id: 'c6', text: 'Índice de fluidez varía entre lotes del proveedor', cat: 'mat', evidence: 'Variación dentro de la especificación del proveedor.', root: false },
  { id: 'c7', text: 'Técnicos nuevos sin entrenamiento en ajuste de parámetros', cat: 'mo', evidence: '3 de 8 técnicos con menos de 6 meses.', root: false },
  { id: 'c8', text: 'Alta rotación en el turno noche', cat: 'mo', evidence: 'Rotación del 22 % anual en noche.', root: false },
  { id: 'c9', text: 'Criterio de rebaba aceptable sin patrón visual', cat: 'med', evidence: 'Dos inspectores coinciden solo en 71 % de las piezas.', root: false },
  { id: 'c10', text: 'Calibrador de espesor sin calibración vigente', cat: 'med', evidence: 'Vencida hace 3 meses.', root: false },
  { id: 'c11', text: 'La planta llega a 34 °C en la tarde', cat: 'amb', evidence: 'Sin correlación clara con la rebaba (r = 0,12).', root: false },
  { id: 'c12', text: 'Humedad relativa alta en temporada de lluvias', cat: 'amb', evidence: 'El secador compensa; humedad ambiente no se refleja en la resina seca.', root: false },
  { id: 'c13', text: 'El cliente está molesto por las devoluciones', cat: 'none', evidence: 'Es una consecuencia del problema, no una causa.', root: false },
  { id: 'c14', text: 'Las ventas subieron 10 % este año', cat: 'none', evidence: 'No guarda relación con la formación de rebaba.', root: false },
]

type Own = Record<string, { id: string; text: string }[]>

function Fishbone({ effect, items }: { effect: string; items: Record<string, string[]> }) {
  const W = 1000
  const H = 440
  const spineY = H / 2
  const headX = W - 190
  const xs = [200, 420, 640]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Diagrama de Ishikawa">
      <line x1={40} y1={spineY} x2={headX} y2={spineY} stroke="var(--ink)" strokeWidth={3} />
      <path d={`M${headX},${spineY - 50} L${W - 10},${spineY - 50} L${W - 10},${spineY + 50} L${headX},${spineY + 50} Z`} fill="var(--ink)" />
      <foreignObject x={headX + 6} y={spineY - 46} width={W - headX - 20} height={92}>
        <div style={{ color: '#fff', fontWeight: 700, fontSize: 13, lineHeight: 1.25, display: 'flex', alignItems: 'center', height: '100%' }}>{effect}</div>
      </foreignObject>
      {CATS.map((c, i) => {
        const top = i < 3
        const x = xs[i % 3]
        const y0 = top ? 40 : H - 40
        const list = items[c.id] ?? []
        return (
          <g key={c.id}>
            <line x1={x} y1={y0} x2={x + 110} y2={spineY} stroke="var(--ink)" strokeWidth={2} />
            <rect x={x - 70} y={top ? y0 - 30 : y0 + 4} width={140} height={26} rx={4} fill="var(--signal)" stroke="var(--ink)" />
            <text x={x} y={top ? y0 - 17 : y0 + 17} dy="0.32em" textAnchor="middle" fontWeight={750} fontSize={13}>
              {c.label}
            </text>
            {list.slice(0, 6).map((t, k) => {
              const f = (k + 1) / 7
              const bx = x + 110 * f
              const by = y0 + (spineY - y0) * f
              return (
                <g key={k}>
                  <line x1={bx - 16} y1={by} x2={bx} y2={by} stroke="var(--ink-2)" />
                  <text x={bx - 20} y={by} dy="0.32em" textAnchor="end" fontSize={10.5} fill="var(--ink)">
                    {t.length > 34 ? t.slice(0, 33) + '…' : t}
                  </text>
                </g>
              )
            })}
          </g>
        )
      })}
    </svg>
  )
}

export default function Ishikawa() {
  const [tab, setTab] = useState<'caso' | 'propio'>('caso')
  const [assign, setAssign] = useState<Record<string, string>>({})
  const [roots, setRoots] = useState<string[]>([])
  const [checked, setChecked] = useState(false)
  const [own, setOwn] = useSaved<Own>('ishikawa:own', () => Object.fromEntries(CATS.map((c) => [c.id, []])))
  const [effect, setEffect] = useSaved('ishikawa:effect', 'Escribe aquí el efecto o problema')
  const { submit } = useScore()

  const classScore = (CLUES.filter((c) => assign[c.id] === c.cat).length / CLUES.length) * 100
  const rootHits = roots.filter((r) => CLUES.find((c) => c.id === r)?.root).length
  const rootScore = (rootHits / 3) * 100
  const total = classScore * 0.65 + rootScore * 0.35

  const fishItems: Record<string, string[]> = {}
  CATS.forEach((c) => (fishItems[c.id] = CLUES.filter((cl) => assign[cl.id] === c.id).map((cl) => cl.text)))

  return (
    <>
      <Theory>
        <h4>Diagrama causa-efecto</h4>
        <p>Organiza las causas posibles de un efecto en categorías (6M) para no olvidar ninguna fuente de variación. No prueba nada: genera hipótesis que luego se verifican con datos.</p>
        <h4>Las 6M</h4>
        <p>Máquina, Método, Material, Mano de obra, Medición y Medio ambiente. En servicios se usan las 4P o 8P (políticas, procedimientos, personas, planta…).</p>
        <h4>Buenas prácticas</h4>
        <ul>
          <li>El efecto se escribe como problema medible, no como solución.</li>
          <li>Separa causas de síntomas y consecuencias.</li>
          <li>Prioriza con evidencia, no por votación.</li>
        </ul>
        <h4>Cómo usar el simulador</h4>
        <p>Ubica cada pista del caso en su categoría o márcala como “no es causa”. Luego elige las tres causas que la evidencia respalda para verificar.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'caso', label: 'Caso: rebaba en la carcasa CX-200' },
          { id: 'propio', label: 'Mi propio diagrama' },
        ]}
      />
      {tab === 'caso' && (
        <div className="stack">
          <div className="canvas" style={{ padding: 8 }}>
            <Fishbone effect="Rebaba en carcasa CX-200: 48 % de los rechazos" items={fishItems} />
          </div>
          <div className="grid g2">
            <Panel title="1. Ubica cada pista">
              <table className="table">
                <tbody>
                  {CLUES.map((c) => (
                    <tr key={c.id} className={checked ? (assign[c.id] === c.cat ? 'ok' : 'crit') : ''}>
                      <td>{c.text}</td>
                      <td style={{ width: 170 }}>
                        <select
                          value={assign[c.id] ?? ''}
                          onChange={(e) => {
                            setAssign({ ...assign, [c.id]: e.target.value })
                            setChecked(false)
                          }}
                          aria-label={`Categoría de: ${c.text}`}
                        >
                          <option value="">Elegir…</option>
                          {CATS.map((k) => (
                            <option key={k.id} value={k.id}>
                              {k.label}
                            </option>
                          ))}
                          <option value="none">No es causa</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
            <Panel title="2. Elige 3 causas para verificar con datos">
              <p className="small muted">La evidencia recolectada en planta acompaña cada pista.</p>
              <div className="stack" style={{ gap: 6 }}>
                {CLUES.filter((c) => c.cat !== 'none').map((c) => (
                  <label key={c.id} className="card-item" style={{ display: 'flex', gap: 8, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={roots.includes(c.id)}
                      disabled={!roots.includes(c.id) && roots.length >= 3}
                      onChange={(e) => {
                        setRoots(e.target.checked ? [...roots, c.id] : roots.filter((r) => r !== c.id))
                        setChecked(false)
                      }}
                    />
                    <span>
                      <strong>{c.text}</strong>
                      <br />
                      <span className="muted">{c.evidence}</span>
                    </span>
                  </label>
                ))}
              </div>
            </Panel>
          </div>
          <div className="row">
            <button
              className="btn"
              disabled={Object.keys(assign).length < CLUES.length || roots.length < 3}
              onClick={() => {
                setChecked(true)
                submit(total)
              }}
            >
              Revisar análisis
            </button>
            {(Object.keys(assign).length < CLUES.length || roots.length < 3) && <span className="small muted">Ubica todas las pistas y elige 3 causas.</span>}
          </div>
          {checked && (
            <>
              <ScoreCard score={total} detail={`Clasificación ${Math.round(classScore)} / 100 · ${rootHits} de 3 causas respaldadas por la evidencia`} />
              <Feedback tone="info">
                Las causas con evidencia fuerte son: desgaste de la línea de partición, presión de sostenimiento sin estándar y humedad de la resina. Las demás existen pero los datos no las ligan a la
                rebaba.
              </Feedback>
            </>
          )}
        </div>
      )}
      {tab === 'propio' && (
        <div className="stack">
          <label className="field">
            <span>Efecto (problema)</span>
            <input value={effect} onChange={(e) => setEffect(e.target.value)} />
          </label>
          <div className="canvas" style={{ padding: 8 }}>
            <Fishbone effect={effect} items={Object.fromEntries(CATS.map((c) => [c.id, own[c.id].map((x) => x.text).filter(Boolean)]))} />
          </div>
          <div className="grid g3">
            {CATS.map((c) => (
              <Panel key={c.id} title={c.label}>
                <div className="stack" style={{ gap: 6 }}>
                  {own[c.id].map((x) => (
                    <div key={x.id} className="row" style={{ flexWrap: 'nowrap', gap: 4 }}>
                      <input
                        className="input"
                        style={{ flex: 1 }}
                        value={x.text}
                        onChange={(e) => setOwn({ ...own, [c.id]: own[c.id].map((y) => (y.id === x.id ? { ...y, text: e.target.value } : y)) })}
                        aria-label={`Causa en ${c.label}`}
                      />
                      <button className="btn ghost icon sm" onClick={() => setOwn({ ...own, [c.id]: own[c.id].filter((y) => y.id !== x.id) })} aria-label="Quitar causa">
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                  <button className="btn ghost sm" onClick={() => setOwn({ ...own, [c.id]: [...own[c.id], { id: uid(), text: '' }] })}>
                    <Plus size={13} /> Agregar causa
                  </button>
                </div>
              </Panel>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
