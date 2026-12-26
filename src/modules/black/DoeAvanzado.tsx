import { useMemo, useState } from 'react'
import { FlaskConical } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Seg, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { BarChart, XYChart } from '../../engines/charts/Charts'
import { makeRng, normal, randomSeed } from '../../lib/random'
import { aliases, effects, fractional, fullFactorial, halfNormalScores } from '../../lib/doe'
import { ols } from '../../lib/stats'
import { fmt, fmtFixed, fmtP } from '../../lib/format'

const FACTORS = [
  { k: 'A', name: 'Temperatura de fundido', lo: 220, hi: 260, unit: '°C' },
  { k: 'B', name: 'Presión de inyección', lo: 800, hi: 1200, unit: 'bar' },
  { k: 'C', name: 'Velocidad de inyección', lo: 40, hi: 80, unit: 'mm/s' },
  { k: 'D', name: 'Temperatura del molde', lo: 40, hi: 70, unit: '°C' },
  { k: 'E', name: 'Tiempo de enfriamiento', lo: 15, hi: 30, unit: 's' },
]
const NOISE = 0.8
function trueYield(x: number[]) {
  const [a, b, c, d, e] = x
  return 85 + 2.5 * a + 3.5 * b + 0.2 * c + 1.8 * d + 0.1 * e + 2.0 * a * b - 0.2 * a * c + 1.2 * b * d - 3.0 * a * a - 2.5 * b * b - 0.8 * d * d
}
const TRUE_MAX = (() => {
  let best = -Infinity
  for (let a = -1.414; a <= 1.414; a += 0.02) for (let b = -1.414; b <= 1.414; b += 0.02) for (const d of [-1, 0, 1]) for (const c of [-1, 1]) best = Math.max(best, trueYield([a, b, c, d, 1]))
  return best
})()
const BUDGET = 48
const decode = (j: number, v: number) => FACTORS[j].lo + ((v + 1) / 2) * (FACTORS[j].hi - FACTORS[j].lo)

type Screen = 'full' | 'half' | 'quarter'
const SCREENS: Record<Screen, { label: string; runs: number; res: string; build: () => number[][] }> = {
  full: { label: 'Factorial completo 2⁵', runs: 32, res: 'completo', build: () => fullFactorial(5) },
  half: { label: 'Fraccionado 2⁵⁻¹ (E = ABCD)', runs: 16, res: 'V', build: () => fractional(4, [[0, 1, 2, 3]]) },
  quarter: {
    label: 'Fraccionado 2⁵⁻² (D = AB, E = AC)',
    runs: 8,
    res: 'III',
    build: () =>
      fractional(3, [
        [0, 1],
        [0, 2],
      ]),
  },
}

function Contour({ model, f1, f2, pick, onPick }: { model: (u: number, v: number) => number; f1: number; f2: number; pick: [number, number] | null; onPick: (p: [number, number]) => void }) {
  const N = 36
  const R = 1.5
  const cells: { u: number; v: number; z: number }[] = []
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const u = -R + ((i + 0.5) / N) * 2 * R
      const v = -R + ((j + 0.5) / N) * 2 * R
      cells.push({ u, v, z: model(u, v) })
    }
  const zs = cells.map((c) => c.z)
  const zmin = Math.min(...zs)
  const zmax = Math.max(...zs)
  const ramp = ['#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3', '#6aabf1', '#519ced', '#338ced', '#257de0', '#2370cd', '#1b64be', '#1757ac', '#0f4a96', '#0e3d7e']
  const color = (z: number) => ramp[Math.min(ramp.length - 1, Math.floor(((z - zmin) / (zmax - zmin || 1)) * ramp.length))]
  const S = 360
  const px = (u: number) => 40 + ((u + R) / (2 * R)) * S
  const py = (v: number) => 10 + S - ((v + R) / (2 * R)) * S
  const [hover, setHover] = useState<{ u: number; v: number; z: number } | null>(null)
  return (
    <div style={{ position: 'relative' }}>
      <svg
        viewBox={`0 0 ${S + 60} ${S + 50}`}
        width="100%"
        style={{ maxWidth: 480, cursor: 'crosshair' }}
        role="img"
        aria-label="Superficie de respuesta ajustada"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect()
          const sc = (S + 60) / r.width
          const u = (((e.clientX - r.left) * sc - 40) / S) * 2 * R - R
          const v = R - (((e.clientY - r.top) * sc - 10) / S) * 2 * R
          if (Math.abs(u) <= R && Math.abs(v) <= R) setHover({ u, v, z: model(u, v) })
        }}
        onClick={() => hover && onPick([hover.u, hover.v])}
      >
        {cells.map((c, i) => (
          <rect key={i} x={px(c.u) - S / N / 2} y={py(c.v) - S / N / 2} width={S / N + 0.5} height={S / N + 0.5} fill={color(c.z)} />
        ))}
        <rect x={px(-1)} y={py(1)} width={px(1) - px(-1)} height={py(-1) - py(1)} fill="none" stroke="#fff" strokeDasharray="4 3" />
        {pick && <circle cx={px(pick[0])} cy={py(pick[1])} r={7} fill="var(--signal)" stroke="var(--ink)" strokeWidth={2} />}
        {[-1.5, -1, 0, 1, 1.5].map((t) => (
          <g key={t}>
            <text x={px(t)} y={S + 26} textAnchor="middle" fontSize={10} className="num">
              {fmt(decode(f1, t), 0)}
            </text>
            <text x={34} y={py(t)} dy="0.32em" textAnchor="end" fontSize={10} className="num">
              {fmt(decode(f2, t), 0)}
            </text>
          </g>
        ))}
        <text x={40 + S / 2} y={S + 44} textAnchor="middle" fontSize={11}>
          {FACTORS[f1].name} ({FACTORS[f1].unit})
        </text>
      </svg>
      {hover && (
        <div className="tooltip" style={{ left: '50%', top: 0 }}>
          {FACTORS[f1].k} = {fmt(decode(f1, hover.u), 0)} · {FACTORS[f2].k} = {fmt(decode(f2, hover.v), 0)} · ŷ = {fmt(hover.z, 2)} %
        </div>
      )}
      <div className="small muted">Eje vertical: {FACTORS[f2].name}. Más oscuro = mayor rendimiento. El recuadro punteado es la región del factorial; los puntos axiales salen a ±1,414.</div>
    </div>
  )
}

export default function DoeAvanzado() {
  const [tab, setTab] = useState<'screen' | 'rsm'>('screen')
  const [design, setDesign] = useState<Screen>('half')
  const [center, setCenter] = useState(true)
  const [screenRuns, setScreenRuns] = useState<{ x: number[]; y: number }[] | null>(null)
  const [chosen, setChosen] = useState<number[]>([])
  const [fixed, setFixed] = useState<Record<number, number>>({ 2: 0, 3: 0, 4: 0 })
  const [rsmRuns, setRsmRuns] = useState<{ x: number[]; y: number; full: number[] }[] | null>(null)
  const [pick, setPick] = useState<[number, number] | null>(null)
  const [confirm, setConfirm] = useState<number | null>(null)
  const { submit } = useScore()

  const used = (screenRuns?.length ?? 0) + (rsmRuns?.length ?? 0)

  const runScreen = () => {
    const rng = makeRng(randomSeed())
    const X = SCREENS[design].build()
    const pts = [...X, ...(center ? Array.from({ length: 4 }, () => [0, 0, 0, 0, 0]) : [])]
    setScreenRuns(pts.map((x) => ({ x, y: trueYield(x) + normal(rng, 0, NOISE) })))
    setChosen([])
    setRsmRuns(null)
    setPick(null)
    setConfirm(null)
  }
  const fact = screenRuns?.filter((r) => r.x.some((v) => v !== 0)) ?? []
  const centers = screenRuns?.filter((r) => r.x.every((v) => v === 0)) ?? []
  const an = fact.length
    ? effects(
        fact.map((r) => r.x),
        fact.map((r) => r.y),
        design === 'quarter' ? 1 : 2,
      )
    : null
  const sEst = centers.length > 1 ? Math.sqrt(centers.reduce((s, r) => s + (r.y - centers.reduce((a, c) => a + c.y, 0) / centers.length) ** 2, 0) / (centers.length - 1)) : NaN
  const curvature = centers.length && fact.length ? fact.reduce((s, r) => s + r.y, 0) / fact.length - centers.reduce((s, r) => s + r.y, 0) / centers.length : NaN
  const alias =
    fact.length && design !== 'full'
      ? aliases(
          fact.map((r) => r.x),
          2,
        ).filter((g) => g.length > 1)
      : []
  const sortedEff = an ? [...an.list].sort((a, b) => Math.abs(a.effect) - Math.abs(b.effect)) : []
  const hn = halfNormalScores(sortedEff.length)

  const runRsm = () => {
    if (chosen.length !== 2) return
    const rng = makeRng(randomSeed())
    const a = 1.414
    const pts2 = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
      [-a, 0],
      [a, 0],
      [0, -a],
      [0, a],
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
    ]
    setRsmRuns(
      pts2.map((p) => {
        const full = [0, 0, 0, 0, 0].map((_, j) => (j === chosen[0] ? p[0] : j === chosen[1] ? p[1] : (fixed[j] ?? 0)))
        return { x: p, y: trueYield(full) + normal(rng, 0, NOISE), full }
      }),
    )
    setPick(null)
    setConfirm(null)
  }
  const fit = useMemo(
    () =>
      rsmRuns
        ? ols(
            rsmRuns.map((r) => [r.x[0], r.x[1], r.x[0] * r.x[1], r.x[0] ** 2, r.x[1] ** 2]),
            rsmRuns.map((r) => r.y),
          )
        : null,
    [rsmRuns],
  )
  const model = (u: number, v: number) => (fit ? fit.coef[0] + fit.coef[1] * u + fit.coef[2] * v + fit.coef[3] * u * v + fit.coef[4] * u * u + fit.coef[5] * v * v : 0)
  const stationary = useMemo(() => {
    if (!fit) return null
    const [, b1, b2, b12, b11, b22] = fit.coef
    const det = 4 * b11 * b22 - b12 * b12
    if (Math.abs(det) < 1e-9) return null
    const u = (-2 * b22 * b1 + b12 * b2) / det
    const v = (-2 * b11 * b2 + b12 * b1) / det
    return { u, v, kind: b11 < 0 && det > 0 ? 'máximo' : b11 > 0 && det > 0 ? 'mínimo' : 'punto silla' }
  }, [fit])

  const choseRight = chosen.includes(0) && chosen.includes(1)
  const fixedD = fixed[3] ?? 0
  const finalScore = confirm !== null ? Math.max(0, 60 * (1 - (TRUE_MAX - confirm) / 8)) + (choseRight ? 25 : chosen.some((c) => c === 0 || c === 1) ? 10 : 0) + (used <= BUDGET ? 15 : 0) : 0

  return (
    <>
      <Theory>
        <h4>Estrategia secuencial</h4>
        <p>
          Primero se tamizan muchos factores con un diseño fraccionado para encontrar los pocos vitales; luego se modela la curvatura con un diseño de superficie de respuesta y se busca el óptimo.
        </p>
        <h4>Resolución</h4>
        <ul>
          <li>III: efectos principales confundidos con interacciones dobles.</li>
          <li>IV: principales libres; dobles confundidas entre sí.</li>
          <li>V: principales y dobles libres de confusión entre sí.</li>
        </ul>
        <h4>Superficie de respuesta</h4>
        <Formula>ŷ = b₀ + b₁x₁ + b₂x₂ + b₁₂x₁x₂ + b₁₁x₁² + b₂₂x₂²</Formula>
        <p>
          Diseño central compuesto (CCD): 4 puntos factoriales, 4 axiales a ±1,414 y 5 centrales (13 corridas). Los puntos centrales también prueban curvatura: si ȳ(factorial) − ȳ(centro) es grande,
          un modelo lineal no basta.
        </p>
        <h4>El reto</h4>
        <p>
          Maximiza el rendimiento (% de piezas buenas al primer intento) con un presupuesto de {BUDGET} corridas. Elige bien el diseño de tamizado, los dos factores para la superficie y el nivel de
          los demás.
        </p>
      </Theory>
      <div className="kpis mb">
        <Kpi label="Corridas usadas" value={`${used} / ${BUDGET}`} tone={used <= BUDGET ? 'good' : 'bad'} />
        <Kpi label="Rendimiento actual de la planta" value="82,4 %" />
        {confirm !== null && <Kpi label="Rendimiento confirmado" value={`${fmtFixed(confirm, 2)} %`} tone={TRUE_MAX - confirm < 1 ? 'good' : 'warn'} />}
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'screen', label: '1. Tamizado de 5 factores' },
          { id: 'rsm', label: '2. Superficie de respuesta' },
        ]}
      />
      {tab === 'screen' && (
        <div className="side-layout">
          <div className="stack">
            <Panel title="Diseño">
              <div className="option-list">
                {(Object.keys(SCREENS) as Screen[]).map((s) => (
                  <button key={s} className={`option ${design === s ? 'picked-good' : ''}`} onClick={() => setDesign(s)}>
                    <strong>{SCREENS[s].label}</strong>
                    <div className="small muted">
                      {SCREENS[s].runs} corridas · resolución {SCREENS[s].res}
                    </div>
                  </button>
                ))}
              </div>
              <label className="row small mt" style={{ gap: 8 }}>
                <input type="checkbox" checked={center} onChange={(e) => setCenter(e.target.checked)} /> Agregar 4 puntos centrales
              </label>
              <button className="btn mt" onClick={runScreen}>
                <FlaskConical size={16} /> Correr tamizado ({SCREENS[design].runs + (center ? 4 : 0)} corridas)
              </button>
            </Panel>
            <Panel title="Factores (−1 / +1)">
              <table className="table">
                <tbody>
                  {FACTORS.map((f) => (
                    <tr key={f.k}>
                      <td>
                        <strong>{f.k}</strong> {f.name}
                      </td>
                      <td className="num">
                        {f.lo}–{f.hi} {f.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          </div>
          <div className="stack">
            {!an && <Feedback tone="info">Corre un diseño de tamizado para ver qué factores importan.</Feedback>}
            {an && (
              <>
                <div className="grid g2">
                  <Panel>
                    <XYChart
                      title="Gráfico semi-normal de efectos (Daniel)"
                      series={[
                        { name: 'Efecto', color: 'var(--s1)', type: 'scatter', points: sortedEff.map((e, i) => ({ x: Math.abs(e.effect), y: hn[i], label: `${e.name}: ${fmt(e.effect, 2)}` })) },
                      ]}
                      xLabel="|Efecto|"
                      yLabel="Cuantil semi-normal"
                      height={260}
                      legend={false}
                      overlay={(sx, sy) =>
                        sortedEff.slice(-5).map((e, k) => {
                          const i = sortedEff.length - 5 + k
                          return (
                            <text key={e.name} x={sx(Math.abs(e.effect)) + 7} y={sy(hn[i])} dy="0.32em" fontSize={11} fontWeight={700}>
                              {e.name}
                            </text>
                          )
                        })
                      }
                    />
                  </Panel>
                  <Panel>
                    <BarChart
                      title="Pareto de efectos"
                      categories={[...sortedEff]
                        .reverse()
                        .slice(0, 10)
                        .map((e) => e.name)}
                      series={[
                        {
                          name: '|Efecto|',
                          color: 'var(--s1)',
                          values: [...sortedEff]
                            .reverse()
                            .slice(0, 10)
                            .map((e) => Math.abs(e.effect)),
                        },
                      ]}
                      refs={Number.isFinite(sEst) ? [{ axis: 'y', value: (2 * 2 * sEst) / Math.sqrt(fact.length), label: '≈ 2 EE' }] : []}
                      height={260}
                      yFormat={(v) => fmt(v, 1)}
                    />
                  </Panel>
                </div>
                <div className="kpis">
                  <Kpi
                    label="Curvatura (ȳ fact. − ȳ centro)"
                    value={Number.isFinite(curvature) ? fmt(curvature, 2) : '—'}
                    tone={Number.isFinite(curvature) ? (Math.abs(curvature) > 1 ? 'warn' : 'good') : undefined}
                    sub={Number.isFinite(curvature) ? (Math.abs(curvature) > 1 ? 'hay curvatura: se necesita RSM' : 'sin curvatura notable') : 'agrega puntos centrales'}
                  />
                  <Kpi label="s (puntos centrales)" value={Number.isFinite(sEst) ? fmt(sEst, 2) : '—'} />
                </div>
                {alias.length > 0 && (
                  <Panel title="Estructura de alias (hasta interacciones dobles)">
                    <p className="small">{alias.map((g) => g.join(' = ')).join(' · ')}</p>
                    {design === 'quarter' && <Feedback tone="warn">Con resolución III, un efecto principal grande puede ser en realidad una interacción doble confundida con él.</Feedback>}
                  </Panel>
                )}
                <Panel title="Elige los dos factores para la superficie de respuesta">
                  <div className="row">
                    {FACTORS.map((f, j) => (
                      <label key={f.k} className="row" style={{ gap: 6 }}>
                        <input
                          type="checkbox"
                          checked={chosen.includes(j)}
                          disabled={!chosen.includes(j) && chosen.length >= 2}
                          onChange={(e) => setChosen(e.target.checked ? [...chosen, j] : chosen.filter((x) => x !== j))}
                        />
                        {f.k} {f.name}
                      </label>
                    ))}
                  </div>
                  <table className="table mt">
                    <thead>
                      <tr>
                        <th>Término</th>
                        <th className="num">Efecto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...an.list]
                        .sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect))
                        .slice(0, 8)
                        .map((e) => (
                          <tr key={e.name}>
                            <td>{e.name}</td>
                            <td className="num">{fmt(e.effect, 3)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </Panel>
              </>
            )}
          </div>
        </div>
      )}
      {tab === 'rsm' && (
        <div className="side-layout">
          <div className="stack">
            <Panel title="Configuración del CCD">
              {chosen.length !== 2 ? (
                <p className="muted">Primero elige dos factores en el paso 1.</p>
              ) : (
                <>
                  <p className="small">
                    Factores del CCD: <strong>{FACTORS[chosen[0]].name}</strong> y <strong>{FACTORS[chosen[1]].name}</strong>.
                  </p>
                  <p className="small muted">Nivel fijo para los demás:</p>
                  {FACTORS.map((f, j) =>
                    chosen.includes(j) ? null : (
                      <div key={f.k} className="row small" style={{ marginBottom: 6, justifyContent: 'space-between' }}>
                        <span>
                          {f.k} {f.name}
                        </span>
                        <Seg
                          value={fixed[j] ?? 0}
                          onChange={(v) => setFixed({ ...fixed, [j]: v })}
                          options={[
                            { value: -1, label: String(f.lo) },
                            { value: 0, label: 'centro' },
                            { value: 1, label: String(f.hi) },
                          ]}
                        />
                      </div>
                    ),
                  )}
                  <button className="btn mt" onClick={runRsm}>
                    <FlaskConical size={16} /> Correr CCD (13 corridas)
                  </button>
                </>
              )}
            </Panel>
            {fit && (
              <Panel title="Modelo cuadrático ajustado">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Término</th>
                      <th className="num">Coef.</th>
                      <th className="num">p</th>
                    </tr>
                  </thead>
                  <tbody>
                    {['Constante', FACTORS[chosen[0]].k, FACTORS[chosen[1]].k, `${FACTORS[chosen[0]].k}·${FACTORS[chosen[1]].k}`, `${FACTORS[chosen[0]].k}²`, `${FACTORS[chosen[1]].k}²`].map(
                      (n, i) => (
                        <tr key={n}>
                          <td>{n}</td>
                          <td className="num">{fmt(fit.coef[i], 3)}</td>
                          <td className="num">{fmtP(fit.p[i])}</td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
                <p className="small mt">
                  R² = {fmtFixed(fit.r2 * 100, 1)} % · R² aj. = {fmtFixed(fit.adjR2 * 100, 1)} %
                </p>
                {stationary && (
                  <p className="small">
                    Punto estacionario ({stationary.kind}): {FACTORS[chosen[0]].k} = {fmt(decode(chosen[0], stationary.u), 1)} {FACTORS[chosen[0]].unit}, {FACTORS[chosen[1]].k} ={' '}
                    {fmt(decode(chosen[1], stationary.v), 1)} {FACTORS[chosen[1]].unit}
                  </p>
                )}
              </Panel>
            )}
          </div>
          <div className="stack">
            {fit && (
              <Panel title="Superficie de respuesta: haz clic para elegir el punto de operación">
                <Contour model={model} f1={chosen[0]} f2={chosen[1]} pick={pick} onPick={setPick} />
              </Panel>
            )}
            {pick && (
              <Panel>
                <div className="row">
                  <span>
                    Punto elegido: {FACTORS[chosen[0]].k} = {fmt(decode(chosen[0], pick[0]), 1)}, {FACTORS[chosen[1]].k} = {fmt(decode(chosen[1], pick[1]), 1)} · predicción{' '}
                    {fmt(model(pick[0], pick[1]), 2)} %
                  </span>
                  <button
                    className="btn"
                    onClick={() => {
                      const full = [0, 0, 0, 0, 0].map((_, j) => (j === chosen[0] ? pick[0] : j === chosen[1] ? pick[1] : (fixed[j] ?? 0)))
                      const y = trueYield(full)
                      setConfirm(y)
                      const sc = Math.max(0, 60 * (1 - (TRUE_MAX - y) / 8)) + (choseRight ? 25 : chosen.some((c) => c === 0 || c === 1) ? 10 : 0) + (used <= BUDGET ? 15 : 0)
                      submit(sc)
                    }}
                  >
                    Corrida de confirmación
                  </button>
                </div>
              </Panel>
            )}
            {confirm !== null && (
              <>
                <ScoreCard
                  score={finalScore}
                  detail={`Rendimiento ${fmtFixed(confirm, 2)} % (máximo alcanzable ≈ ${fmtFixed(TRUE_MAX, 2)} %) · factores ${choseRight ? 'correctos' : 'incompletos'} · ${used} corridas`}
                />
                <Feedback tone="info">
                  Los factores vitales son la temperatura de fundido (A) y la presión de inyección (B), con interacción AB y curvatura en ambos. La temperatura del molde (D) también suma: conviene
                  fijarla en el nivel alto{fixedD === 1 ? ', como hiciste' : ''}.
                </Feedback>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
