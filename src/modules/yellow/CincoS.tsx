import { useMemo, useRef, useState } from 'react'
import { CheckCheck, RotateCcw } from 'lucide-react'
import { Feedback, Panel, ScoreCard, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { makeRng } from '../../lib/random'

type Zone = 'uso' | 'estante' | 'almacen' | 'roja'
const ZONES: { id: Zone; label: string; x: number; y: number; w: number; h: number; fill: string }[] = [
  { id: 'uso', label: 'Punto de uso (cada ciclo)', x: 20, y: 250, w: 330, h: 150, fill: '#e3f6e6' },
  { id: 'estante', label: 'Estante cercano (uso diario)', x: 370, y: 250, w: 250, h: 150, fill: '#e5ecfb' },
  { id: 'almacen', label: 'Almacén (semanal o menos)', x: 640, y: 250, w: 160, h: 150, fill: '#f1f3f0' },
  { id: 'roja', label: 'Área de tarjeta roja', x: 820, y: 250, w: 160, h: 150, fill: '#fde8e8' },
]

const ITEMS: { id: string; label: string; zone: Zone; why: string }[] = [
  { id: 'i1', label: 'Atornillador eléctrico', zone: 'uso', why: 'Se usa en cada ciclo.' },
  { id: 'i2', label: 'Tornillos M4', zone: 'uso', why: 'Se consumen en cada ciclo.' },
  { id: 'i3', label: 'Plantilla de ensamble', zone: 'uso', why: 'Se usa en cada pieza.' },
  { id: 'i4', label: 'Instrucción vigente', zone: 'uso', why: 'Debe estar visible en el punto de uso.' },
  { id: 'i5', label: 'Calibrador', zone: 'estante', why: 'Se usa en las verificaciones diarias.' },
  { id: 'i6', label: 'Llave Allen 3 mm', zone: 'estante', why: 'Se usa en el ajuste diario de la plantilla.' },
  { id: 'i7', label: 'Guantes de repuesto', zone: 'estante', why: 'Uso diario, no en cada ciclo.' },
  { id: 'i8', label: 'Brocha de limpieza', zone: 'estante', why: 'Limpieza al final del turno.' },
  { id: 'i9', label: 'Lubricante', zone: 'almacen', why: 'Uso semanal.' },
  { id: 'i10', label: 'Resistencia de repuesto', zone: 'almacen', why: 'Uso mensual o por falla.' },
  { id: 'i11', label: 'Molde de prueba viejo', zone: 'roja', why: 'No se usa hace un año: tarjeta roja.' },
  { id: 'i12', label: 'Taza de café', zone: 'roja', why: 'Objeto personal: no pertenece a la estación.' },
  { id: 'i13', label: 'Instrucción 2019', zone: 'roja', why: 'Documento obsoleto: riesgo de error.' },
  { id: 'i14', label: 'Cinta métrica rota', zone: 'roja', why: 'Herramienta dañada: se repara o descarta.' },
  { id: 'i15', label: 'Caja de piezas sin identificar', zone: 'roja', why: 'Material sin identificar se segrega.' },
]

const SPOTS = [
  { id: 'd1', x: 120, y: 90, label: 'Viruta en la mesa', source: false },
  { id: 'd2', x: 300, y: 160, label: 'Fuga de aceite en la manguera hidráulica', source: true },
  { id: 'd3', x: 520, y: 70, label: 'Polvo sobre la lámpara', source: false },
  { id: 'd4', x: 700, y: 150, label: 'Goteo de refrigerante del enfriador', source: true },
  { id: 'd5', x: 860, y: 90, label: 'Papeles en el piso', source: false },
  { id: 'd6', x: 420, y: 180, label: 'Mancha seca de grasa', source: false },
]

const STANDARDS = [
  { id: 's1', text: 'Tablero de sombras con la silueta de cada herramienta', good: true },
  { id: 's2', text: 'Rótulos y código de colores para ubicaciones y niveles mín/máx', good: true },
  { id: 's3', text: 'Programa de limpieza con responsable y frecuencia', good: true },
  { id: 's4', text: 'Foto del estándar “así debe verse” publicada en la estación', good: true },
  { id: 's5', text: 'Lista de verificación de 5S de 5 minutos al inicio del turno', good: true },
  { id: 's6', text: 'Limpiar a fondo solo cuando haya visita del cliente', good: false },
  { id: 's7', text: 'Que cada operario organice a su gusto', good: false },
  { id: 's8', text: 'Guardar todo en un armario cerrado “por si acaso”', good: false },
]

const AUDIT = [
  { id: 'a1', text: 'Auditoría semanal del líder con lista de chequeo y puntaje publicado', good: true },
  { id: 'a2', text: 'Auditoría cruzada mensual entre áreas', good: true },
  { id: 'a3', text: 'Revisar 5S solo en la auditoría anual de ISO', good: false },
  { id: 'a4', text: 'Reconocer a la estación con mejor puntaje del mes', good: true },
]

function Radar({ values, labels }: { values: number[]; labels: string[] }) {
  const R = 110
  const cx = 160
  const cy = 140
  const pt = (i: number, r: number) => [cx + r * Math.sin((i / values.length) * 2 * Math.PI), cy - r * Math.cos((i / values.length) * 2 * Math.PI)]
  return (
    <svg viewBox="0 0 320 290" width="100%" style={{ maxWidth: 360 }} role="img" aria-label="Radar de auditoría 5S">
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={values.map((_, i) => pt(i, R * f).join(',')).join(' ')} fill="none" stroke="var(--grid)" />
      ))}
      {values.map((_, i) => {
        const [x, y] = pt(i, R)
        const [lx, ly] = pt(i, R + 22)
        return (
          <g key={i}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke="var(--grid)" />
            <text x={lx} y={ly} textAnchor="middle" dy="0.32em" fontSize={11.5} fontWeight={650}>
              {labels[i]}
            </text>
          </g>
        )
      })}
      <polygon points={values.map((v, i) => pt(i, (R * v) / 100).join(',')).join(' ')} fill="var(--s1)" fillOpacity={0.2} stroke="var(--s1)" strokeWidth={2} />
      {values.map((v, i) => {
        const [x, y] = pt(i, (R * v) / 100)
        return <circle key={i} cx={x} cy={y} r={4} fill="var(--s1)" stroke="#fff" strokeWidth={1.5} />
      })}
    </svg>
  )
}

export default function CincoS() {
  const [tab, setTab] = useState<'s12' | 's3' | 's4' | 's5'>('s12')
  const initial = useMemo(() => {
    const rng = makeRng(42)
    return Object.fromEntries(ITEMS.map((it) => [it.id, { x: 40 + rng() * 900, y: 40 + rng() * 170 }]))
  }, [])
  const [pos, setPos] = useState<Record<string, { x: number; y: number }>>(initial)
  const [checked12, setChecked12] = useState(false)
  const [spots, setSpots] = useState<Record<string, 'clean' | 'tag'>>({})
  const [spotSel, setSpotSel] = useState<string | null>(null)
  const [std, setStd] = useState<Record<string, boolean>>({})
  const [aud, setAud] = useState<Record<string, boolean>>({})
  const [done, setDone] = useState(false)
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null)
  const { submit } = useScore()

  const zoneOf = (p: { x: number; y: number }): Zone | null => ZONES.find((z) => p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h)?.id ?? null
  const toLocal = (e: React.PointerEvent) => {
    const svg = svgRef.current!
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse())
    return { x: p.x, y: p.y }
  }

  const placed = ITEMS.filter((it) => zoneOf(pos[it.id]))
  const s1Score = (ITEMS.filter((it) => (it.zone === 'roja') === (zoneOf(pos[it.id]) === 'roja')).length / ITEMS.length) * 100
  const s2Score = (ITEMS.filter((it) => zoneOf(pos[it.id]) === it.zone).length / ITEMS.length) * 100
  const s3Score = (SPOTS.filter((s) => spots[s.id] === (s.source ? 'tag' : 'clean')).length / SPOTS.length) * 100
  const s4Score = (STANDARDS.filter((s) => !!std[s.id] === s.good).length / STANDARDS.length) * 100
  const s5Score = (AUDIT.filter((s) => !!aud[s.id] === s.good).length / AUDIT.length) * 100
  const total = (s1Score + s2Score + s3Score + s4Score + s5Score) / 5

  return (
    <>
      <Theory>
        <h4>Las 5S</h4>
        <ul>
          <li>
            <strong>Seiri (clasificar):</strong> separar lo necesario de lo innecesario; lo innecesario recibe tarjeta roja.
          </li>
          <li>
            <strong>Seiton (ordenar):</strong> un lugar para cada cosa según su frecuencia de uso.
          </li>
          <li>
            <strong>Seiso (limpiar):</strong> limpiar es inspeccionar; se eliminan las fuentes de suciedad.
          </li>
          <li>
            <strong>Seiketsu (estandarizar):</strong> volver visibles las tres primeras S con estándares.
          </li>
          <li>
            <strong>Shitsuke (disciplina):</strong> auditar y sostener el hábito.
          </li>
        </ul>
        <h4>Regla de frecuencia</h4>
        <p>Cada ciclo → al alcance de la mano. Diario → cerca de la estación. Semanal o menos → almacén. Sin uso → tarjeta roja.</p>
        <h4>Cómo usar el simulador</h4>
        <p>Arrastra cada objeto de la mesa desordenada a la zona correcta, limpia la estación, elige los estándares y define cómo auditarás. Al final obtienes el radar de auditoría 5S.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 's12', label: '1-2. Clasificar y ordenar' },
          { id: 's3', label: '3. Limpiar' },
          { id: 's4', label: '4. Estandarizar' },
          { id: 's5', label: '5. Disciplina y auditoría' },
        ]}
      />
      {tab === 's12' && (
        <div className="stack">
          <div className="row">
            <span className="small muted">
              Ubicados {placed.length} de {ITEMS.length}. Arrastra cada objeto desde la mesa a una zona.
            </span>
            <span style={{ flex: 1 }} />
            <button className="btn" onClick={() => setChecked12(true)} disabled={placed.length < ITEMS.length}>
              <CheckCheck size={16} /> Revisar
            </button>
            <button
              className="btn ghost"
              onClick={() => {
                setPos(initial)
                setChecked12(false)
              }}
            >
              <RotateCcw size={16} /> Desordenar
            </button>
          </div>
          <div className="canvas">
            <svg
              ref={svgRef}
              viewBox="0 0 1000 420"
              width="100%"
              onPointerMove={(e) => {
                if (!drag.current) return
                const p = toLocal(e)
                const { id, dx, dy } = drag.current
                setPos((ps) => ({ ...ps, [id]: { x: Math.max(10, Math.min(990, p.x - dx)), y: Math.max(10, Math.min(410, p.y - dy)) } }))
              }}
              onPointerUp={() => (drag.current = null)}
              style={{ touchAction: 'none' }}
              role="img"
              aria-label="Estación de trabajo para ordenar"
            >
              <rect x={20} y={20} width={960} height={210} rx={8} fill="#e8d9b5" stroke="#b49b62" />
              <text x={34} y={42} fontWeight={700} fontSize={13} fill="#6b5a2e">
                Mesa de trabajo
              </text>
              {ZONES.map((z) => (
                <g key={z.id}>
                  <rect x={z.x} y={z.y} width={z.w} height={z.h} rx={8} fill={z.fill} stroke="var(--ink-2)" strokeDasharray="5 4" />
                  <text x={z.x + 10} y={z.y + 20} fontSize={12} fontWeight={700}>
                    {z.label}
                  </text>
                </g>
              ))}
              {ITEMS.map((it) => {
                const p = pos[it.id]
                const z = zoneOf(p)
                const st = checked12 ? (z === it.zone ? 'var(--good)' : 'var(--bad)') : 'var(--ink)'
                const w = Math.max(90, it.label.length * 6.6 + 16)
                return (
                  <g
                    key={it.id}
                    transform={`translate(${p.x},${p.y})`}
                    style={{ cursor: 'grab' }}
                    onPointerDown={(e) => {
                      const l = toLocal(e)
                      drag.current = { id: it.id, dx: l.x - p.x, dy: l.y - p.y }
                      setChecked12(false)
                    }}
                  >
                    <rect x={-w / 2} y={-14} width={w} height={28} rx={14} fill="#fff" stroke={st} strokeWidth={checked12 ? 2.5 : 1.5} />
                    <text textAnchor="middle" dy="0.32em" fontSize={11.5} fontWeight={600} pointerEvents="none">
                      {it.label}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
          {checked12 && (
            <div className="grid g2">
              <ScoreCard score={(s1Score + s2Score) / 2} detail={`Clasificar: ${Math.round(s1Score)} · Ordenar: ${Math.round(s2Score)}. Contorno verde = zona correcta.`} />
              <Feedback tone="info">
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {ITEMS.filter((it) => zoneOf(pos[it.id]) !== it.zone).map((it) => (
                    <li key={it.id}>
                      <strong>{it.label}:</strong> {it.why}
                    </li>
                  ))}
                </ul>
              </Feedback>
            </div>
          )}
        </div>
      )}
      {tab === 's3' && (
        <div className="side-layout" style={{ gridTemplateColumns: 'minmax(0,1fr) 320px' }}>
          <div className="canvas">
            <svg viewBox="0 0 1000 240" width="100%" role="img" aria-label="Estación por limpiar">
              <rect x={20} y={20} width={960} height={200} rx={8} fill="#f1f3f0" stroke="var(--rule)" />
              <rect x={240} y={120} width={140} height={70} fill="var(--paper-2)" stroke="var(--ink)" />
              <text x={310} y={160} textAnchor="middle" fontSize={11}>
                Prensa
              </text>
              <rect x={640} y={110} width={120} height={80} fill="var(--paper-2)" stroke="var(--ink)" />
              <text x={700} y={155} textAnchor="middle" fontSize={11}>
                Enfriador
              </text>
              {SPOTS.map((s) => {
                const st = spots[s.id]
                return (
                  <g key={s.id} onClick={() => setSpotSel(s.id)} style={{ cursor: 'pointer' }} role="button" tabIndex={0} aria-label={s.label} onKeyDown={(e) => e.key === 'Enter' && setSpotSel(s.id)}>
                    <circle
                      cx={s.x}
                      cy={s.y}
                      r={22}
                      fill={st === 'clean' ? 'var(--good-soft)' : st === 'tag' ? 'var(--warn-soft)' : '#5b4a32'}
                      opacity={st ? 1 : 0.75}
                      stroke={spotSel === s.id ? 'var(--signal)' : 'none'}
                      strokeWidth={4}
                    />
                    {st && (
                      <text x={s.x} y={s.y} dy="0.32em" textAnchor="middle" fontSize={10} fontWeight={700}>
                        {st === 'clean' ? 'Limpio' : 'Tarjeta'}
                      </text>
                    )}
                  </g>
                )
              })}
            </svg>
          </div>
          <Panel title="Inspección de limpieza">
            {spotSel ? (
              <>
                <p>{SPOTS.find((s) => s.id === spotSel)!.label}</p>
                <div className="row">
                  <button className="btn" onClick={() => setSpots({ ...spots, [spotSel]: 'clean' })}>
                    Limpiar
                  </button>
                  <button className="btn signal" onClick={() => setSpots({ ...spots, [spotSel]: 'tag' })}>
                    Etiquetar fuente para mantenimiento
                  </button>
                </div>
              </>
            ) : (
              <p className="muted">Haz clic en cada mancha. Si solo limpias una fuente de suciedad, volverá mañana: esas se etiquetan para eliminarlas.</p>
            )}
            <p className="small muted mt">
              Atendidas {Object.keys(spots).length} de {SPOTS.length}
            </p>
            {Object.keys(spots).length === SPOTS.length && (
              <Feedback tone={s3Score === 100 ? 'good' : 'warn'}>
                Puntaje de limpieza: {Math.round(s3Score)}. Las fugas de aceite y refrigerante son fuentes: se etiquetan, no solo se limpian.
              </Feedback>
            )}
          </Panel>
        </div>
      )}
      {tab === 's4' && (
        <Panel title="Elige los estándares que adoptará la estación">
          <div className="stack">
            {STANDARDS.map((s) => (
              <label key={s.id} className="row" style={{ gap: 8 }}>
                <input type="checkbox" checked={!!std[s.id]} onChange={(e) => setStd({ ...std, [s.id]: e.target.checked })} />
                {s.text}
              </label>
            ))}
          </div>
        </Panel>
      )}
      {tab === 's5' && (
        <div className="grid g2">
          <Panel title="¿Cómo sostendrás las 5S?">
            <div className="stack">
              {AUDIT.map((s) => (
                <label key={s.id} className="row" style={{ gap: 8 }}>
                  <input type="checkbox" checked={!!aud[s.id]} onChange={(e) => setAud({ ...aud, [s.id]: e.target.checked })} />
                  {s.text}
                </label>
              ))}
            </div>
            <button
              className="btn mt"
              onClick={() => {
                setDone(true)
                submit(total)
              }}
            >
              Hacer la auditoría 5S final
            </button>
          </Panel>
          {done && (
            <Panel title="Resultado de la auditoría">
              <Radar values={[s1Score, s2Score, s3Score, s4Score, s5Score]} labels={['Clasificar', 'Ordenar', 'Limpiar', 'Estandarizar', 'Disciplina']} />
              <ScoreCard score={total} detail="Promedio de las cinco S. Completa todas las pestañas para subir el puntaje." />
            </Panel>
          )}
        </div>
      )}
    </>
  )
}
