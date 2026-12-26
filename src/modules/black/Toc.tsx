import { useMemo, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Slider, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { BarChart } from '../../engines/charts/Charts'
import { LineSim, type LineCfg } from '../../engines/line/lineSim'
import { LineView, StatusLegend } from '../../engines/line/LineView'
import { useSimLoop } from '../../engines/line/useSimLoop'
import { fmt, pct } from '../../lib/format'

interface Opts {
  breaks: boolean
  inspect: boolean
  buffer: boolean
  desb2: boolean
  rope: number | null
  elevate: 'none' | 'op' | 'auto'
  pm: boolean
}
const BASE: Opts = { breaks: false, inspect: false, buffer: false, desb2: false, rope: null, elevate: 'none', pm: false }
const SHIFT = 28800
const PRICE = 18
const MATERIAL = 6
const OE_BASE = 3500
const NEW_CONSTRAINT = [1, 3]
const NAMES = ['Corte de colada', 'Desbarbado', 'Inserción de insertos', 'Soldadura ultrasónica', 'Prueba y empaque']

function cfgFor(o: Opts, seed = 11): LineCfg {
  return {
    mode: 'push',
    stations: [
      { name: NAMES[0], ct: { kind: 'normal', mean: 40, sd: 4 } },
      { name: NAMES[1], ct: { kind: 'normal', mean: 55, sd: 8 }, servers: o.desb2 ? 2 : 1, scrap: o.inspect ? 0.06 : 0 },
      o.elevate === 'auto'
        ? { name: NAMES[2], ct: { kind: 'normal', mean: 45, sd: 3 } }
        : { name: NAMES[2], ct: { kind: 'normal', mean: o.breaks ? 75 : 82.8, sd: 10 }, servers: o.elevate === 'op' ? 2 : 1 },
      { name: NAMES[3], ct: { kind: 'normal', mean: 50, sd: 3 }, mtbf: o.pm ? 5400 : 1800, mttr: 240 },
      { name: NAMES[4], ct: { kind: 'normal', mean: 45, sd: 4 }, scrap: o.inspect ? 0 : 0.06 },
    ],
    limits: o.buffer ? [4, 15, 15, 4, Infinity] : [4, 4, 3, 4, Infinity],
    release: { kind: 'const', value: o.rope ?? 30 },
    demand: null,
    seed,
  }
}
const oeOf = (o: Opts) => OE_BASE + (o.breaks ? 60 : 0) + (o.inspect ? 20 : 0) + (o.desb2 ? 90 : 0) + (o.elevate === 'op' ? 180 : o.elevate === 'auto' ? 400 : 0) + (o.pm ? 30 : 0)

function evaluateOpts(o: Opts) {
  const sim = new LineSim(cfgFor(o, 11))
  sim.run(SHIFT, 1, 60)
  const s = sim.summary()
  const thr = sim.shipped
  const wipAvg = sim.history.reduce((a, h) => a + h.wip, 0) / Math.max(1, sim.history.length)
  const T = thr * (PRICE - MATERIAL)
  const OE = oeOf(o)
  const I = wipAvg * MATERIAL
  return {
    thr,
    wipAvg,
    T,
    OE,
    I,
    NP: T - OE,
    util: s.stations.map((x) => x.util),
    blocked: s.stations.map((x) => x.blocked),
    starved: s.stations.map((x) => x.starved),
    down: s.stations.map((x) => x.down),
    lead: s.avgLead,
  }
}
type Ev = ReturnType<typeof evaluateOpts>

const ropeFor = (o: Opts) => (o.desb2 && o.pm ? 50 : o.desb2 ? 54 : o.pm ? 56 : 58)
const STEPS = ['Identificar', 'Explotar', 'Subordinar', 'Elevar', 'Repetir']

function Live({ opts }: { opts: Opts }) {
  const key = JSON.stringify(opts)
  const [simState, setSimState] = useState(() => ({ key, sim: new LineSim(cfgFor(opts, 3)) }))
  if (simState.key !== key) setSimState({ key, sim: new LineSim(cfgFor(opts, 3)) })
  const sim = simState.sim
  const { running, setRunning } = useSimLoop((steps) => {
    for (let i = 0; i < steps; i++) sim.step(1)
    return sim.t >= SHIFT
  }, 240)
  const h = Math.floor(sim.t / 3600)
  const m = Math.floor((sim.t % 3600) / 60)
  return (
    <Panel
      title={`Línea en vivo · ${h} h ${String(m).padStart(2, '0')} min del turno`}
      actions={
        <div className="row">
          <button className="btn sm" onClick={() => setRunning(!running)}>
            {running ? <Pause size={14} /> : <Play size={14} />} {running ? 'Pausar' : 'Correr'}
          </button>
          <button
            className="btn ghost sm"
            onClick={() => {
              setSimState({ key, sim: new LineSim(cfgFor(opts, 3)) })
              setRunning(false)
            }}
          >
            <RotateCcw size={14} /> Reiniciar
          </button>
        </div>
      }
    >
      <LineView sim={sim} />
      <div className="row between mt">
        <StatusLegend />
        <span className="small num">
          Material liberado sin procesar: <strong>{sim.raw.length}</strong> · Embarcadas: <strong>{sim.shipped}</strong>
        </span>
      </div>
    </Panel>
  )
}

function Metrics({ ev, ref0 }: { ev: Ev; ref0?: Ev }) {
  const d = (a: number, b?: number) => (b === undefined ? undefined : `${a - b >= 0 ? '+' : ''}${fmt(a - b, 0)} vs. inicio`)
  return (
    <div className="kpis">
      <Kpi label="Throughput (piezas/turno)" value={fmt(ev.thr, 0)} sub={d(ev.thr, ref0?.thr)} />
      <Kpi label="T: throughput $ (mil)" value={fmt(ev.T, 0)} />
      <Kpi label="I: inventario en proceso (mil $)" value={fmt(ev.I, 0)} sub={`${fmt(ev.wipAvg, 0)} piezas promedio`} tone={ev.wipAvg > 100 ? 'bad' : ev.wipAvg > 40 ? 'warn' : 'good'} />
      <Kpi label="OE: gasto operativo (mil $)" value={fmt(ev.OE, 0)} />
      <Kpi label="Utilidad neta = T − OE" value={fmt(ev.NP, 0)} tone={ev.NP > 0 ? 'good' : 'bad'} sub={d(ev.NP, ref0?.NP)} />
    </div>
  )
}

function UtilChart({ ev, highlight }: { ev: Ev; highlight?: number }) {
  return (
    <BarChart
      title="Uso del tiempo de cada estación"
      categories={NAMES}
      series={[
        { name: 'Trabajando', color: 'var(--s1)', values: ev.util.map((u) => u * 100) },
        { name: 'Bloqueada', color: 'var(--s2)', values: ev.blocked.map((u) => u * 100) },
        { name: 'Sin material', color: 'var(--s3)', values: ev.starved.map((u) => u * 100) },
        { name: 'En falla', color: 'var(--s4)', values: ev.down.map((u) => u * 100) },
      ]}
      stacked
      yMax={100}
      yFormat={(v) => `${fmt(v, 0)} %`}
      highlight={highlight === undefined ? undefined : (i) => i === highlight}
      height={260}
    />
  )
}

export default function Toc() {
  const [step, setStep] = useState(0)
  const [opts, setOpts] = useState<Opts>(BASE)
  const [pts, setPts] = useState<number[]>([0, 0, 0, 0, 0])
  const [done, setDone] = useState<boolean[]>([false, false, false, false, false])
  const [pick1, setPick1] = useState<number | null>(null)
  const [pick5, setPick5] = useState<number | null>(null)
  const [tries1, setTries1] = useState(0)
  const [tries5, setTries5] = useState(0)
  const [rope, setRope] = useState(30)
  const [ropeEv, setRopeEv] = useState<Ev | null>(null)
  const [pickDesb, setPickDesb] = useState(false)
  const [desb2Before, setDesb2Before] = useState(false)
  const { submit } = useScore()

  const ev0 = useMemo(() => evaluateOpts(BASE), [])
  const ev = useMemo(() => evaluateOpts(opts), [opts])

  const finishStep = (i: number, p: number) => {
    const np = [...pts]
    np[i] = p
    const nd = [...done]
    nd[i] = true
    setPts(np)
    setDone(nd)
    if (i === 4) submit(np.reduce((a, b) => a + b, 0))
    else setStep(i + 1)
  }
  const total = pts.reduce((a, b) => a + b, 0)

  return (
    <>
      <Theory>
        <h4>Teoría de restricciones (Goldratt)</h4>
        <p>
          Todo sistema tiene al menos una restricción que limita su rendimiento. Una hora perdida en la restricción es una hora perdida para toda la planta; una hora ahorrada en una no restricción es
          un espejismo.
        </p>
        <h4>Los cinco pasos de enfoque</h4>
        <ol>
          <li>Identificar la restricción.</li>
          <li>Explotarla: sacarle el máximo sin invertir.</li>
          <li>Subordinar todo lo demás a esa decisión (tambor-amortiguador-cuerda, DBR).</li>
          <li>Elevarla: invertir para ampliar su capacidad.</li>
          <li>Repetir: si la restricción se movió, volver al paso 1 sin dejar que la inercia se convierta en la restricción.</li>
        </ol>
        <h4>Contabilidad del throughput</h4>
        <Formula>T = (precio − materiales) × ventas · UN = T − OE · ROI = UN / I</Formula>
        <p>Precio 18 mil $, material 6 mil $ por pieza, gasto operativo base 3.500 mil $ por turno. El mercado compra todo lo que la línea entregue.</p>
      </Theory>

      <div className="tabs mb" role="tablist">
        {STEPS.map((s, i) => (
          <button key={s} role="tab" type="button" aria-selected={step === i} disabled={i > 0 && !done[i - 1]} onClick={() => setStep(i)}>
            {i + 1}. {s} {done[i] ? '✓' : ''}
          </button>
        ))}
      </div>

      <div className="stack">
        <Metrics ev={step === 2 && ropeEv ? ropeEv : ev} ref0={ev0} />

        {step === 0 && (
          <>
            <Feedback tone="info">
              Hoy se libera una pieza al piso cada 30 s «para que nadie esté parado». Observa la línea durante el turno y la gráfica de uso de tiempo. ¿Cuál estación es la restricción?
            </Feedback>
            <Live opts={opts} />
            <div className="grid g2">
              <Panel>
                <UtilChart ev={ev} highlight={pick1 ?? undefined} />
              </Panel>
              <Panel title="Tu diagnóstico">
                <div className="option-list">
                  {NAMES.map((n, i) => (
                    <button
                      key={n}
                      className={`option ${pick1 === i ? (i === 2 ? 'picked-good' : 'picked-bad') : ''}`}
                      disabled={done[0]}
                      onClick={() => {
                        setPick1(i)
                        setTries1(tries1 + 1)
                        if (i === 2) finishStep(0, tries1 === 0 ? 20 : 10)
                      }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                {pick1 !== null && pick1 !== 2 && (
                  <Feedback tone="bad">
                    {pick1 === 3
                      ? 'La soldadora falla a veces, pero su tiempo de ciclo (50 s) es menor. Busca la estación que trabaja casi todo el tiempo y que tiene inventario esperando delante.'
                      : 'Esa estación pasa tiempo bloqueada o sin material: no limita al sistema. La restricción casi nunca está ociosa y tiene cola antes.'}
                  </Feedback>
                )}
              </Panel>
            </div>
          </>
        )}

        {step === 1 && (
          <div className="side-layout">
            <Panel title="¿Cómo explotar la restricción sin invertir?">
              <p className="small muted">Marca las acciones que aplicarías. Cada una tiene un costo operativo (mil $/turno).</p>
              <div className="stack">
                {(
                  [
                    ['breaks', 'Cubrir almuerzos y cambios de turno en inserción con un relevo (+60)', 'Hoy se pierden 45 min por turno: el tiempo efectivo baja de 82,8 s a 75 s por pieza.'],
                    ['inspect', 'Mover la inspección antes de la restricción (+20)', 'El 6 % de piezas defectuosas ya no consume tiempo de inserción.'],
                    ['buffer', 'Colocar amortiguadores de 15 piezas antes y después de inserción (0)', 'La restricción no se queda sin material ni se bloquea cuando la soldadora falla.'],
                    ['desb2', 'Comprar una segunda lijadora para desbarbado (+90)', 'Desbarbado deja de ser lento.'],
                  ] as const
                ).map(([k, label, hint]) => (
                  <label key={k} className="row small" style={{ gap: 8, alignItems: 'flex-start' }}>
                    <input type="checkbox" checked={opts[k]} disabled={done[1]} onChange={(e) => setOpts({ ...opts, [k]: e.target.checked })} />
                    <span>
                      <strong>{label}</strong>
                      <div className="muted">{hint}</div>
                    </span>
                  </label>
                ))}
              </div>
              {!done[1] && (
                <button
                  className="btn mt"
                  onClick={() => {
                    const p = (opts.breaks ? 6 : 0) + (opts.inspect ? 6 : 0) + (opts.buffer ? 6 : 0) + (opts.desb2 ? -6 : 2)
                    setDesb2Before(opts.desb2)
                    finishStep(1, Math.max(0, Math.min(20, p)))
                  }}
                >
                  Confirmar explotación
                </button>
              )}
              {done[1] && (
                <Feedback tone={opts.desb2 ? 'warn' : 'good'}>
                  {opts.desb2
                    ? 'La segunda lijadora sube el gasto operativo pero no el throughput: desbarbado no era la restricción.'
                    : 'Bien: todo lo que elegiste protege o libera tiempo de la restricción.'}
                </Feedback>
              )}
            </Panel>
            <Panel>
              <UtilChart ev={ev} highlight={2} />
            </Panel>
          </div>
        )}

        {step === 2 && (
          <div className="side-layout">
            <Panel title="Tambor, amortiguador y cuerda">
              <p className="small">
                El <strong>tambor</strong> es el ritmo de la restricción. La <strong>cuerda</strong> ata la liberación de material a ese ritmo. El <strong>amortiguador</strong> protege a la
                restricción de la variabilidad aguas arriba.
              </p>
              <p className="small muted">Ojo: si una parte del material se descarta antes de la restricción, hay que liberar un poco más rápido que su ritmo para que nunca le falte trabajo.</p>
              <Slider label="Liberar una pieza cada" value={rope} min={30} max={110} step={1} unit=" s" digits={0} onChange={setRope} />
              <button className="btn mt" onClick={() => setRopeEv(evaluateOpts({ ...opts, rope }))} disabled={done[2]}>
                <Play size={16} /> Simular turno
              </button>
              {ropeEv && !done[2] && (
                <button
                  className="btn ghost mt"
                  onClick={() => {
                    const thrOk = ropeEv.thr >= ev.thr * 0.97
                    const wipOk = ropeEv.wipAvg <= ev.wipAvg * 0.3
                    setOpts({ ...opts, rope })
                    finishStep(2, (thrOk ? 10 : 0) + (wipOk ? 10 : ropeEv.wipAvg <= ev.wipAvg * 0.6 ? 5 : 0))
                  }}
                >
                  Adoptar esta cuerda
                </button>
              )}
              {ropeEv && (
                <Feedback tone={ropeEv.thr >= ev.thr * 0.97 && ropeEv.wipAvg <= ev.wipAvg * 0.3 ? 'good' : 'warn'}>
                  Throughput {fmt(ropeEv.thr, 0)} vs. {fmt(ev.thr, 0)} liberando cada 30 s · inventario {fmt(ropeEv.wipAvg, 0)} vs. {fmt(ev.wipAvg, 0)} piezas.{' '}
                  {ropeEv.thr < ev.thr * 0.97
                    ? 'La cuerda es demasiado larga: la restricción se queda sin material.'
                    : ropeEv.wipAvg > ev.wipAvg * 0.3
                      ? 'Todavía entra material más rápido de lo que la restricción puede procesar.'
                      : 'Mismo throughput con mucho menos inventario.'}
                </Feedback>
              )}
            </Panel>
            <Panel title="Efecto en inventario y tiempo de entrega">
              {ropeEv ? (
                <BarChart
                  categories={['Inventario promedio (piezas)', 'Tiempo de entrega (min)']}
                  series={[
                    { name: 'Liberar cada 30 s', color: 'var(--s1)', values: [ev.wipAvg, ev.lead / 60] },
                    { name: `Cuerda: cada ${rope} s`, color: 'var(--s2)', values: [ropeEv.wipAvg, ropeEv.lead / 60] },
                  ]}
                  yFormat={(v) => fmt(v, 0)}
                  height={260}
                />
              ) : (
                <p className="muted">Simula para comparar.</p>
              )}
            </Panel>
          </div>
        )}

        {step === 3 && (
          <div className="side-layout">
            <Panel title="Elevar la restricción">
              <div className="option-list">
                {(
                  [
                    ['none', 'No invertir todavía', 'OE sin cambio'],
                    ['op', 'Segunda operaria y segunda estación de inserción manual', '+180 mil $/turno'],
                    ['auto', 'Máquina de inserción automática (45 s/pieza)', '+400 mil $/turno de amortización y operación'],
                  ] as const
                ).map(([k, t, c]) => (
                  <button
                    key={k}
                    className={`option ${opts.elevate === k ? 'picked-good' : ''}`}
                    disabled={done[3]}
                    onClick={() => setOpts({ ...opts, elevate: k, rope: k === 'none' ? opts.rope : ropeFor(opts) })}
                  >
                    <strong>{t}</strong>
                    <div className="small muted">{c}</div>
                  </button>
                ))}
              </div>
              <p className="small mt muted">Al elevar, la cuerda se ajusta al nuevo ritmo del sistema.</p>
              {!done[3] && (
                <button className="btn mt" onClick={() => finishStep(3, opts.elevate === 'op' ? 20 : opts.elevate === 'auto' ? 10 : 0)}>
                  Confirmar inversión
                </button>
              )}
              {done[3] && (
                <Feedback tone={opts.elevate === 'op' ? 'good' : 'warn'}>
                  {opts.elevate === 'op'
                    ? 'La segunda estación duplica la capacidad de inserción. La máquina automática daría el mismo throughput, porque la restricción ya no estaría en inserción, pero cuesta más.'
                    : opts.elevate === 'auto'
                      ? 'Funciona, pero la nueva restricción limita el throughput igual que con la segunda estación manual, que cuesta menos.'
                      : 'Sin elevar, la utilidad queda limitada por la capacidad de inserción.'}
                </Feedback>
              )}
            </Panel>
            <Panel>
              <UtilChart ev={ev} />
            </Panel>
          </div>
        )}

        {step === 4 && (
          <>
            <Feedback tone="info">La restricción se movió. ¿Dónde está ahora? Observa la línea y el uso del tiempo (trabajando + en falla).</Feedback>
            <Live opts={opts} />
            <div className="grid g2">
              <Panel>
                <UtilChart ev={ev} highlight={pick5 ?? undefined} />
              </Panel>
              <Panel title="Nueva restricción">
                <div className="option-list">
                  {NAMES.map((n, i) => {
                    const ok = NEW_CONSTRAINT.includes(i)
                    return (
                      <button
                        key={n}
                        className={`option ${pick5 === i ? (ok ? 'picked-good' : 'picked-bad') : ''}`}
                        disabled={done[4] || (pick5 !== null && NEW_CONSTRAINT.includes(pick5))}
                        onClick={() => {
                          setPick5(i)
                          setTries5(tries5 + 1)
                        }}
                      >
                        {n}
                      </button>
                    )
                  })}
                </div>
                {pick5 !== null && NEW_CONSTRAINT.includes(pick5) && (
                  <div className="stack mt">
                    <Feedback tone="good">
                      Bien visto. Con dos estaciones de inserción, desbarbado (55 s, casi 100 % ocupado) y la soldadora (50 s, pero 16 % del tiempo en falla) quedan prácticamente empatados: es una
                      restricción «interactiva». Si solo atacas una, la otra limita.
                    </Feedback>
                    {!opts.desb2 && (
                      <label className="row small" style={{ gap: 8 }}>
                        <input
                          type="checkbox"
                          checked={pickDesb}
                          disabled={done[4]}
                          onChange={(e) => {
                            setPickDesb(e.target.checked)
                            setOpts({ ...opts, desb2: e.target.checked || desb2Before, rope: ropeFor({ ...opts, desb2: e.target.checked || desb2Before }) })
                          }}
                        />
                        Segunda lijadora para desbarbado (+90)
                      </label>
                    )}
                    <label className="row small" style={{ gap: 8 }}>
                      <input type="checkbox" checked={opts.pm} disabled={done[4]} onChange={(e) => setOpts({ ...opts, pm: e.target.checked, rope: ropeFor({ ...opts, pm: e.target.checked }) })} />
                      Mantenimiento preventivo a la soldadora: MTBF de 30 a 90 min (+30)
                    </label>
                    {!done[4] && (
                      <button className="btn" onClick={() => finishStep(4, (tries5 === 1 ? 14 : 7) + (opts.desb2 ? 3 : 0) + (opts.pm ? 3 : 0))}>
                        Cerrar el ciclo
                      </button>
                    )}
                    {done[4] && desb2Before && <p className="small muted">La lijadora que compraste en el paso 2 recién ahora empieza a aportar throughput.</p>}
                  </div>
                )}
                {pick5 !== null && !NEW_CONSTRAINT.includes(pick5) && <Feedback tone="bad">Revisa qué estaciones pasan casi todo el tiempo trabajando o en falla, y nunca bloqueadas.</Feedback>}
              </Panel>
            </div>
          </>
        )}

        {done[4] && (
          <>
            <ScoreCard
              score={total}
              detail={`Utilidad neta por turno: ${fmt(ev0.NP, 0)} → ${fmt(ev.NP, 0)} mil $ · inventario ${fmt(ev0.wipAvg, 0)} → ${fmt(ev.wipAvg, 0)} piezas · ${pct(ev.thr / ev0.thr - 1, 0)} más throughput`}
            />
            <Panel title="Resultado por paso">
              <table className="table">
                <tbody>
                  {STEPS.map((s, i) => (
                    <tr key={s}>
                      <td>
                        {i + 1}. {s}
                      </td>
                      <td className="num">{pts[i]} / 20</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          </>
        )}
      </div>
    </>
  )
}
