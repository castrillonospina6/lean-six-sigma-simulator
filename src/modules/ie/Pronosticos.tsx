import { useMemo, useState } from 'react'
import { RefreshCw, Send } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Select, Slider, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { XYChart, type Series } from '../../engines/charts/Charts'
import { makeRng, normal, randomSeed } from '../../lib/random'
import { fmt, fmtFixed } from '../../lib/format'

const N = 48
const TRAIN = 36
const S = 12
const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

function genDemand(seed: number) {
  const rng = makeRng(seed)
  const base = 5200 + rng() * 800
  const trend = 25 + rng() * 30
  const amp = 600 + rng() * 400
  return Array.from({ length: N }, (_, t) => Math.round(base + trend * t + amp * Math.sin((2 * Math.PI * (t - 2)) / S) + 0.4 * amp * Math.cos((4 * Math.PI * t) / S) + normal(rng, 0, 180)))
}

type Method = 'naive' | 'snaive' | 'ma' | 'wma' | 'ses' | 'holt' | 'hw' | 'reg'
const METHODS: { value: Method; label: string }[] = [
  { value: 'naive', label: 'Ingenuo (último valor)' },
  { value: 'snaive', label: 'Ingenuo estacional (mismo mes del año anterior)' },
  { value: 'ma', label: 'Promedio móvil simple' },
  { value: 'wma', label: 'Promedio móvil ponderado (3 periodos)' },
  { value: 'ses', label: 'Suavizamiento exponencial simple' },
  { value: 'holt', label: 'Holt (nivel + tendencia)' },
  { value: 'hw', label: 'Holt-Winters aditivo (nivel + tendencia + estacionalidad)' },
  { value: 'reg', label: 'Regresión lineal de tendencia' },
]
interface Params {
  n: number
  w: [number, number, number]
  alpha: number
  beta: number
  gamma: number
}

/** Devuelve pronósticos a un paso para t = 0..TRAIN-1 (NaN si no hay) y pronósticos h pasos desde el origen TRAIN para el periodo de prueba */
function forecast(y: number[], m: Method, p: Params): { fit: number[]; fut: number[] } {
  const fit = Array(TRAIN).fill(NaN)
  const fut: number[] = []
  const H = N - TRAIN
  const tr = y.slice(0, TRAIN)
  switch (m) {
    case 'naive':
      for (let t = 1; t < TRAIN; t++) fit[t] = tr[t - 1]
      for (let h = 1; h <= H; h++) fut.push(tr[TRAIN - 1])
      break
    case 'snaive':
      for (let t = S; t < TRAIN; t++) fit[t] = tr[t - S]
      for (let h = 1; h <= H; h++) fut.push(tr[TRAIN - S + ((h - 1) % S)])
      break
    case 'ma': {
      const avg = (end: number) => tr.slice(end - p.n, end).reduce((a, b) => a + b, 0) / p.n
      for (let t = p.n; t < TRAIN; t++) fit[t] = avg(t)
      for (let h = 1; h <= H; h++) fut.push(avg(TRAIN))
      break
    }
    case 'wma': {
      const ws = p.w
      const tot = ws[0] + ws[1] + ws[2] || 1
      const f = (end: number) => (ws[0] * tr[end - 1] + ws[1] * tr[end - 2] + ws[2] * tr[end - 3]) / tot
      for (let t = 3; t < TRAIN; t++) fit[t] = f(t)
      for (let h = 1; h <= H; h++) fut.push(f(TRAIN))
      break
    }
    case 'ses': {
      let L = tr[0]
      for (let t = 1; t < TRAIN; t++) {
        fit[t] = L
        L = p.alpha * tr[t] + (1 - p.alpha) * L
      }
      for (let h = 1; h <= H; h++) fut.push(L)
      break
    }
    case 'holt': {
      let L = tr[0]
      let T = tr[1] - tr[0]
      for (let t = 1; t < TRAIN; t++) {
        fit[t] = L + T
        const Ln = p.alpha * tr[t] + (1 - p.alpha) * (L + T)
        T = p.beta * (Ln - L) + (1 - p.beta) * T
        L = Ln
      }
      for (let h = 1; h <= H; h++) fut.push(L + h * T)
      break
    }
    case 'hw': {
      const m1 = tr.slice(0, S).reduce((a, b) => a + b, 0) / S
      const m2 = tr.slice(S, 2 * S).reduce((a, b) => a + b, 0) / S
      let L = m1
      let T = (m2 - m1) / S
      const sea = tr.slice(0, S).map((v) => v - m1)
      for (let t = S; t < TRAIN; t++) {
        const si = sea[t % S]
        fit[t] = L + T + si
        const Ln = p.alpha * (tr[t] - si) + (1 - p.alpha) * (L + T)
        T = p.beta * (Ln - L) + (1 - p.beta) * T
        sea[t % S] = p.gamma * (tr[t] - Ln) + (1 - p.gamma) * si
        L = Ln
      }
      for (let h = 1; h <= H; h++) fut.push(L + h * T + sea[(TRAIN + h - 1) % S])
      break
    }
    case 'reg': {
      const xs = tr.map((_, i) => i)
      const mx = (TRAIN - 1) / 2
      const my = tr.reduce((a, b) => a + b, 0) / TRAIN
      const b = xs.reduce((s, x, i) => s + (x - mx) * (tr[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0)
      const a = my - b * mx
      for (let t = 0; t < TRAIN; t++) fit[t] = a + b * t
      for (let h = 1; h <= H; h++) fut.push(a + b * (TRAIN - 1 + h))
      break
    }
  }
  return { fit, fut }
}
function errors(actual: number[], pred: number[]) {
  const e = actual.map((a, i) => a - pred[i]).filter((v) => Number.isFinite(v))
  const a = actual.filter((_, i) => Number.isFinite(pred[i]))
  if (!e.length) return { mad: NaN, mse: NaN, mape: NaN, bias: NaN }
  return {
    mad: e.reduce((s, v) => s + Math.abs(v), 0) / e.length,
    mse: e.reduce((s, v) => s + v * v, 0) / e.length,
    mape: (e.reduce((s, v, i) => s + Math.abs(v) / a[i], 0) / e.length) * 100,
    bias: e.reduce((s, v) => s + v, 0) / e.length,
  }
}
function bestHw(y: number[]) {
  let best = { mse: Infinity, p: { n: 3, w: [3, 2, 1] as [number, number, number], alpha: 0.3, beta: 0.1, gamma: 0.3 } }
  for (const alpha of [0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.7])
    for (const beta of [0, 0.05, 0.1, 0.2, 0.3])
      for (const gamma of [0.05, 0.1, 0.2, 0.3, 0.5]) {
        const p = { ...best.p, alpha, beta, gamma }
        const f = forecast(y, 'hw', p)
        const e = errors(y.slice(0, TRAIN), f.fit)
        if (e.mse < best.mse) best = { mse: e.mse, p }
      }
  return best.p
}

export default function Pronosticos() {
  const [seed, setSeed] = useState(() => randomSeed())
  const y = useMemo(() => genDemand(seed), [seed])
  const [method, setMethod] = useState<Method>('naive')
  const [p, setP] = useState<Params>({ n: 3, w: [3, 2, 1], alpha: 0.3, beta: 0.1, gamma: 0.2 })
  const [done, setDone] = useState<number | null>(null)
  const { submit } = useScore()

  const f = useMemo(() => forecast(y, method, p), [y, method, p])
  const eTrain = errors(y.slice(0, TRAIN), f.fit)
  const test = useMemo(() => y.slice(TRAIN), [y])
  const eTest = errors(test, f.fut)
  const ref = useMemo(() => {
    const bp = bestHw(y)
    return { hw: errors(test, forecast(y, 'hw', bp).fut).mape, naive: errors(test, forecast(y, 'naive', bp).fut).mape }
  }, [y, test])

  const ts = useMemo(() => {
    let cum = 0
    let absSum = 0
    return test.map((a, i) => {
      const e = a - f.fut[i]
      cum += e
      absSum += Math.abs(e)
      return { x: TRAIN + i + 1, y: cum / (absSum / (i + 1)) }
    })
  }, [test, f])

  const label = (t: number) => `${MONTHS[t % 12]} ${2023 + Math.floor(t / 12)}`
  const series: Series[] = [
    { name: 'Demanda real', color: 'var(--ink)', type: 'line', showPoints: true, r: 2.5, points: y.map((v, t) => ({ x: t + 1, y: v, label: `${label(t)}: ${fmt(v, 0)}` })) },
    { name: 'Ajuste a un paso (entrenamiento)', color: 'var(--s1)', type: 'line', points: f.fit.map((v, t) => ({ x: t + 1, y: v })).filter((pt) => Number.isFinite(pt.y)) },
    { name: 'Pronóstico (prueba)', color: 'var(--s2)', type: 'line', width: 3, points: f.fut.map((v, i) => ({ x: TRAIN + i + 1, y: v })) },
  ]

  const deliver = () => {
    const sc = Math.max(0, Math.min(100, ((ref.naive - eTest.mape) / Math.max(0.1, ref.naive - ref.hw * 1.05)) * 100))
    setDone(sc)
    submit(sc)
  }

  return (
    <>
      <Theory>
        <h4>Pronóstico de demanda</h4>
        <p>
          Tienes 48 meses de pedidos de la carcasa CX-200. Los primeros 36 sirven para ajustar el modelo; los últimos 12 se ocultan como si fueran el futuro (validación fuera de muestra). Elige el
          método y sus parámetros para pronosticar mejor ese año.
        </p>
        <h4>Métodos</h4>
        <Formula>SES: Fₜ₊₁ = α·Aₜ + (1 − α)·Fₜ</Formula>
        <Formula>Holt: Lₜ = α·Aₜ + (1 − α)(Lₜ₋₁ + Tₜ₋₁) · Tₜ = β(Lₜ − Lₜ₋₁) + (1 − β)Tₜ₋₁</Formula>
        <Formula>Holt-Winters aditivo: Sₜ = γ(Aₜ − Lₜ) + (1 − γ)Sₜ₋ₛ · Fₜ₊ₕ = Lₜ + h·Tₜ + Sₜ₊ₕ₋ₛ</Formula>
        <h4>Errores</h4>
        <Formula>MAD = Σ|e|/n · MSE = Σe²/n · MAPE = Σ|e|/A / n × 100 · Señal de rastreo = Σe / MAD</Formula>
        <p>Una señal de rastreo fuera de ±4 indica sesgo: el modelo pronostica sistemáticamente por encima o por debajo.</p>
      </Theory>
      <div className="side-layout">
        <div className="stack">
          <Panel
            title="Modelo"
            actions={
              <button
                className="btn ghost sm"
                onClick={() => {
                  setSeed(randomSeed())
                  setDone(null)
                }}
              >
                <RefreshCw size={14} /> Otra serie
              </button>
            }
          >
            <Select
              label="Método"
              value={method}
              options={METHODS}
              onChange={(v) => {
                setMethod(v)
                setDone(null)
              }}
            />
            {method === 'ma' && <Slider label="Periodos n" value={p.n} min={2} max={12} onChange={(v) => setP({ ...p, n: v })} digits={0} />}
            {method === 'wma' &&
              (['t − 1', 't − 2', 't − 3'] as const).map((l, i) => (
                <Slider
                  key={l}
                  label={`Peso ${l}`}
                  value={p.w[i]}
                  min={0}
                  max={6}
                  onChange={(v) => {
                    const w = [...p.w] as [number, number, number]
                    w[i] = v
                    setP({ ...p, w })
                  }}
                  digits={0}
                />
              ))}
            {(method === 'ses' || method === 'holt' || method === 'hw') && <Slider label="α (nivel)" value={p.alpha} min={0.01} max={1} step={0.01} onChange={(v) => setP({ ...p, alpha: v })} />}
            {(method === 'holt' || method === 'hw') && <Slider label="β (tendencia)" value={p.beta} min={0} max={1} step={0.01} onChange={(v) => setP({ ...p, beta: v })} />}
            {method === 'hw' && <Slider label="γ (estacionalidad)" value={p.gamma} min={0} max={1} step={0.01} onChange={(v) => setP({ ...p, gamma: v })} />}
          </Panel>
          <Panel title="Errores">
            <table className="table">
              <thead>
                <tr>
                  <th></th>
                  <th className="num">Entrenamiento</th>
                  <th className="num">Prueba (12 meses)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>MAD</td>
                  <td className="num">{fmt(eTrain.mad, 0)}</td>
                  <td className="num">{fmt(eTest.mad, 0)}</td>
                </tr>
                <tr>
                  <td>MSE</td>
                  <td className="num">{fmt(eTrain.mse, 0)}</td>
                  <td className="num">{fmt(eTest.mse, 0)}</td>
                </tr>
                <tr>
                  <td>MAPE</td>
                  <td className="num">{fmtFixed(eTrain.mape, 1)} %</td>
                  <td className="num">
                    <strong>{fmtFixed(eTest.mape, 1)} %</strong>
                  </td>
                </tr>
                <tr>
                  <td>Sesgo (media de e)</td>
                  <td className="num">{fmt(eTrain.bias, 0)}</td>
                  <td className="num">{fmt(eTest.bias, 0)}</td>
                </tr>
              </tbody>
            </table>
          </Panel>
        </div>
        <div className="stack">
          <Panel>
            <XYChart
              title="Demanda mensual (unidades) y pronóstico"
              series={series}
              bands={[{ axis: 'x', from: TRAIN + 0.5, to: N + 0.5, color: 'rgba(242,183,5,0.10)' }]}
              xLabel="Mes"
              yLabel="Unidades"
              xFormat={(v) => (Number.isInteger(v) && v >= 1 && v <= N ? label(v - 1) : '')}
              yFormat={(v) => fmt(v, 0)}
              height={320}
            />
            <p className="small muted">La franja sombreada es el año de prueba que el modelo no vio.</p>
          </Panel>
          <div className="grid g2">
            <Panel>
              <XYChart
                title="Señal de rastreo en el año de prueba"
                series={[{ name: 'Señal de rastreo', color: 'var(--s1)', type: 'line', showPoints: true, points: ts }]}
                refs={[
                  { axis: 'y', value: 4, label: '+4', color: 'var(--bad)', dashed: true },
                  { axis: 'y', value: -4, label: '−4', color: 'var(--bad)', dashed: true },
                  { axis: 'y', value: 0 },
                ]}
                yDomain={[Math.min(-6, ...ts.map((t) => t.y)), Math.max(6, ...ts.map((t) => t.y))]}
                legend={false}
                xFormat={(v) => (Number.isInteger(v) ? label(v - 1) : '')}
                yFormat={(v) => fmt(v, 1)}
                height={220}
              />
            </Panel>
            <div className="stack">
              <div className="kpis">
                <Kpi label="MAPE de prueba" value={`${fmtFixed(eTest.mape, 1)} %`} tone={eTest.mape <= ref.hw * 1.1 ? 'good' : eTest.mape < ref.naive ? 'warn' : 'bad'} />
                <Kpi label="Referencia ingenua" value={`${fmtFixed(ref.naive, 1)} %`} />
              </div>
              <button className="btn" onClick={deliver}>
                <Send size={16} /> Entregar pronóstico
              </button>
              {done !== null && (
                <ScoreCard score={done} detail={`MAPE ${fmtFixed(eTest.mape, 1)} % · el ingenuo logra ${fmtFixed(ref.naive, 1)} % · un Holt-Winters bien calibrado ≈ ${fmtFixed(ref.hw, 1)} %`} />
              )}
              {done !== null && done < 70 && <Feedback tone="info">La serie tiene tendencia y estacionalidad anual. ¿Qué método modela ambas a la vez?</Feedback>}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
