import { useMemo, useState } from 'react'
import { Feedback, Kpi, Panel, ScoreCard, Seg, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { BarChart } from '../../engines/charts/Charts'
import { makeRng } from '../../lib/random'
import { fmt } from '../../lib/format'

type Method = 'contacto' | 'valor' | 'paso'
type Fn = 'control' | 'advertencia'

interface Scenario {
  id: string
  title: string
  story: string
  errorRate: number
  hotspots: { id: string; x: number; y: number; label: string; correct: boolean; why: string }[]
  draw: () => React.ReactNode
  method: Method
  mechanisms: { id: string; text: string; method: Method; fn: Fn; effect: number; good: boolean }[]
}

const SCENARIOS: Scenario[] = [
  {
    id: 's1',
    title: 'Estación 1: montaje de la carcasa en la plantilla',
    story: 'La carcasa es casi simétrica. Cerca de 1 de cada 120 veces el operario la monta girada 180° y el clip queda en el lado equivocado; el defecto se detecta en el cliente.',
    errorRate: 1 / 120,
    method: 'contacto',
    hotspots: [
      { id: 'h1', x: 200, y: 120, label: 'Plantilla de asiento', correct: true, why: 'La plantilla acepta la pieza en ambas orientaciones: ahí nace el error.' },
      { id: 'h2', x: 420, y: 90, label: 'Atornillador', correct: false, why: 'El atornillador funciona bien; no causa la orientación errónea.' },
      { id: 'h3', x: 560, y: 150, label: 'Bandeja de salida', correct: false, why: 'Aquí el error ya ocurrió.' },
      { id: 'h4', x: 80, y: 160, label: 'Contenedor de carcasas', correct: false, why: 'Las carcasas llegan bien; el error ocurre al montarlas.' },
    ],
    mechanisms: [
      { id: 'm1', text: 'Pin guía asimétrico en la plantilla: la pieza solo entra en la posición correcta', method: 'contacto', fn: 'control', effect: 1, good: true },
      { id: 'm2', text: 'Letrero “verifique la orientación” sobre la mesa', method: 'contacto', fn: 'advertencia', effect: 0.3, good: false },
      { id: 'm3', text: 'Inspección visual adicional al final de la línea', method: 'paso', fn: 'advertencia', effect: 0.8, good: false },
    ],
    draw: () => (
      <>
        <rect x={40} y={130} width={90} height={60} fill="var(--paper-2)" stroke="var(--ink)" />
        <rect x={150} y={100} width={100} height={50} fill="#cfd6e4" stroke="var(--ink)" />
        <rect x={395} y={50} width={14} height={60} fill="var(--ink-2)" />
        <rect x={510} y={130} width={100} height={50} fill="var(--paper-2)" stroke="var(--ink)" />
      </>
    ),
  },
  {
    id: 's2',
    title: 'Estación 2: atornillado de 4 tornillos',
    story: 'Cuando la operaria es interrumpida, a veces olvida un tornillo. Ocurre en 1 de cada 250 piezas y la carcasa se suelta en el ensamble del cliente.',
    errorRate: 1 / 250,
    method: 'valor',
    hotspots: [
      { id: 'h1', x: 120, y: 120, label: 'Dispensador de tornillos', correct: false, why: 'Entrega tornillos sin problema; no cuenta cuántos se usan.' },
      { id: 'h2', x: 320, y: 110, label: 'Secuencia de atornillado', correct: true, why: 'Nada asegura que se completen los 4 aprietes antes de liberar la pieza.' },
      { id: 'h3', x: 520, y: 120, label: 'Instrucción de trabajo', correct: false, why: 'La instrucción es correcta; el problema es depender de la memoria.' },
    ],
    mechanisms: [
      { id: 'm1', text: 'Contador de aprietes del atornillador: la plantilla no libera la pieza hasta registrar 4 torques correctos', method: 'valor', fn: 'control', effect: 1, good: true },
      { id: 'm2', text: 'Kit con exactamente 4 tornillos por pieza (bandeja de conteo)', method: 'valor', fn: 'advertencia', effect: 0.9, good: true },
      { id: 'm3', text: 'Capacitar de nuevo a la operaria', method: 'paso', fn: 'advertencia', effect: 0.2, good: false },
    ],
    draw: () => (
      <>
        <rect x={80} y={90} width={80} height={60} fill="var(--paper-2)" stroke="var(--ink)" />
        <rect x={270} y={100} width={100} height={44} fill="#c9ced8" stroke="var(--ink)" />
        {[0, 1, 2, 3].map((i) => (
          <circle key={i} cx={285 + i * 23} cy={122} r={4} fill={i === 2 ? '#fff' : 'var(--ink)'} stroke="var(--ink)" />
        ))}
        <rect x={480} y={80} width={90} height={80} fill="#fff" stroke="var(--ink)" />
      </>
    ),
  },
  {
    id: 's3',
    title: 'Estación 3: empaque y etiquetado',
    story: 'Se empacan carcasas para dos clientes en la misma mesa. En 1 de cada 400 cajas la etiqueta corresponde al otro cliente.',
    errorRate: 1 / 400,
    method: 'paso',
    hotspots: [
      { id: 'h1', x: 140, y: 110, label: 'Impresora de etiquetas', correct: false, why: 'Imprime bien; el error es tomar la etiqueta equivocada.' },
      { id: 'h2', x: 330, y: 140, label: 'Momento de pegar la etiqueta', correct: true, why: 'Ningún paso verifica que la etiqueta corresponda a la orden antes de cerrar la caja.' },
      { id: 'h3', x: 530, y: 110, label: 'Estiba de cajas', correct: false, why: 'Para entonces la caja ya está mal etiquetada.' },
    ],
    mechanisms: [
      { id: 'm1', text: 'Escáner que compara etiqueta y orden; la cinta selladora no se activa si no coinciden', method: 'paso', fn: 'control', effect: 1, good: true },
      { id: 'm2', text: 'Etiquetas de colores distintos por cliente', method: 'contacto', fn: 'advertencia', effect: 0.7, good: false },
      { id: 'm3', text: 'Auditoría semanal de cajas en bodega', method: 'paso', fn: 'advertencia', effect: 0.3, good: false },
    ],
    draw: () => (
      <>
        <rect x={100} y={80} width={80} height={60} fill="var(--paper-2)" stroke="var(--ink)" />
        <rect x={280} y={110} width={100} height={70} fill="#e8d9b5" stroke="#b49b62" />
        <rect x={490} y={70} width={90} height={90} fill="#e8d9b5" stroke="#b49b62" />
      </>
    ),
  },
]

const METHODS: { id: Method; label: string; desc: string }[] = [
  { id: 'contacto', label: 'Contacto', desc: 'Detecta forma, tamaño o posición física' },
  { id: 'valor', label: 'Valor fijo', desc: 'Verifica que se complete un número de movimientos' },
  { id: 'paso', label: 'Paso-movimiento', desc: 'Verifica que se siga la secuencia correcta' },
]

function simulate(rate: number, effect: number, seed: number) {
  const rng = makeRng(seed)
  const N = 10000
  let made = 0
  let escapedBefore = 0
  let escapedAfter = 0
  for (let i = 0; i < N; i++) {
    if (rng() < rate) {
      made++
      const inspected = rng() < 0.8 // inspección actual detecta 80 %
      if (!inspected) escapedBefore++
      if (rng() > effect && !inspected) escapedAfter++
    }
  }
  return { N, made, escapedBefore, escapedAfter }
}

export default function PokaYoke() {
  const [idx, setIdx] = useState(0)
  const [state, setState] = useState<Record<string, { spot?: string; method?: Method; mech?: string }>>({})
  const [checked, setChecked] = useState(false)
  const { submit } = useScore()
  const sc = SCENARIOS[idx]
  const st = state[sc.id] ?? {}
  const set = (patch: Partial<(typeof state)[string]>) => {
    setState({ ...state, [sc.id]: { ...st, ...patch } })
    setChecked(false)
  }
  const mech = sc.mechanisms.find((m) => m.id === st.mech)
  const sim = useMemo(() => simulate(sc.errorRate, mech?.effect ?? 0, 7 + idx), [sc, mech, idx])

  const scoreOf = (s: Scenario) => {
    const x = state[s.id] ?? {}
    const spot = s.hotspots.find((h) => h.id === x.spot)?.correct ? 1 : 0
    const meth = x.method === s.method ? 1 : 0
    const m = s.mechanisms.find((k) => k.id === x.mech)
    const mm = m ? (m.good && m.fn === 'control' ? 1 : m.good ? 0.6 : 0) : 0
    return ((spot + meth + mm) / 3) * 100
  }
  const total = SCENARIOS.reduce((s, x) => s + scoreOf(x), 0) / SCENARIOS.length
  const allDone = SCENARIOS.every((s) => state[s.id]?.spot && state[s.id]?.method && state[s.id]?.mech)
  const spot = sc.hotspots.find((h) => h.id === st.spot)

  return (
    <>
      <Theory>
        <h4>Poka-yoke</h4>
        <p>
          Dispositivo o método que hace imposible cometer un error, o que lo detecta de inmediato antes de que se convierta en defecto. Shigeo Shingo lo propuso como alternativa a la inspección por
          muestreo.
        </p>
        <h4>Métodos</h4>
        <ul>
          {METHODS.map((m) => (
            <li key={m.id}>
              <strong>{m.label}:</strong> {m.desc}.
            </li>
          ))}
        </ul>
        <h4>Funciones</h4>
        <p>
          <strong>Control:</strong> detiene el proceso o impide continuar (preferible). <strong>Advertencia:</strong> alerta con luz o sonido, pero depende de que alguien reaccione.
        </p>
        <h4>Cómo usar el simulador</h4>
        <p>
          En cada estación encuentra el punto donde se origina el error, clasifica el tipo de poka-yoke que corresponde y elige el mecanismo. La simulación de 10.000 piezas muestra los defectos que
          llegan al cliente antes y después.
        </p>
      </Theory>
      <div className="row mb">
        <Seg value={idx} onChange={setIdx} options={SCENARIOS.map((_, i) => ({ value: i, label: `Estación ${i + 1}` }))} />
      </div>
      <div className="grid g2">
        <div className="stack">
          <Panel title={sc.title}>
            <p>{sc.story}</p>
            <div className="canvas">
              <svg viewBox="0 0 640 230" width="100%" role="img" aria-label={sc.title}>
                <rect x={20} y={180} width={600} height={14} fill="#e8d9b5" stroke="#b49b62" />
                {sc.draw()}
                {sc.hotspots.map((h) => (
                  <g
                    key={h.id}
                    onClick={() => set({ spot: h.id })}
                    style={{ cursor: 'pointer' }}
                    role="button"
                    tabIndex={0}
                    aria-label={h.label}
                    onKeyDown={(e) => e.key === 'Enter' && set({ spot: h.id })}
                  >
                    <circle cx={h.x} cy={h.y} r={14} fill={st.spot === h.id ? 'var(--signal)' : '#fff'} stroke="var(--ink)" strokeWidth={2} />
                    <text x={h.x} y={h.y} dy="0.32em" textAnchor="middle" fontSize={12} fontWeight={800}>
                      ?
                    </text>
                    <text x={h.x} y={h.y + 30} textAnchor="middle" fontSize={11}>
                      {h.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
            {spot && <Feedback tone={spot.correct ? 'good' : 'bad'}>{spot.why}</Feedback>}
          </Panel>
          <Panel title="Diseña el poka-yoke">
            <div className="stack">
              <div>
                <div className="small" style={{ fontWeight: 600, marginBottom: 4 }}>
                  Método
                </div>
                <Seg value={st.method ?? ('' as Method)} onChange={(v) => set({ method: v })} options={METHODS.map((m) => ({ value: m.id, label: m.label }))} />
              </div>
              <div className="option-list">
                {sc.mechanisms.map((m) => (
                  <button key={m.id} className={`option ${st.mech === m.id ? 'picked-good' : ''}`} onClick={() => set({ mech: m.id })}>
                    {m.text}
                    <div className="small muted">
                      Función: {m.fn} · método: {METHODS.find((x) => x.id === m.method)!.label.toLowerCase()}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </Panel>
        </div>
        <div className="stack">
          <div className="kpis">
            <Kpi label="Errores cometidos" value={sim.made} sub={`en ${fmt(sim.N, 0)} piezas`} />
            <Kpi label="Llegan al cliente hoy" value={sim.escapedBefore} sub={`${fmt((sim.escapedBefore / sim.N) * 1e6, 0)} PPM`} tone="bad" />
            <Kpi
              label="Llegan con poka-yoke"
              value={mech ? sim.escapedAfter : '—'}
              sub={mech ? `${fmt((sim.escapedAfter / sim.N) * 1e6, 0)} PPM` : 'elige un mecanismo'}
              tone={mech ? (sim.escapedAfter === 0 ? 'good' : 'warn') : undefined}
            />
          </div>
          <Panel>
            <BarChart
              title="Defectos que llegan al cliente por cada 10.000 piezas"
              categories={['Solo inspección final', 'Con el poka-yoke elegido']}
              series={[{ name: 'Defectos', color: 'var(--s1)', values: [sim.escapedBefore, mech ? sim.escapedAfter : 0] }]}
              height={220}
              yFormat={(v) => fmt(v, 0)}
            />
          </Panel>
          <button
            className="btn"
            disabled={!allDone}
            onClick={() => {
              setChecked(true)
              submit(total)
            }}
          >
            Evaluar las tres estaciones
          </button>
          {!allDone && <span className="small muted">Completa punto de falla, método y mecanismo en las tres estaciones.</span>}
          {checked && (
            <>
              <ScoreCard score={total} detail={SCENARIOS.map((s, i) => `Estación ${i + 1}: ${Math.round(scoreOf(s))}`).join(' · ')} />
              <Feedback tone="info">
                Los mejores poka-yokes son de control y actúan en el origen: impiden el error en lugar de buscarlo después. Una advertencia o una capacitación depende de la atención humana.
              </Feedback>
            </>
          )}
        </div>
      </div>
    </>
  )
}
