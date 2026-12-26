import { useMemo, useState } from 'react'
import { Shuffle } from 'lucide-react'
import { Feedback, Formula, Kpi, NumField, Panel, ScoreCard, Slider, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { HistogramChart } from '../../engines/charts/Charts'
import { makeRng, normal, randomSeed } from '../../lib/random'
import { SPC, histogram, linspace, mean, normCdf, normInv, normPdf, sd } from '../../lib/stats'
import { fmt, fmtFixed } from '../../lib/format'

const N_SUB = 25
const SUB = 5

function generate(seed: number, mu: number, sw: number, sb: number) {
  const rng = makeRng(seed)
  return Array.from({ length: N_SUB }, () => {
    const m = mu + normal(rng, 0, sb)
    return Array.from({ length: SUB }, () => normal(rng, m, sw))
  })
}

function capability(groups: number[][], lsl: number, usl: number) {
  const all = groups.flat()
  const xbar = mean(all)
  const s = sd(all)
  const rbar = mean(groups.map((g) => Math.max(...g) - Math.min(...g)))
  const sw = rbar / SPC[groups[0].length].d2
  const cp = (usl - lsl) / (6 * sw)
  const cpk = Math.min(usl - xbar, xbar - lsl) / (3 * sw)
  const pp = (usl - lsl) / (6 * s)
  const ppk = Math.min(usl - xbar, xbar - lsl) / (3 * s)
  const ppmW = (normCdf(lsl, xbar, sw) + 1 - normCdf(usl, xbar, sw)) * 1e6
  const ppmO = (normCdf(lsl, xbar, s) + 1 - normCdf(usl, xbar, s)) * 1e6
  const obs = (all.filter((x) => x < lsl || x > usl).length / all.length) * 1e6
  const zBench = normInv(1 - ppmO / 1e6)
  return { all, xbar, s, rbar, sw, cp, cpk, pp, ppk, ppmW, ppmO, obs, zBench }
}

export default function Capacidad() {
  const [tab, setTab] = useState<'sim' | 'reto'>('sim')
  const [seed, setSeed] = useState(randomSeed)
  const [mu, setMu] = useState(2.53)
  const [sw, setSw] = useState(0.03)
  const [sb, setSb] = useState(0.015)
  const [lsl, setLsl] = useState(2.35)
  const [usl, setUsl] = useState(2.65)
  const groups = useMemo(() => generate(seed, mu, sw, sb), [seed, mu, sw, sb])
  const c = capability(groups, lsl, usl)
  const bins = histogram(c.all, 18, Math.min(lsl, ...c.all), Math.max(usl, ...c.all))
  const bw = bins[0].x1 - bins[0].x0
  const xs = linspace(Math.min(lsl, c.xbar - 4 * c.s), Math.max(usl, c.xbar + 4 * c.s), 80)
  const curve = xs.map((x) => ({ x, y: normPdf(x, c.xbar, c.s) * c.all.length * bw }))
  const tone = (v: number) => (v >= 1.33 ? 'good' : v >= 1 ? 'warn' : 'bad') as 'good' | 'warn' | 'bad'

  // reto
  const [rSeed, setRSeed] = useState(randomSeed)
  const ch = useMemo(() => {
    const rng = makeRng(rSeed)
    const m = 2.5 + (rng() - 0.5) * 0.12
    const w = 0.018 + rng() * 0.03
    const g = generate(rSeed + 1, m, w, w * (rng() * 0.6))
    return capability(g, 2.35, 2.65)
  }, [rSeed])
  const [ans, setAns] = useState({ cp: NaN, cpk: NaN, pp: NaN, ppk: NaN, action: '' })
  const [checked, setChecked] = useState(false)
  const { submit } = useScore()
  const correctAction = ch.cpk >= 1.33 ? 'ninguna' : ch.cp >= 1.33 ? 'centrar' : 'reducir'
  const near = (a: number, b: number) => Number.isFinite(a) && Math.abs(a - b) <= 0.03
  const pts = [near(ans.cp, ch.cp), near(ans.cpk, ch.cpk), near(ans.pp, ch.pp), near(ans.ppk, ch.ppk), ans.action === correctAction]
  const score = (pts.filter(Boolean).length / pts.length) * 100

  return (
    <>
      <Theory>
        <h4>Capacidad y desempeño</h4>
        <Formula>Cp = (LSE − LIE) / 6σ_dentro ; Cpk = min(LSE − x̄, x̄ − LIE) / 3σ_dentro</Formula>
        <Formula>Pp = (LSE − LIE) / 6s ; Ppk = min(LSE − x̄, x̄ − LIE) / 3s</Formula>
        <Formula>σ_dentro = R̄ / d₂ (d₂ = 2,326 para n = 5)</Formula>
        <ul>
          <li>Cp y Pp miden si la variación cabe en la tolerancia; Cpk y Ppk además consideran el centrado.</li>
          <li>Cp ≫ Cpk: el proceso está descentrado. Pp ≪ Cp: hay variación entre subgrupos (proceso inestable a largo plazo).</li>
          <li>Criterio usual: ≥ 1,33 capaz; 1,00–1,33 marginal; &lt; 1,00 no capaz.</li>
        </ul>
        <h4>El caso</h4>
        <p>Espesor de pared de la carcasa CX-200: especificación 2,50 ± 0,15 mm. Se toman 25 subgrupos de 5 piezas consecutivas.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'sim', label: 'Simulador de capacidad' },
          { id: 'reto', label: 'Reto: calcula e interpreta' },
        ]}
      />
      {tab === 'sim' && (
        <div className="side-layout">
          <Panel title="Proceso">
            <div className="stack">
              <Slider label="Media del proceso (μ)" value={mu} min={2.4} max={2.6} step={0.005} onChange={setMu} unit="mm" digits={3} />
              <Slider label="Variación dentro de subgrupos (σ)" value={sw} min={0.005} max={0.08} step={0.001} onChange={setSw} unit="mm" digits={3} />
              <Slider label="Variación entre subgrupos" value={sb} min={0} max={0.06} step={0.001} onChange={setSb} unit="mm" digits={3} />
              <Slider label="LIE" value={lsl} min={2.2} max={2.49} step={0.01} onChange={setLsl} unit="mm" digits={2} />
              <Slider label="LSE" value={usl} min={2.51} max={2.8} step={0.01} onChange={setUsl} unit="mm" digits={2} />
              <button className="btn ghost sm" onClick={() => setSeed(randomSeed())}>
                <Shuffle size={14} /> Nueva muestra
              </button>
            </div>
          </Panel>
          <div className="stack">
            <div className="kpis">
              <Kpi label="Cp" value={fmtFixed(c.cp, 2)} tone={tone(c.cp)} />
              <Kpi label="Cpk" value={fmtFixed(c.cpk, 2)} tone={tone(c.cpk)} />
              <Kpi label="Pp" value={fmtFixed(c.pp, 2)} tone={tone(c.pp)} />
              <Kpi label="Ppk" value={fmtFixed(c.ppk, 2)} tone={tone(c.ppk)} />
              <Kpi label="PPM esperadas (largo plazo)" value={fmt(c.ppmO, 0)} sub={`dentro: ${fmt(c.ppmW, 0)} · observadas: ${fmt(c.obs, 0)}`} />
              <Kpi label="Nivel sigma" value={fmtFixed(c.zBench + 1.5, 2)} sub={`Z bench ${fmtFixed(c.zBench, 2)} + 1,5`} />
            </div>
            <Panel>
              <HistogramChart
                title="Histograma del espesor con especificación"
                bins={bins}
                curve={curve}
                xLabel="Espesor (mm)"
                refs={[
                  { axis: 'x', value: lsl, label: 'LIE', color: 'var(--bad)' },
                  { axis: 'x', value: usl, label: 'LSE', color: 'var(--bad)' },
                  { axis: 'x', value: (lsl + usl) / 2, label: 'Nominal', color: 'var(--ink-3)' },
                ]}
                height={300}
              />
            </Panel>
            <div className="grid g3">
              <Kpi label="x̄" value={`${fmtFixed(c.xbar, 4)} mm`} />
              <Kpi label="σ dentro (R̄/d₂)" value={`${fmtFixed(c.sw, 4)} mm`} />
              <Kpi label="s global" value={`${fmtFixed(c.s, 4)} mm`} />
            </div>
            <Feedback tone="info">
              {c.cp >= 1.33 && c.cpk < 1.33
                ? 'La variación cabe en la tolerancia pero el proceso está descentrado: centrarlo es la acción más rápida.'
                : c.cp < 1.33
                  ? 'La variación es demasiado grande para la tolerancia: hay que reducirla (o revisar la especificación con el cliente).'
                  : 'El proceso es capaz con este centrado y variación.'}
              {c.pp < c.cp * 0.85 && ' Pp es bastante menor que Cp: hay variación entre subgrupos; revisa la estabilidad con un gráfico de control.'}
            </Feedback>
          </div>
        </div>
      )}
      {tab === 'reto' && (
        <div className="grid g2">
          <Panel title="Datos del estudio">
            <table className="table">
              <tbody>
                <tr>
                  <td>Subgrupos × tamaño</td>
                  <td className="num">
                    {N_SUB} × {SUB}
                  </td>
                </tr>
                <tr>
                  <td>Especificación</td>
                  <td className="num">2,35 – 2,65 mm</td>
                </tr>
                <tr>
                  <td>Media global x̄</td>
                  <td className="num">{fmtFixed(ch.xbar, 4)}</td>
                </tr>
                <tr>
                  <td>Desviación global s</td>
                  <td className="num">{fmtFixed(ch.s, 4)}</td>
                </tr>
                <tr>
                  <td>Rango promedio R̄</td>
                  <td className="num">{fmtFixed(ch.rbar, 4)}</td>
                </tr>
                <tr>
                  <td>d₂ (n = 5)</td>
                  <td className="num">2,326</td>
                </tr>
              </tbody>
            </table>
            <button
              className="btn ghost sm mt"
              onClick={() => {
                setRSeed(randomSeed())
                setChecked(false)
                setAns({ cp: NaN, cpk: NaN, pp: NaN, ppk: NaN, action: '' })
              }}
            >
              <Shuffle size={14} /> Otro estudio
            </button>
          </Panel>
          <Panel title="Tus cálculos (2 decimales)">
            <div className="grid g2">
              <NumField label="Cp" value={ans.cp} onChange={(v) => setAns({ ...ans, cp: v })} />
              <NumField label="Cpk" value={ans.cpk} onChange={(v) => setAns({ ...ans, cpk: v })} />
              <NumField label="Pp" value={ans.pp} onChange={(v) => setAns({ ...ans, pp: v })} />
              <NumField label="Ppk" value={ans.ppk} onChange={(v) => setAns({ ...ans, ppk: v })} />
            </div>
            <label className="field mt">
              <span>¿Qué acción recomiendas?</span>
              <select value={ans.action} onChange={(e) => setAns({ ...ans, action: e.target.value })}>
                <option value="">Elegir…</option>
                <option value="ninguna">Ninguna: el proceso es capaz (Cpk ≥ 1,33)</option>
                <option value="centrar">Centrar el proceso</option>
                <option value="reducir">Reducir la variación</option>
              </select>
            </label>
            <button
              className="btn mt"
              onClick={() => {
                setChecked(true)
                submit(score)
              }}
            >
              Revisar
            </button>
            {checked && (
              <div className="stack mt">
                <ScoreCard score={score} />
                <Feedback tone="info">
                  Cp = {fmtFixed(ch.cp, 2)}, Cpk = {fmtFixed(ch.cpk, 2)}, Pp = {fmtFixed(ch.pp, 2)}, Ppk = {fmtFixed(ch.ppk, 2)}. Acción correcta:{' '}
                  {correctAction === 'ninguna' ? 'ninguna, el proceso es capaz' : correctAction === 'centrar' ? 'centrar, la variación ya cabe en la tolerancia' : 'reducir la variación'}.
                </Feedback>
              </div>
            )}
          </Panel>
        </div>
      )}
    </>
  )
}
