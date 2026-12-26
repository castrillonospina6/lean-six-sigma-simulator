import { useState } from 'react'
import { FlaskConical } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Seg, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { BarChart, XYChart } from '../../engines/charts/Charts'
import { SERIES } from '../../engines/charts/scales'
import { makeRng, normal, randomSeed, shuffle } from '../../lib/random'
import { effects, fullFactorial } from '../../lib/doe'
import { mean } from '../../lib/stats'
import { fmt, fmtFixed, fmtP } from '../../lib/format'

const FACTORS = [
  { name: 'Temperatura del molde', short: 'A', lo: '40 °C', hi: '60 °C' },
  { name: 'Presión de sostenimiento', short: 'B', lo: '60 bar', hi: '80 bar' },
  { name: 'Tiempo de enfriamiento', short: 'C', lo: '15 s', hi: '25 s' },
]
const trueY = (a: number, b: number, c: number) => 3.2 - 0.5 * a + 1.1 * b + 0.05 * c + 0.7 * a * b
const BEST = Math.min(...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((c) => trueY(a, b, c)))))
const TRUE_SIG = new Set(['A', 'B', 'AB'])

interface Run {
  order: number
  std: number
  x: number[]
  y: number
}

export default function DoeBasico() {
  const [k, setK] = useState<2 | 3>(3)
  const [reps, setReps] = useState<1 | 2>(2)
  const [rand, setRand] = useState(true)
  const [runs, setRuns] = useState<Run[] | null>(null)
  const [sig, setSig] = useState<Set<string>>(new Set())
  const [best, setBest] = useState<number[]>([0, 0, 0])
  const [confirmed, setConfirmed] = useState<number | null>(null)
  const { submit } = useScore()

  const execute = () => {
    const rng = makeRng(randomSeed())
    const base = fullFactorial(k)
    const design: { std: number; x: number[] }[] = []
    for (let r = 0; r < reps; r++) base.forEach((x, i) => design.push({ std: i + 1, x }))
    const ordered = rand ? shuffle(rng, design) : design
    // deriva del proceso a lo largo del día (desgaste/temperatura ambiente)
    setRuns(ordered.map((d, i) => ({ order: i + 1, std: d.std, x: d.x, y: Math.max(0, trueY(d.x[0], d.x[1], k === 3 ? d.x[2] : -1) + normal(rng, 0, 0.25) + i * 0.09) })))
    setSig(new Set())
    setConfirmed(null)
  }

  const X = runs?.map((r) => r.x) ?? []
  const y = runs?.map((r) => r.y) ?? []
  const an = runs ? effects(X, y, k) : null
  const names = FACTORS.slice(0, k)
  const mainPlot = an
    ? names.map((f, j) => ({
        name: f.short,
        lo: mean(y.filter((_, i) => X[i][j] < 0)),
        hi: mean(y.filter((_, i) => X[i][j] > 0)),
      }))
    : []
  const inter = an
    ? [-1, 1].map((b) => ({
        name: `B ${b < 0 ? 'bajo' : 'alto'}`,
        pts: [-1, 1].map((a) => ({ x: a, y: mean(y.filter((_, i) => X[i][0] === a && X[i][1] === b)) })),
      }))
    : []
  const thr = an && an.dfErr > 0 ? 2 * an.list[0].se : NaN

  const sigScore = an ? (an.list.filter((e) => sig.has(e.name) === TRUE_SIG.has(e.name)).length / an.list.length) * 40 : 0
  const bestScore = confirmed !== null ? Math.max(0, 40 * (1 - (confirmed - BEST) / 3)) : 0
  const designScore = (reps === 2 ? 10 : 0) + (rand ? 10 : 0)
  const score = sigScore + bestScore + designScore

  return (
    <>
      <Theory>
        <h4>Diseño factorial 2ᵏ</h4>
        <p>Se prueban todas las combinaciones de k factores en dos niveles. Con pocas corridas se estiman los efectos principales y las interacciones, cosa que “un factor a la vez” no puede hacer.</p>
        <Formula>Efecto = ȳ(+) − ȳ(−) ; EE(efecto) = 2s / √N</Formula>
        <ul>
          <li>
            <strong>Réplicas:</strong> permiten estimar el error y saber qué efectos son significativos.
          </li>
          <li>
            <strong>Aleatorización:</strong> protege contra variables que cambian con el tiempo (deriva, desgaste, temperatura ambiente).
          </li>
          <li>
            <strong>Interacción:</strong> el efecto de un factor depende del nivel del otro; en el gráfico, las líneas no son paralelas.
          </li>
        </ul>
        <h4>El caso</h4>
        <p>Respuesta: % de piezas con rebaba (menor es mejor). Factores: temperatura del molde, presión de sostenimiento y tiempo de enfriamiento.</p>
      </Theory>
      <div className="side-layout">
        <div className="stack">
          <Panel title="1. Planea el experimento">
            <div className="stack">
              <div>
                <div className="small" style={{ fontWeight: 600 }}>
                  Factores
                </div>
                <Seg
                  value={k}
                  onChange={setK}
                  options={[
                    { value: 2, label: '2 (A, B)' },
                    { value: 3, label: '3 (A, B, C)' },
                  ]}
                />
              </div>
              <div>
                <div className="small" style={{ fontWeight: 600 }}>
                  Réplicas
                </div>
                <Seg
                  value={reps}
                  onChange={setReps}
                  options={[
                    { value: 1, label: 'Sin réplica' },
                    { value: 2, label: '2 réplicas' },
                  ]}
                />
              </div>
              <label className="row small" style={{ gap: 8 }}>
                <input type="checkbox" checked={rand} onChange={(e) => setRand(e.target.checked)} /> Aleatorizar el orden de las corridas
              </label>
              <table className="table">
                <thead>
                  <tr>
                    <th>Factor</th>
                    <th>−1</th>
                    <th>+1</th>
                  </tr>
                </thead>
                <tbody>
                  {names.map((f) => (
                    <tr key={f.short}>
                      <td>
                        {f.short}: {f.name}
                      </td>
                      <td>{f.lo}</td>
                      <td>{f.hi}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="small muted">
                {2 ** k * reps} corridas · costo {2 ** k * reps * 0.4} M$
              </p>
              <button className="btn" onClick={execute}>
                <FlaskConical size={16} /> Correr experimento
              </button>
            </div>
          </Panel>
          {runs && (
            <Panel title="Resultados de las corridas">
              <div className="scroll-x" style={{ maxHeight: 360, overflowY: 'auto' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th className="num">Orden</th>
                      <th className="num">Est.</th>
                      {names.map((f) => (
                        <th key={f.short} className="num">
                          {f.short}
                        </th>
                      ))}
                      <th className="num">Rebaba %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {runs.map((r) => (
                      <tr key={r.order}>
                        <td className="num">{r.order}</td>
                        <td className="num">{r.std}</td>
                        {r.x.map((v, j) => (
                          <td key={j} className="num">
                            {v > 0 ? '+' : '−'}
                          </td>
                        ))}
                        <td className="num">{fmtFixed(r.y, 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </div>
        <div className="stack">
          {!an && <Feedback tone="info">Planea el experimento y córrelo para ver el análisis.</Feedback>}
          {an && (
            <>
              <Panel>
                <BarChart
                  title="Pareto de efectos (valor absoluto)"
                  categories={[...an.list].sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect)).map((e) => e.name)}
                  series={[{ name: '|Efecto|', color: 'var(--s1)', values: [...an.list].sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect)).map((e) => Math.abs(e.effect)) }]}
                  refs={Number.isFinite(thr) ? [{ axis: 'y', value: thr, label: 'Signif. ≈' }] : []}
                  height={230}
                  yFormat={(v) => fmt(v, 2)}
                />
              </Panel>
              <div className="grid g2">
                <Panel>
                  <XYChart
                    title="Efectos principales"
                    series={mainPlot.map((m, j) => ({
                      name: m.name,
                      color: SERIES[j],
                      showPoints: true,
                      points: [
                        { x: -1, y: m.lo },
                        { x: 1, y: m.hi },
                      ],
                    }))}
                    xTicks={[-1, 1]}
                    xFormat={(v) => (v < 0 ? 'Bajo' : 'Alto')}
                    xDomain={[-1.3, 1.3]}
                    yLabel="Rebaba %"
                    height={220}
                  />
                </Panel>
                <Panel>
                  <XYChart
                    title="Interacción A × B"
                    series={inter.map((s, j) => ({ name: s.name, color: SERIES[j + 3], showPoints: true, points: s.pts }))}
                    xTicks={[-1, 1]}
                    xFormat={(v) => (v < 0 ? 'A bajo' : 'A alto')}
                    xDomain={[-1.3, 1.3]}
                    yLabel="Rebaba %"
                    height={220}
                  />
                </Panel>
              </div>
              <Panel title="2. Analiza: marca los efectos significativos">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Término</th>
                      <th className="num">Efecto</th>
                      <th className="num">t</th>
                      <th className="num">p</th>
                      <th>¿Significativo?</th>
                    </tr>
                  </thead>
                  <tbody>
                    {an.list.map((e) => (
                      <tr key={e.name}>
                        <td>{e.name}</td>
                        <td className="num">{fmt(e.effect, 3)}</td>
                        <td className="num">{Number.isFinite(e.t) ? fmt(e.t, 2) : '—'}</td>
                        <td className="num">{Number.isFinite(e.p) ? fmtP(e.p) : '—'}</td>
                        <td>
                          <input
                            type="checkbox"
                            checked={sig.has(e.name)}
                            onChange={(ev) => {
                              const n = new Set(sig)
                              if (ev.target.checked) n.add(e.name)
                              else n.delete(e.name)
                              setSig(n)
                            }}
                            aria-label={`${e.name} significativo`}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {an.dfErr === 0 && (
                  <p className="small" style={{ color: 'var(--warn-ink)' }}>
                    Sin réplicas no hay estimación del error: los p-valores no se pueden calcular.
                  </p>
                )}
              </Panel>
              <Panel title="3. Elige la mejor configuración y confirma">
                <div className="row">
                  {FACTORS.map((f, j) => (
                    <label key={f.short} className="field">
                      <span>
                        {f.short}: {f.name}
                      </span>
                      <select value={best[j]} onChange={(e) => setBest(best.map((b, i) => (i === j ? Number(e.target.value) : b)))} disabled={j >= k}>
                        <option value={0}>Elegir…</option>
                        <option value={-1}>{f.lo}</option>
                        <option value={1}>{f.hi}</option>
                      </select>
                    </label>
                  ))}
                </div>
                <button
                  className="btn mt"
                  disabled={best.slice(0, k).some((b) => b === 0)}
                  onClick={() => {
                    const c = trueY(best[0], best[1], k === 3 ? best[2] : -1)
                    setConfirmed(c)
                    const sc = sigScore + Math.max(0, 40 * (1 - (c - BEST) / 3)) + designScore
                    submit(sc)
                  }}
                >
                  Corrida de confirmación
                </button>
              </Panel>
              {confirmed !== null && (
                <>
                  <div className="kpis">
                    <Kpi label="Rebaba confirmada" value={`${fmtFixed(confirmed, 2)} %`} tone={confirmed - BEST < 0.3 ? 'good' : 'warn'} sub={`mejor posible ≈ ${fmtFixed(BEST, 2)} %`} />
                    <Kpi label="Línea base actual" value="4,9 %" />
                  </div>
                  <ScoreCard score={score} detail={`Efectos ${Math.round(sigScore)}/40 · configuración ${Math.round(bestScore)}/40 · diseño ${designScore}/20 (réplicas y aleatorización)`} />
                  <Feedback tone="info">
                    En este proceso son importantes A, B y la interacción AB: con presión baja, subir la temperatura reduce mucho la rebaba. C casi no influye.
                    {!rand && ' Sin aleatorizar, la deriva del proceso a lo largo del día se mezcla con el factor que cambia más lento en el orden estándar y puede parecer un efecto real.'}
                  </Feedback>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}
