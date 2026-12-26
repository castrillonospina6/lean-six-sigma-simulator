import { useEffect, useMemo, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { Kpi, Panel, ScoreCard, Seg, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { BarChart } from '../../engines/charts/Charts'
import { useSimLoop } from '../../engines/line/useSimLoop'
import { makeRng, randomSeed } from '../../lib/random'

const TYPES = [
  { id: 'rebaba', label: 'Rebaba', key: '1' },
  { id: 'burbuja', label: 'Burbuja', key: '2' },
  { id: 'raya', label: 'Raya', key: '3' },
  { id: 'deform', label: 'Deformación', key: '4' },
  { id: 'mancha', label: 'Mancha de color', key: '5' },
] as const
type T = (typeof TYPES)[number]['id']

const HOURS = ['08:00', '09:00', '10:00', '11:00']
const HOUR_LEN = 30 // s reales por hora simulada
const TOTAL = HOUR_LEN * HOURS.length
const TRAVEL = 6

function Part({ x, defect }: { x: number; defect: T | null }) {
  return (
    <g transform={`translate(${x},110)`}>
      <rect x={-26} y={-22} width={52} height={44} rx={6} fill={defect === 'mancha' ? '#9aa3b5' : '#c9ced8'} stroke="var(--ink)" transform={defect === 'deform' ? 'skewX(-14)' : undefined} />
      {defect === 'mancha' && <circle cx={6} cy={4} r={9} fill="#5d4a7a" opacity={0.7} />}
      {defect === 'rebaba' && <path d="M26,-18 l7,4 l-7,4 l7,4 l-7,4 l7,4 l-7,4" fill="none" stroke="var(--ink)" strokeWidth={1.5} />}
      {defect === 'burbuja' && <circle cx={-6} cy={-4} r={6} fill="#fff" stroke="var(--ink-2)" />}
      {defect === 'raya' && <line x1={-18} y1={-12} x2={16} y2={14} stroke="var(--ink)" strokeWidth={2} />}
    </g>
  )
}

export default function HojaVerificacion() {
  const [seed, setSeed] = useState(randomSeed)
  const parts = useMemo(() => {
    const rng = makeRng(seed)
    const weights: [T, number][] = [
      ['rebaba', 0.11],
      ['burbuja', 0.05],
      ['raya', 0.07],
      ['deform', 0.03],
      ['mancha', 0.04],
    ]
    const out: { t0: number; defect: T | null }[] = []
    for (let t = 0.5; t < TOTAL - TRAVEL; t += 1.15 + rng() * 0.6) {
      let u = rng()
      let d: T | null = null
      for (const [k, w] of weights) {
        if (u < w) {
          d = k
          break
        }
        u -= w
      }
      out.push({ t0: t, defect: d })
    }
    return out
  }, [seed])
  const [t, setT] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [tally, setTally] = useState<Record<string, number>>({})
  const { submit } = useScore()
  const finished = t >= TOTAL
  const loop = useSimLoop((steps) => {
    setT((x) => Math.min(TOTAL, x + steps / 20))
    return t + steps / 20 >= TOTAL
  }, 20 * speed)
  const hour = Math.min(HOURS.length - 1, Math.floor(t / HOUR_LEN))

  const mark = (type: T) => {
    if (finished || !loop.running) return
    setTally((x) => ({ ...x, [`${type}|${hour}`]: (x[`${type}|${hour}`] ?? 0) + 1 }))
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const ty = TYPES.find((x) => x.key === e.key)
      if (ty) mark(ty.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const truth = (type: T, h: number) => parts.filter((p) => p.defect === type && p.t0 + TRAVEL / 2 >= h * HOUR_LEN && p.t0 + TRAVEL / 2 < (h + 1) * HOUR_LEN).length
  const userTot = (type: T) => HOURS.reduce((s, _, h) => s + (tally[`${type}|${h}`] ?? 0), 0)
  const trueTot = (type: T) => parts.filter((p) => p.defect === type).length
  const allTrue = parts.filter((p) => p.defect).length
  const diff = TYPES.reduce((s, ty) => s + HOURS.reduce((ss, _, h) => ss + Math.abs((tally[`${ty.id}|${h}`] ?? 0) - truth(ty.id, h)), 0), 0)
  const score = Math.max(0, 100 * (1 - diff / Math.max(1, allTrue)))

  useEffect(() => {
    if (finished) submit(score)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished])

  const reset = () => {
    loop.setRunning(false)
    setT(0)
    setTally({})
    setSeed(randomSeed())
  }
  const sortedTypes = [...TYPES].sort((a, b) => userTot(b.id) - userTot(a.id))

  return (
    <>
      <Theory>
        <h4>Hoja de verificación</h4>
        <p>Formato para registrar datos en el lugar donde ocurren, de forma estructurada y estratificada (por tipo de defecto, hora, máquina, operario). Es la base para Pareto e histogramas.</p>
        <h4>Diseño de una buena hoja</h4>
        <ul>
          <li>Define qué se cuenta y con qué criterio (patrones visuales de cada defecto).</li>
          <li>Estratifica: en qué hora, turno o máquina ocurre.</li>
          <li>Registra al momento: la memoria sesga los datos.</li>
        </ul>
        <h4>Cómo usar el simulador</h4>
        <p>
          Inicia el turno. Las carcasas pasan por la banda; cuando veas un defecto marca su tipo con los botones o con las teclas <span className="kbd">1</span>–<span className="kbd">5</span>. Cada
          hora simulada dura {HOUR_LEN} s. Al final se compara tu hoja con la realidad.
        </p>
      </Theory>
      <div className="row mb">
        <button className="btn" onClick={() => loop.setRunning(!loop.running)} disabled={finished}>
          {loop.running ? <Pause size={16} /> : <Play size={16} />} {loop.running ? 'Pausar' : t === 0 ? 'Iniciar turno' : 'Continuar'}
        </button>
        <button className="btn ghost" onClick={reset}>
          <RotateCcw size={16} /> Nuevo turno
        </button>
        <Seg
          value={speed}
          onChange={setSpeed}
          label="Velocidad"
          options={[
            { value: 0.75, label: 'Lento' },
            { value: 1, label: 'Normal' },
            { value: 1.4, label: 'Rápido' },
          ]}
        />
        <span className="small muted num">
          Hora {HOURS[hour]} · {Math.floor(t)} / {TOTAL} s
        </span>
      </div>
      <div className="canvas">
        <svg viewBox="0 0 1000 220" width="100%" role="img" aria-label="Banda transportadora con carcasas">
          <rect x={0} y={80} width={1000} height={60} fill="var(--paper-2)" />
          {Array.from({ length: 26 }).map((_, i) => (
            <line key={i} x1={((i * 40 + t * 60) % 1040) - 20} x2={((i * 40 + t * 60) % 1040) - 20} y1={80} y2={140} stroke="var(--rule)" />
          ))}
          {parts
            .filter((p) => t >= p.t0 && t <= p.t0 + TRAVEL)
            .map((p, i) => (
              <Part key={i + '-' + p.t0} x={-30 + ((t - p.t0) / TRAVEL) * 1060} defect={p.defect} />
            ))}
          <rect x={430} y={20} width={140} height={180} fill="none" stroke="var(--signal)" strokeWidth={3} strokeDasharray="6 5" />
          <text x={500} y={14} textAnchor="middle" fontSize={12} fontWeight={700}>
            Zona de inspección
          </text>
        </svg>
      </div>
      <div className="row mt">
        {TYPES.map((ty) => (
          <button key={ty.id} className="btn ghost" onClick={() => mark(ty.id)} disabled={!loop.running}>
            <span className="kbd">{ty.key}</span> {ty.label}
          </button>
        ))}
      </div>
      <div className="grid g2 mt">
        <Panel title="Tu hoja de verificación">
          <table className="table">
            <thead>
              <tr>
                <th>Defecto</th>
                {HOURS.map((h) => (
                  <th key={h} className="num">
                    {h}
                  </th>
                ))}
                <th className="num">Total</th>
                {finished && <th className="num">Real</th>}
              </tr>
            </thead>
            <tbody>
              {TYPES.map((ty) => (
                <tr key={ty.id}>
                  <td>{ty.label}</td>
                  {HOURS.map((_, h) => {
                    const n = tally[`${ty.id}|${h}`] ?? 0
                    return (
                      <td key={h} className="num" title={`${n}`}>
                        {Array.from({ length: Math.floor(n / 5) }).map((_, k) => (
                          <s key={k} style={{ marginRight: 4 }}>
                            ||||
                          </s>
                        ))}
                        {'|'.repeat(n % 5)}
                        {finished && <span className="muted"> ({truth(ty.id, h)})</span>}
                      </td>
                    )
                  })}
                  <td className="num">
                    <strong>{userTot(ty.id)}</strong>
                  </td>
                  {finished && <td className="num">{trueTot(ty.id)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small muted mt">Entre paréntesis, al final del turno: lo que realmente pasó por la banda en esa hora.</p>
        </Panel>
        <Panel title="Pareto con tus datos">
          <BarChart
            categories={sortedTypes.map((x) => x.label)}
            series={[{ name: 'Defectos registrados', color: 'var(--s1)', values: sortedTypes.map((x) => userTot(x.id)) }]}
            height={240}
            yFormat={(v) => String(Math.round(v))}
          />
        </Panel>
      </div>
      {finished && (
        <div className="stack mt">
          <div className="kpis">
            <Kpi label="Piezas inspeccionadas" value={parts.length} />
            <Kpi label="Defectos reales" value={allTrue} sub={`${((allTrue / parts.length) * 100).toFixed(1)} % de las piezas`} />
            <Kpi label="Defectos registrados" value={TYPES.reduce((s, ty) => s + userTot(ty.id), 0)} />
            <Kpi label="Error total de registro" value={diff} tone={diff / Math.max(1, allTrue) < 0.2 ? 'good' : 'warn'} sub="suma de diferencias por celda" />
          </div>
          <ScoreCard score={score} detail="Precisión de tu hoja comparada celda por celda con lo que pasó por la banda." onRetry={reset} />
        </div>
      )}
    </>
  )
}
