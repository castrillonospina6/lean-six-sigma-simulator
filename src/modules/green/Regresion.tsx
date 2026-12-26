import { useMemo, useState } from 'react'
import { Feedback, Formula, Kpi, NumField, Panel, ScoreCard, Seg, Slider, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { XYChart, type Series } from '../../engines/charts/Charts'
import { makeRng, normal, uniform } from '../../lib/random'
import { mean, simpleRegression, tInv } from '../../lib/stats'
import { fmt, fmtFixed, fmtP } from '../../lib/format'

const DATASETS = [
  {
    id: 'temp',
    name: 'Temperatura del molde vs. espesor',
    x: 'Temperatura del molde (°C)',
    y: 'Espesor (mm)',
    gen: (r: () => number) => {
      const x = uniform(r, 40, 70)
      return [x, 2.62 - 0.0025 * x + normal(r, 0, 0.012)]
    },
    ask: 65,
    dx: 3,
    dy: 3,
  },
  {
    id: 'pres',
    name: 'Presión de sostenimiento vs. rebaba',
    x: 'Presión de sostenimiento (bar)',
    y: 'Rebaba (%)',
    gen: (r: () => number) => {
      const x = uniform(r, 55, 85)
      return [x, -6 + 0.12 * x + normal(r, 0, 0.6)]
    },
    ask: 70,
    dx: 1,
    dy: 2,
  },
  {
    id: 'cap',
    name: 'Horas de capacitación vs. errores de ensamble',
    x: 'Horas de capacitación',
    y: 'Errores por 1.000 piezas',
    gen: (r: () => number) => {
      const x = uniform(r, 2, 40)
      return [x, 6 - 0.01 * x + normal(r, 0, 1.6)]
    },
    ask: 30,
    dx: 0,
    dy: 1,
  },
] as const

const R2_Q = {
  q: '¿Qué significa el R² de este modelo?',
  options: (r2: number) => [
    `El ${fmt(r2 * 100, 0)} % de la variación de Y se explica por su relación lineal con X`,
    `X causa el ${fmt(r2 * 100, 0)} % de Y`,
    `El modelo acierta el ${fmt(r2 * 100, 0)} % de las predicciones exactamente`,
  ],
}

export default function Regresion() {
  const [ds, setDs] = useState<(typeof DATASETS)[number]['id']>('temp')
  const d = DATASETS.find((x) => x.id === ds)!
  const pts = useMemo(() => {
    const r = makeRng(ds.length * 97 + 3)
    return Array.from({ length: 30 }, () => d.gen(r) as [number, number])
  }, [ds, d])
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const fit = simpleRegression(xs, ys)
  const mx = mean(xs)
  const my = mean(ys)
  const xmin = Math.min(...xs)
  const xmax = Math.max(...xs)
  const ySpan = Math.max(...ys) - Math.min(...ys)
  const slopeRange = (ySpan / (xmax - xmin)) * 2
  const [slope, setSlope] = useState(0)
  const [level, setLevel] = useState<number | null>(null)
  const lvl = level ?? my
  const [revealed, setRevealed] = useState(false)
  const [pred, setPred] = useState(NaN)
  const [r2Ans, setR2Ans] = useState<number | null>(null)
  const [x0, setX0] = useState<number>(d.ask)
  const { submit } = useScore()

  const userLine = (x: number) => lvl + slope * (x - mx)
  const sseUser = pts.reduce((s, [x, y]) => s + (y - userLine(x)) ** 2, 0)
  const ratio = sseUser / fit.sse
  const t = tInv(0.975, fit.n - 2)
  const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0)
  const s = Math.sqrt(fit.mse)
  const yhat = (x: number) => fit.b0 + fit.b1 * x
  const pi = (x: number) => t * s * Math.sqrt(1 + 1 / fit.n + (x - mx) ** 2 / sxx)
  const ci = (x: number) => t * s * Math.sqrt(1 / fit.n + (x - mx) ** 2 / sxx)
  const predOk = Number.isFinite(pred) && Math.abs(pred - yhat(d.ask)) <= pi(d.ask)
  const guessPts = Math.max(0, Math.min(40, 40 * (1 - (ratio - 1) / 1.5)))
  const score = guessPts + (predOk ? 30 : 0) + (r2Ans === 0 ? 30 : 0)

  const grid = Array.from({ length: 30 }, (_, i) => xmin + ((xmax - xmin) * i) / 29)
  const series: Series[] = [
    { name: 'Observaciones', color: 'var(--s1)', type: 'scatter' as const, points: pts.map(([x, y]) => ({ x, y })) },
    { name: 'Tu recta', color: 'var(--s2)', points: [xmin, xmax].map((x) => ({ x, y: userLine(x) })), width: 2.5 },
  ]
  if (revealed) {
    series.push({ name: 'Mínimos cuadrados', color: 'var(--ink)', points: [xmin, xmax].map((x) => ({ x, y: yhat(x) })), width: 2 })
    series.push({ name: 'Intervalo de predicción 95 %', color: 'var(--s7)', points: grid.map((x) => ({ x, y: yhat(x) + pi(x) })), width: 1.5, dashed: true })
    series.push({ name: 'Límite inferior IP', color: 'var(--s7)', points: grid.map((x) => ({ x, y: yhat(x) - pi(x) })), width: 1.5, dashed: true, hideInLegend: true })
  }

  const reset = (id: typeof ds) => {
    setDs(id)
    setSlope(0)
    setLevel(null)
    setRevealed(false)
    setPred(NaN)
    setR2Ans(null)
    setX0(DATASETS.find((x) => x.id === id)!.ask)
  }

  return (
    <>
      <Theory>
        <h4>Correlación</h4>
        <p>r mide la fuerza y dirección de la relación lineal (−1 a 1). Correlación no implica causalidad: para afirmar causa se necesita un experimento (DOE).</p>
        <h4>Regresión lineal simple</h4>
        <Formula>ŷ = b₀ + b₁x ; b₁ = Σ(x − x̄)(y − ȳ) / Σ(x − x̄)²</Formula>
        <Formula>R² = 1 − SC error / SC total</Formula>
        <Formula>IP 95 % = ŷ ± t·s·√(1 + 1/n + (x₀ − x̄)²/Sxx)</Formula>
        <h4>Revisar residuos</h4>
        <p>Los residuos deben verse aleatorios alrededor de cero, sin curvas ni embudos.</p>
        <h4>Cómo usar el simulador</h4>
        <p>Primero ajusta tú la recta con los controles intentando minimizar el error. Luego revela el ajuste por mínimos cuadrados, predice Y para el valor pedido y responde la interpretación.</p>
      </Theory>
      <div className="row mb">
        <Seg value={ds} onChange={reset} options={DATASETS.map((x) => ({ value: x.id, label: x.name.split(' vs')[0] }))} />
      </div>
      <div className="side-layout" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px' }}>
        <div className="stack">
          <Panel>
            <XYChart title={d.name} series={series} xLabel={d.x} yLabel={d.y} height={340} xFormat={(v) => fmt(v, d.dx)} yFormat={(v) => fmt(v, d.dy)} />
          </Panel>
          {revealed && (
            <Panel>
              <XYChart
                title="Residuos vs. ajustados"
                series={[{ name: 'Residuo', color: 'var(--s1)', type: 'scatter', points: pts.map(([x], i) => ({ x: yhat(x), y: fit.residuals[i] })) }]}
                refs={[{ axis: 'y', value: 0, color: 'var(--ink)' }]}
                xLabel="Valor ajustado"
                yLabel="Residuo"
                height={220}
                legend={false}
                xFormat={(v) => fmt(v, d.dy)}
                yFormat={(v) => fmt(v, d.dy)}
              />
            </Panel>
          )}
        </div>
        <div className="stack">
          <Panel title="1. Ajusta tu recta">
            <div className="stack">
              <Slider label="Pendiente" value={slope} min={-slopeRange} max={slopeRange} step={slopeRange / 200} onChange={setSlope} digits={4} />
              <Slider label="Altura en x̄" value={lvl} min={my - ySpan} max={my + ySpan} step={ySpan / 200} onChange={setLevel} digits={d.dy} />
              <Kpi label="Suma de errores² de tu recta" value={fmt(sseUser, 4)} sub={revealed ? `${fmt(ratio, 2)} veces la mínima` : 'intenta bajarla'} />
              <button className="btn" onClick={() => setRevealed(true)} disabled={revealed}>
                Revelar mínimos cuadrados
              </button>
            </div>
          </Panel>
          {revealed && (
            <>
              <div className="kpis" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <Kpi label="Ecuación" value={`ŷ = ${fmt(fit.b0, 4)} ${fit.b1 >= 0 ? '+' : '−'} ${fmt(Math.abs(fit.b1), 4)}x`} />
                <Kpi label="r" value={fmtFixed(fit.r, 3)} />
                <Kpi label="R²" value={`${fmtFixed(fit.r2 * 100, 1)} %`} />
                <Kpi label="p de la pendiente" value={fmtP(fit.p[1])} tone={fit.p[1] < 0.05 ? 'good' : 'warn'} />
              </div>
              <Panel title="2. Predice">
                <NumField label={`¿Qué ${d.y.toLowerCase()} esperas con x = ${d.ask}?`} value={pred} onChange={setPred} />
                <Slider label="Explorar otra x₀" value={x0} min={xmin} max={xmax} step={(xmax - xmin) / 100} onChange={setX0} digits={1} />
                <p className="small num">
                  ŷ({fmt(x0, 1)}) = {fmt(yhat(x0), d.dy + 1)} · IC 95 % ± {fmt(ci(x0), d.dy + 1)} · IP 95 % ± {fmt(pi(x0), d.dy + 1)}
                </p>
              </Panel>
              <Panel title="3. Interpreta">
                <p className="small">{R2_Q.q}</p>
                <div className="option-list">
                  {R2_Q.options(fit.r2).map((o, i) => (
                    <button key={i} className={`option ${r2Ans === i ? (i === 0 ? 'picked-good' : 'picked-bad') : ''}`} onClick={() => setR2Ans(i)}>
                      {o}
                    </button>
                  ))}
                </div>
              </Panel>
              <button className="btn" disabled={!Number.isFinite(pred) || r2Ans === null} onClick={() => submit(score)}>
                Evaluar
              </button>
              {Number.isFinite(pred) && r2Ans !== null && (
                <>
                  <ScoreCard score={score} detail={`Tu recta ${Math.round(guessPts)}/40 · predicción ${predOk ? 30 : 0}/30 · interpretación ${r2Ans === 0 ? 30 : 0}/30`} />
                  {ds === 'cap' && (
                    <Feedback tone="info">Aquí la pendiente no es significativa: con estos datos no hay evidencia de relación lineal. No predigas con un modelo que no explica la variación.</Feedback>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}
