import { useState } from 'react'
import { Download } from 'lucide-react'
import { Feedback, Panel, ScoreCard, StatusChip, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { useSaved } from '../../store/progress'
import { downloadText, toCSV } from '../../lib/format'

interface Char {
  id: string
  name: string
  kind: 'Producto' | 'Proceso'
  data: 'variable' | 'atributo'
  spec: string
  allowedMethod: string[]
  allowedControl: string[]
}
const CHARS: Char[] = [
  { id: 'c1', name: 'Espesor de pared (CTQ)', kind: 'Producto', data: 'variable', spec: '2,50 ± 0,15 mm', allowedMethod: ['Calibrador digital'], allowedControl: ['X̄-R', 'X̄-S'] },
  {
    id: 'c2',
    name: 'Presión de sostenimiento',
    kind: 'Proceso',
    data: 'variable',
    spec: '60–66 bar',
    allowedMethod: ['Lectura del controlador de la máquina'],
    allowedControl: ['Límites bloqueados en la máquina (poka-yoke)', 'I-MR'],
  },
  {
    id: 'c3',
    name: 'Temperatura del molde',
    kind: 'Proceso',
    data: 'variable',
    spec: '55 ± 3 °C',
    allowedMethod: ['Termopar', 'Lectura del controlador de la máquina'],
    allowedControl: ['I-MR', 'Límites bloqueados en la máquina (poka-yoke)'],
  },
  { id: 'c4', name: 'Humedad de la resina', kind: 'Proceso', data: 'variable', spec: '≤ 0,10 %', allowedMethod: ['Analizador de humedad'], allowedControl: ['I-MR'] },
  { id: 'c5', name: 'Rebaba (sí/no)', kind: 'Producto', data: 'atributo', spec: 'Sin rebaba según patrón visual', allowedMethod: ['Inspección visual con patrón'], allowedControl: ['p', 'np'] },
  {
    id: 'c6',
    name: 'Cuatro tornillos instalados',
    kind: 'Producto',
    data: 'atributo',
    spec: '4 de 4 con torque 1,2 N·m',
    allowedMethod: ['Contador de torque del atornillador'],
    allowedControl: ['Límites bloqueados en la máquina (poka-yoke)'],
  },
]
const METHODS = ['Calibrador digital', 'Lectura del controlador de la máquina', 'Termopar', 'Analizador de humedad', 'Inspección visual con patrón', 'Contador de torque del atornillador']
const CONTROLS = ['X̄-R', 'X̄-S', 'I-MR', 'p', 'np', 'c', 'u', 'Límites bloqueados en la máquina (poka-yoke)', 'Lista de chequeo']
const REACT_WORDS = ['detener', 'segregar', 'contener', 'aislar', 'retener', 'ajustar', 'notificar', 'avisar', 'parar', 'bloquear', 'reinspeccionar', 'cuarentena']

interface Row {
  kind: string
  spec: string
  method: string
  size: string
  freq: string
  control: string
  reaction: string
  owner: string
}
const EMPTY: Row = { kind: '', spec: '', method: '', size: '', freq: '', control: '', reaction: '', owner: '' }

function checkRow(c: Char, r: Row) {
  return [
    { label: 'Tipo', ok: r.kind === c.kind },
    { label: 'Especificación', ok: r.spec.trim().length > 2 },
    { label: 'Método de medición', ok: c.allowedMethod.includes(r.method) },
    { label: 'Muestra y frecuencia', ok: Number(r.size) > 0 && r.freq.trim().length > 2 },
    { label: 'Método de control', ok: c.allowedControl.includes(r.control) },
    { label: 'Plan de reacción', ok: r.reaction.trim().length >= 20 && REACT_WORDS.some((w) => r.reaction.toLowerCase().includes(w)) },
    { label: 'Responsable', ok: r.owner.trim().length > 2 },
  ]
}

export default function PlanControl() {
  const [rows, setRows] = useSaved<Record<string, Row>>('plan-control:rows', () => Object.fromEntries(CHARS.map((c) => [c.id, { ...EMPTY }])))
  const [checked, setChecked] = useState(false)
  const { submit } = useScore()
  const set = (id: string, patch: Partial<Row>) => {
    setRows({ ...rows, [id]: { ...rows[id], ...patch } })
    setChecked(false)
  }
  const all = CHARS.flatMap((c) => checkRow(c, rows[c.id]))
  const score = (all.filter((x) => x.ok).length / all.length) * 100

  return (
    <>
      <Theory>
        <h4>Plan de control</h4>
        <p>
          Documento vivo que dice, para cada característica crítica del producto y del proceso, cómo se mide, con qué frecuencia, cómo se controla y qué hacer si se sale. Es la entrega principal de la
          fase Controlar.
        </p>
        <h4>Reglas para elegir el control</h4>
        <ul>
          <li>Variable continua en subgrupos: X̄-R (n ≤ 9) o X̄-S.</li>
          <li>Variable continua individual (un dato por lote o por lectura): I-MR.</li>
          <li>Atributo defectuoso/no defectuoso: p o np. Conteo de defectos: c o u.</li>
          <li>Si se puede, controla la X (parámetro del proceso) con un poka-yoke: es más fuerte que vigilar la Y.</li>
        </ul>
        <h4>Plan de reacción</h4>
        <p>Debe decir qué hacer con el producto sospechoso (contener, segregar) y con el proceso (detener, ajustar), y a quién avisar.</p>
        <h4>Del caso</h4>
        <p>
          Del DOE y del FMEA salieron las variables críticas: espesor (Y), presión de sostenimiento, temperatura del molde y humedad de la resina (X), además de la rebaba y los tornillos faltantes.
        </p>
      </Theory>
      <Panel
        title="Plan de control — línea 2, carcasa CX-200"
        actions={
          <button
            className="btn ghost sm"
            onClick={() =>
              downloadText(
                'plan-de-control.csv',
                '\ufeff' +
                  toCSV([
                    ['Característica', 'Tipo', 'Especificación', 'Método', 'Muestra', 'Frecuencia', 'Control', 'Plan de reacción', 'Responsable'],
                    ...CHARS.map((c) => {
                      const r = rows[c.id]
                      return [c.name, r.kind, r.spec, r.method, r.size, r.freq, r.control, r.reaction, r.owner]
                    }),
                  ]),
                'text/csv',
              )
            }
          >
            <Download size={14} /> Exportar CSV
          </button>
        }
      >
        <div className="scroll-x">
          <table className="table" style={{ minWidth: 1250 }}>
            <thead>
              <tr>
                <th>Característica</th>
                <th>Tipo</th>
                <th>Especificación</th>
                <th>Método de medición</th>
                <th className="num">Muestra</th>
                <th>Frecuencia</th>
                <th>Método de control</th>
                <th>Plan de reacción</th>
                <th>Responsable</th>
              </tr>
            </thead>
            <tbody>
              {CHARS.map((c) => {
                const r = rows[c.id]
                const ch = checkRow(c, r)
                const bad = (i: number) => (checked && !ch[i].ok ? { background: 'var(--bad-soft)' } : undefined)
                return (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.name}</strong>
                      <div className="small muted">dato {c.data}</div>
                    </td>
                    <td style={bad(0)}>
                      <select value={r.kind} onChange={(e) => set(c.id, { kind: e.target.value })} aria-label="Tipo">
                        <option value="">—</option>
                        <option>Producto</option>
                        <option>Proceso</option>
                      </select>
                    </td>
                    <td style={bad(1)}>
                      <input value={r.spec} placeholder={c.spec} onChange={(e) => set(c.id, { spec: e.target.value })} aria-label="Especificación" />
                    </td>
                    <td style={bad(2)}>
                      <select value={r.method} onChange={(e) => set(c.id, { method: e.target.value })} aria-label="Método de medición">
                        <option value="">—</option>
                        {METHODS.map((m) => (
                          <option key={m}>{m}</option>
                        ))}
                      </select>
                    </td>
                    <td style={{ width: 70, ...bad(3) }}>
                      <input type="number" value={r.size} onChange={(e) => set(c.id, { size: e.target.value })} aria-label="Tamaño de muestra" />
                    </td>
                    <td style={bad(3)}>
                      <input value={r.freq} placeholder="p. ej. cada hora" onChange={(e) => set(c.id, { freq: e.target.value })} aria-label="Frecuencia" />
                    </td>
                    <td style={bad(4)}>
                      <select value={r.control} onChange={(e) => set(c.id, { control: e.target.value })} aria-label="Método de control">
                        <option value="">—</option>
                        {CONTROLS.map((m) => (
                          <option key={m}>{m}</option>
                        ))}
                      </select>
                    </td>
                    <td style={{ minWidth: 240, ...bad(5) }}>
                      <input value={r.reaction} placeholder="Qué hacer si se sale…" onChange={(e) => set(c.id, { reaction: e.target.value })} aria-label="Plan de reacción" />
                    </td>
                    <td style={bad(6)}>
                      <input value={r.owner} onChange={(e) => set(c.id, { owner: e.target.value })} aria-label="Responsable" />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="grid g2 mt">
        <div className="stack">
          <button
            className="btn"
            onClick={() => {
              setChecked(true)
              submit(score)
            }}
          >
            Revisar plan de control
          </button>
          {checked && <ScoreCard score={score} detail={`${all.filter((x) => x.ok).length} de ${all.length} campos correctos. Las celdas en rojo necesitan ajuste.`} />}
        </div>
        {checked && (
          <Panel title="Detalle por característica">
            <div className="stack" style={{ gap: 8 }}>
              {CHARS.map((c) => (
                <div key={c.id}>
                  <strong className="small">{c.name}</strong>
                  <div className="row" style={{ gap: 4 }}>
                    {checkRow(c, rows[c.id]).map((x) => (
                      <StatusChip key={x.label} ok={x.ok}>
                        {x.label}
                      </StatusChip>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <Feedback tone="info">
              Un buen plan de reacción tiene dos partes: qué hacer con el producto (contener, segregar, reinspeccionar desde la última muestra buena) y qué hacer con el proceso (detener, ajustar,
              avisar).
            </Feedback>
          </Panel>
        )}
      </div>
    </>
  )
}
