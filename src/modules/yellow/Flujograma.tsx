import { useState } from 'react'
import { Feedback, Panel, ScoreCard, StatusChip, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { DiagramBoard, type Diagram, type Shape } from '../../engines/diagram/DiagramBoard'
import { useSaved } from '../../store/progress'
import { uid } from '../../lib/format'

const PALETTE: { shape: Shape; label: string; text: string }[] = [
  { shape: 'terminal', label: 'Inicio / Fin', text: 'Inicio' },
  { shape: 'process', label: 'Actividad', text: 'Actividad' },
  { shape: 'decision', label: 'Decisión', text: '¿Condición?' },
  { shape: 'document', label: 'Documento', text: 'Documento' },
  { shape: 'data', label: 'Entrada / salida', text: 'Dato' },
  { shape: 'storage', label: 'Almacenamiento', text: 'Almacén' },
]

const REQUIRED = [
  { id: 'r1', label: 'Recibir el camión / material', kw: ['recib'] },
  { id: 'r2', label: 'Verificar remisión contra orden de compra', kw: ['remisi', 'orden de compra', 'documento', 'verificar doc'] },
  { id: 'r3', label: 'Tomar muestra e inspeccionar (humedad, color)', kw: ['inspecc', 'muestra', 'humedad'] },
  { id: 'r4', label: 'Decisión: ¿cumple especificación?', kw: ['cumple'] },
  { id: 'r5', label: 'Almacenar en bodega de materia prima', kw: ['almacen'] },
  { id: 'r6', label: 'Rechazar / devolver al proveedor', kw: ['rechaz', 'devol'] },
]

const EMPTY: Diagram = {
  nodes: [
    { id: 'n1', x: 120, y: 60, label: 'Inicio', shape: 'terminal' },
    { id: 'n2', x: 120, y: 470, label: 'Fin', shape: 'terminal' },
  ],
  edges: [],
}

const EXAMPLE: Diagram = {
  nodes: [
    { id: 'a', x: 140, y: 50, label: 'Inicio', shape: 'terminal' },
    { id: 'b', x: 140, y: 130, label: 'Recibir camión de resina', shape: 'process' },
    { id: 'c', x: 140, y: 215, label: 'Verificar remisión vs. orden de compra', shape: 'document' },
    { id: 'd', x: 140, y: 305, label: '¿Documentos correctos?', shape: 'decision' },
    { id: 'e', x: 400, y: 305, label: 'Tomar muestra e inspeccionar humedad y color', shape: 'process' },
    { id: 'f', x: 660, y: 305, label: '¿Cumple especificación?', shape: 'decision' },
    { id: 'g', x: 660, y: 430, label: 'Almacenar en bodega MP', shape: 'storage' },
    { id: 'h', x: 400, y: 430, label: 'Rechazar y devolver al proveedor', shape: 'process' },
    { id: 'i', x: 880, y: 430, label: 'Fin', shape: 'terminal' },
  ],
  edges: [
    { id: 'e1', from: 'a', to: 'b' },
    { id: 'e2', from: 'b', to: 'c' },
    { id: 'e3', from: 'c', to: 'd' },
    { id: 'e4', from: 'd', to: 'e', label: 'Sí' },
    { id: 'e5', from: 'd', to: 'h', label: 'No' },
    { id: 'e6', from: 'e', to: 'f' },
    { id: 'e7', from: 'f', to: 'g', label: 'Sí' },
    { id: 'e8', from: 'f', to: 'h', label: 'No' },
    { id: 'e9', from: 'g', to: 'i' },
    { id: 'e10', from: 'h', to: 'i' },
  ],
}

function validateFlow(d: Diagram) {
  const ins = (id: string) => d.edges.filter((e) => e.to === id).length
  const outs = (id: string) => d.edges.filter((e) => e.from === id)
  const terminals = d.nodes.filter((n) => n.shape === 'terminal')
  const starts = terminals.filter((n) => ins(n.id) === 0 && outs(n.id).length > 0)
  const ends = terminals.filter((n) => outs(n.id).length === 0 && ins(n.id) > 0)
  const middle = d.nodes.filter((n) => n.shape !== 'terminal')
  const dangling = middle.filter((n) => ins(n.id) === 0 || outs(n.id).length === 0)
  const decisions = d.nodes.filter((n) => n.shape === 'decision')
  const badDecisions = decisions.filter((n) => outs(n.id).length !== 2 || outs(n.id).some((e) => !e.label))
  const reach = new Set<string>()
  const stack = starts.map((s) => s.id)
  while (stack.length) {
    const x = stack.pop()!
    if (reach.has(x)) continue
    reach.add(x)
    outs(x).forEach((e) => stack.push(e.to))
  }
  const unreachable = d.nodes.filter((n) => !reach.has(n.id))
  const checks = [
    { ok: starts.length === 1, text: 'Un único inicio', detail: `${starts.length} inicio(s) conectados` },
    { ok: ends.length >= 1, text: 'Al menos un fin', detail: `${ends.length} fin(es) conectados` },
    { ok: dangling.length === 0, text: 'Cada paso tiene entrada y salida', detail: dangling.length ? `Revisa: ${dangling.map((n) => n.label).join(', ')}` : 'Correcto' },
    {
      ok: decisions.length > 0 && badDecisions.length === 0,
      text: 'Decisiones con dos salidas etiquetadas',
      detail: decisions.length === 0 ? 'No hay decisiones' : badDecisions.length ? `Revisa: ${badDecisions.map((n) => n.label).join(', ')}` : 'Correcto',
    },
    {
      ok: unreachable.length === 0 && d.nodes.length > 2,
      text: 'Todo es alcanzable desde el inicio',
      detail: unreachable.length ? `Sin conexión: ${unreachable.map((n) => n.label).join(', ')}` : 'Correcto',
    },
  ]
  return checks
}

export default function Flujograma() {
  const [diagram, setDiagram] = useSaved<Diagram>('flujograma:diagram', EMPTY)
  const [checked, setChecked] = useState(false)
  const [peeked, setPeeked] = useState(false)
  const { submit } = useScore()
  const checks = validateFlow(diagram)
  const text = diagram.nodes.map((n) => n.label.toLowerCase()).join(' | ')
  const coverage = REQUIRED.map((r) => ({ ...r, ok: r.kw.some((k) => text.includes(k)) }))
  const score = (checks.filter((c) => c.ok).length / checks.length) * 60 + (coverage.filter((c) => c.ok).length / coverage.length) * 40

  const add = (shape: Shape, label: string) => {
    const n = diagram.nodes.length
    setDiagram({ ...diagram, nodes: [...diagram.nodes, { id: uid('n'), x: 300 + (n % 4) * 160, y: 80 + Math.floor(n / 4) * 100, label, shape }] })
    setChecked(false)
  }

  return (
    <>
      <Theory>
        <h4>Diagrama de flujo</h4>
        <p>Representa el proceso paso a paso con símbolos estándar (ANSI/ISO 5807). Permite ver reprocesos, decisiones, esperas y responsabilidades.</p>
        <ul>
          <li>Óvalo: inicio y fin.</li>
          <li>Rectángulo: actividad (verbo + objeto).</li>
          <li>Rombo: decisión con dos salidas (Sí / No).</li>
          <li>Documento, entrada/salida de datos y almacenamiento.</li>
        </ul>
        <h4>Reglas de validación</h4>
        <p>Un solo inicio, al menos un fin, ningún paso suelto, cada decisión con dos salidas etiquetadas y todo alcanzable desde el inicio.</p>
        <h4>Caso</h4>
        <p>
          Documenta la recepción de resina: llega el camión, se verifica la remisión contra la orden de compra; si los documentos están mal se rechaza. Si están bien se toma una muestra y se
          inspecciona humedad y color; si cumple se almacena, si no se devuelve al proveedor.
        </p>
      </Theory>
      <div className="side-layout" style={{ gridTemplateColumns: 'minmax(0,1fr) 300px' }}>
        <DiagramBoard
          value={diagram}
          onChange={(d) => {
            setDiagram(d)
            setChecked(false)
          }}
          height={540}
          toolbar={
            <>
              {PALETTE.map((p) => (
                <button key={p.shape} className="btn ghost sm" onClick={() => add(p.shape, p.text)}>
                  + {p.label}
                </button>
              ))}
            </>
          }
        />
        <div className="stack">
          <Panel title="Validación automática">
            <div className="stack" style={{ gap: 6 }}>
              {checks.map((c) => (
                <div key={c.text}>
                  <StatusChip ok={c.ok}>{c.text}</StatusChip>
                  <div className="small muted">{c.detail}</div>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Pasos del caso">
            <div className="stack" style={{ gap: 4 }}>
              {coverage.map((c) => (
                <StatusChip key={c.id} ok={c.ok}>
                  {c.label}
                </StatusChip>
              ))}
            </div>
          </Panel>
          <div className="row">
            <button
              className="btn"
              onClick={() => {
                setChecked(true)
                submit(peeked ? Math.min(score, 50) : score)
              }}
            >
              Evaluar diagrama
            </button>
            <button
              className="btn ghost sm"
              onClick={() => {
                setPeeked(false)
                setDiagram(EMPTY)
              }}
            >
              Lienzo vacío
            </button>
            <button
              className="btn ghost sm"
              onClick={() => {
                setPeeked(true)
                setDiagram(EXAMPLE)
              }}
            >
              Ver ejemplo resuelto
            </button>
          </div>
          {checked && (
            <ScoreCard
              score={peeked ? Math.min(score, 50) : score}
              detail={
                peeked ? 'Usaste el ejemplo resuelto: el puntaje se limita a 50. Construye el diagrama desde un lienzo vacío para aprobar.' : '60 % estructura, 40 % cobertura de los pasos del caso.'
              }
            />
          )}
          <Feedback tone="info">
            Selecciona un nodo, pulsa “Conectar desde el seleccionado” y luego haz clic en el destino. Doble clic para editar el texto. Las salidas de un rombo se etiquetan Sí/No automáticamente.
          </Feedback>
        </div>
      </div>
    </>
  )
}
