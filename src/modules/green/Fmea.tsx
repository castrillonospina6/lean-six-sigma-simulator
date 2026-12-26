import { useState } from 'react'
import { Download, Plus, Trash2 } from 'lucide-react'
import { Feedback, Formula, Panel, ScoreCard, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { BarChart } from '../../engines/charts/Charts'
import { useSaved } from '../../store/progress'
import { downloadText, toCSV, uid } from '../../lib/format'

interface Row {
  id: string
  step: string
  mode: string
  effect: string
  cause: string
  control: string
  s: number
  o: number
  d: number
  action: string
  s2: number
  o2: number
  d2: number
  expert?: [number, number, number]
}

const CASE: Row[] = [
  {
    id: 'r1',
    step: 'Secado de resina',
    mode: 'Humedad > 0,10 %',
    effect: 'Burbujas y piezas frágiles que se rompen en el cliente',
    cause: 'Secador sin control de punto de rocío',
    control: 'Medición de humedad una vez por turno',
    s: 0,
    o: 0,
    d: 0,
    action: '',
    s2: 0,
    o2: 0,
    d2: 0,
    expert: [7, 5, 5],
  },
  {
    id: 'r2',
    step: 'Inyección',
    mode: 'Rebaba en línea de partición',
    effect: 'Rechazo; riesgo de corte para el operario del cliente',
    cause: 'Presión de sostenimiento alta y desgaste del molde',
    control: 'Inspección visual 100 %',
    s: 0,
    o: 0,
    d: 0,
    action: '',
    s2: 0,
    o2: 0,
    d2: 0,
    expert: [6, 7, 6],
  },
  {
    id: 'r3',
    step: 'Inyección',
    mode: 'Espesor de pared bajo',
    effect: 'El clip se rompe en el ensamble del cliente',
    cause: 'Temperatura del molde fuera de rango',
    control: 'Calibrador por muestreo cada 2 h',
    s: 0,
    o: 0,
    d: 0,
    action: '',
    s2: 0,
    o2: 0,
    d2: 0,
    expert: [8, 5, 6],
  },
  {
    id: 'r4',
    step: 'Inyección',
    mode: 'Rechupe',
    effect: 'Defecto estético en cara posterior',
    cause: 'Tiempo de enfriamiento corto',
    control: 'Inspección visual 100 %',
    s: 0,
    o: 0,
    d: 0,
    action: '',
    s2: 0,
    o2: 0,
    d2: 0,
    expert: [4, 4, 5],
  },
  {
    id: 'r5',
    step: 'Ensamble',
    mode: 'Tornillo faltante',
    effect: 'La carcasa se suelta durante el uso del electrodoméstico',
    cause: 'Operario interrumpido olvida un tornillo',
    control: 'Ninguno',
    s: 0,
    o: 0,
    d: 0,
    action: '',
    s2: 0,
    o2: 0,
    d2: 0,
    expert: [9, 4, 9],
  },
  {
    id: 'r6',
    step: 'Ensamble',
    mode: 'Carcasa montada invertida',
    effect: 'No ensambla en el cliente: paro de su línea',
    cause: 'Pieza casi simétrica',
    control: 'Inspección final visual',
    s: 0,
    o: 0,
    d: 0,
    action: '',
    s2: 0,
    o2: 0,
    d2: 0,
    expert: [7, 3, 7],
  },
  {
    id: 'r7',
    step: 'Empaque',
    mode: 'Etiqueta de otro cliente',
    effect: 'Despacho al cliente equivocado',
    cause: 'Dos clientes empacados en la misma mesa',
    control: 'Ninguno',
    s: 0,
    o: 0,
    d: 0,
    action: '',
    s2: 0,
    o2: 0,
    d2: 0,
    expert: [6, 3, 8],
  },
]

const SCALES = {
  S: [
    '1 Sin efecto perceptible',
    '2–3 Efecto menor, molestia leve',
    '4–6 Pérdida parcial de función o estética; reproceso',
    '7–8 Pérdida de función principal; cliente muy insatisfecho',
    '9–10 Afecta la seguridad o el cumplimiento legal',
  ],
  O: ['1 Prácticamente imposible', '2–3 Muy baja (≤ 1 en 10.000)', '4–5 Ocasional (≈ 1 en 1.000)', '6–7 Frecuente (≈ 1 en 100)', '8–10 Muy alta (≥ 1 en 20)'],
  D: ['1–2 Detección segura (poka-yoke de control)', '3–4 Alta (control automático)', '5–6 Moderada (muestreo con instrumento)', '7–8 Baja (inspección visual)', '9–10 Casi imposible / sin control'],
}

/** Aproximación simplificada de la prioridad de acción AIAG-VDA */
function actionPriority(s: number, o: number, d: number): 'H' | 'M' | 'L' | '' {
  if (!s || !o || !d) return ''
  if (s >= 9) return o >= 4 || d >= 7 ? 'H' : o >= 2 ? 'M' : 'L'
  if (s >= 7) return o >= 6 || (o >= 4 && d >= 7) ? 'H' : o >= 4 || d >= 5 ? 'M' : 'L'
  if (s >= 4) return o >= 8 ? 'H' : (o >= 6 && d >= 5) || (o >= 4 && d >= 7) ? 'M' : 'L'
  return o >= 8 && d >= 5 ? 'M' : 'L'
}
const AP_LABEL = { H: 'Alta', M: 'Media', L: 'Baja', '': '—' }

export default function Fmea() {
  const [rows, setRows] = useSaved<Row[]>('fmea:rows', CASE)
  const [top, setTop] = useState<string[]>([])
  const [checked, setChecked] = useState(false)
  const { submit } = useScore()
  const set = (id: string, patch: Partial<Row>) => {
    setRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)))
    setChecked(false)
  }
  const rpn = (r: Row) => r.s * r.o * r.d
  const rpn2 = (r: Row) => r.s2 * r.o2 * r.d2
  const caseRows = rows.filter((r) => r.expert)
  const ratingPts = caseRows.reduce((s, r) => s + [r.s, r.o, r.d].filter((v, i) => Math.abs(v - r.expert![i]) <= 1).length, 0)
  const ratingScore = caseRows.length ? (ratingPts / (caseRows.length * 3)) * 100 : 0
  const expertTop = [...caseRows]
    .sort((a, b) => b.expert!.reduce((x, y) => x * y, 1) - a.expert!.reduce((x, y) => x * y, 1))
    .slice(0, 3)
    .map((r) => r.id)
  const topScore = (top.filter((t) => expertTop.includes(t)).length / 3) * 100
  const score = ratingScore * 0.7 + topScore * 0.3
  const complete = caseRows.every((r) => r.s && r.o && r.d) && top.length === 3
  const sorted = [...rows].filter((r) => rpn(r) > 0).sort((a, b) => rpn(b) - rpn(a))
  const num = (v: string) => Math.max(0, Math.min(10, Math.round(Number(v) || 0)))

  return (
    <>
      <Theory>
        <h4>Análisis de modo y efecto de falla</h4>
        <p>Para cada paso del proceso se listan los modos de falla posibles, su efecto, su causa y los controles actuales. Luego se califican de 1 a 10:</p>
        <ul>
          <li>
            <strong>Severidad (S):</strong> gravedad del efecto para el cliente.
          </li>
          <li>
            <strong>Ocurrencia (O):</strong> probabilidad de que ocurra la causa.
          </li>
          <li>
            <strong>Detección (D):</strong> capacidad del control para detectar la falla antes de que llegue al cliente (10 = no se detecta).
          </li>
        </ul>
        <Formula>NPR = S × O × D (1 a 1.000)</Formula>
        <p>La metodología AIAG-VDA reemplaza el NPR por la prioridad de acción (AP), que da más peso a la severidad. Aquí se muestra una aproximación simplificada.</p>
        <h4>Cómo usar el simulador</h4>
        <p>
          Califica cada fila del caso usando las escalas, elige las tres fallas que atenderías primero y propone acciones con su calificación esperada. Se compara con la calificación del equipo
          experto (±1).
        </p>
      </Theory>
      <details className="panel mb">
        <summary style={{ cursor: 'pointer', fontWeight: 650 }}>Escalas de calificación</summary>
        <div className="grid g3 mt">
          {(Object.keys(SCALES) as (keyof typeof SCALES)[]).map((k) => (
            <div key={k}>
              <h4>{k === 'S' ? 'Severidad' : k === 'O' ? 'Ocurrencia' : 'Detección'}</h4>
              <ul className="small" style={{ paddingLeft: 18 }}>
                {SCALES[k].map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </details>
      <Panel
        title="Matriz FMEA de proceso — carcasa CX-200"
        actions={
          <>
            <button
              className="btn ghost sm"
              onClick={() =>
                downloadText(
                  'fmea.csv',
                  '\ufeff' +
                    toCSV([
                      ['Paso', 'Modo de falla', 'Efecto', 'Causa', 'Control', 'S', 'O', 'D', 'NPR', 'AP', 'Acción', 'S′', 'O′', 'D′', 'NPR′'],
                      ...rows.map((r) => [r.step, r.mode, r.effect, r.cause, r.control, r.s, r.o, r.d, rpn(r), AP_LABEL[actionPriority(r.s, r.o, r.d)], r.action, r.s2, r.o2, r.d2, rpn2(r)]),
                    ]),
                  'text/csv',
                )
              }
            >
              <Download size={14} /> Exportar CSV
            </button>
            <button
              className="btn ghost sm"
              onClick={() => setRows([...rows, { id: uid('r'), step: '', mode: '', effect: '', cause: '', control: '', s: 0, o: 0, d: 0, action: '', s2: 0, o2: 0, d2: 0 }])}
            >
              <Plus size={14} /> Fila
            </button>
          </>
        }
      >
        <div className="scroll-x">
          <table className="table" style={{ minWidth: 1300 }}>
            <thead>
              <tr>
                <th>Top 3</th>
                <th>Paso</th>
                <th>Modo de falla</th>
                <th>Efecto</th>
                <th>Causa</th>
                <th>Control actual</th>
                <th className="num">S</th>
                <th className="num">O</th>
                <th className="num">D</th>
                <th className="num">NPR</th>
                <th>AP</th>
                <th>Acción recomendada</th>
                <th className="num">S′</th>
                <th className="num">O′</th>
                <th className="num">D′</th>
                <th className="num">NPR′</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const ap = actionPriority(r.s, r.o, r.d)
                const wrong = (i: number, v: number) => checked && r.expert && Math.abs(v - r.expert[i]) > 1
                return (
                  <tr key={r.id} className={ap === 'H' ? 'crit' : ''}>
                    <td>
                      <input
                        type="checkbox"
                        checked={top.includes(r.id)}
                        disabled={!top.includes(r.id) && top.length >= 3}
                        onChange={(e) => {
                          setTop(e.target.checked ? [...top, r.id] : top.filter((x) => x !== r.id))
                          setChecked(false)
                        }}
                        aria-label="Prioridad top 3"
                      />
                    </td>
                    {(['step', 'mode', 'effect', 'cause', 'control'] as const).map((f) => (
                      <td key={f}>{r.expert ? <span className="small">{r[f]}</span> : <input value={r[f]} onChange={(e) => set(r.id, { [f]: e.target.value })} aria-label={f} />}</td>
                    ))}
                    {(['s', 'o', 'd'] as const).map((f, i) => (
                      <td key={f} style={{ width: 54 }}>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={r[f] || ''}
                          onChange={(e) => set(r.id, { [f]: num(e.target.value) })}
                          aria-label={f.toUpperCase()}
                          style={wrong(i, r[f]) ? { borderColor: 'var(--bad)', background: 'var(--bad-soft)' } : undefined}
                        />
                      </td>
                    ))}
                    <td className="num">
                      <strong>{rpn(r) || '—'}</strong>
                    </td>
                    <td>{ap && <span className={`chip ${ap === 'H' ? 'bad' : ap === 'M' ? 'warn' : 'good'}`}>{AP_LABEL[ap]}</span>}</td>
                    <td style={{ minWidth: 200 }}>
                      <input value={r.action} onChange={(e) => set(r.id, { action: e.target.value })} placeholder="Acción…" aria-label="Acción recomendada" />
                    </td>
                    {(['s2', 'o2', 'd2'] as const).map((f) => (
                      <td key={f} style={{ width: 54 }}>
                        <input type="number" min={1} max={10} value={r[f] || ''} onChange={(e) => set(r.id, { [f]: num(e.target.value) })} aria-label={f} />
                      </td>
                    ))}
                    <td className="num">{rpn2(r) || '—'}</td>
                    <td>
                      {!r.expert && (
                        <button className="btn ghost icon sm" onClick={() => setRows(rows.filter((x) => x.id !== r.id))} aria-label="Eliminar fila">
                          <Trash2 size={13} />
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="grid g2 mt">
        <Panel>
          {sorted.length ? (
            <BarChart
              title="NPR antes y después de las acciones"
              categories={sorted.map((r) => r.mode || 'Sin nombre')}
              series={[
                { name: 'NPR actual', color: 'var(--s8)', values: sorted.map(rpn) },
                { name: 'NPR después', color: 'var(--s3)', values: sorted.map(rpn2) },
              ]}
              height={280}
              yFormat={(v) => String(Math.round(v))}
            />
          ) : (
            <p className="muted">Califica S, O y D para ver el Pareto de riesgos.</p>
          )}
        </Panel>
        <div className="stack">
          <button
            className="btn"
            disabled={!complete}
            onClick={() => {
              setChecked(true)
              submit(score)
            }}
          >
            Comparar con el equipo experto
          </button>
          {!complete && <span className="small muted">Califica todas las filas del caso y marca 3 prioridades.</span>}
          {checked && (
            <>
              <ScoreCard score={score} detail={`Calificaciones dentro de ±1: ${ratingPts}/${caseRows.length * 3} · prioridades ${top.filter((t) => expertTop.includes(t)).length}/3`} />
              <Feedback tone="info">
                Calificación experta (S-O-D): {caseRows.map((r) => `${r.mode}: ${r.expert!.join('-')}`).join(' · ')}. Primero: tornillo faltante (severidad 9 sin control), rebaba y espesor bajo.
                Celdas rojas = fuera de ±1.
              </Feedback>
            </>
          )}
        </div>
      </div>
    </>
  )
}
