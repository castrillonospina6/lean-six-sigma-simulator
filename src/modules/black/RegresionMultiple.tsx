import { useMemo, useState } from 'react'
import { RefreshCw, Send, Wand2 } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { XYChart } from '../../engines/charts/Charts'
import { makeRng, normal, randomSeed, uniform } from '../../lib/random'
import { correlation, mean, ols } from '../../lib/stats'
import { fmt, fmtFixed, fmtP } from '../../lib/format'

interface Pred {
  id: string
  name: string
  unit: string
  real: boolean
  note: string
}
const PREDS: Pred[] = [
  { id: 'TM', name: 'Temperatura del molde', unit: '°C', real: true, note: 'efecto real, lineal y cuadrático' },
  { id: 'TA', name: 'Temperatura ambiente', unit: '°C', real: false, note: 'correlacionada con TM (colinealidad), sin efecto propio' },
  { id: 'P', name: 'Presión de sostenimiento', unit: 'bar', real: true, note: 'efecto real' },
  { id: 'TE', name: 'Tiempo de enfriamiento', unit: 's', real: true, note: 'efecto real' },
  { id: 'H', name: 'Humedad de la resina', unit: '%', real: true, note: 'efecto real' },
  { id: 'V', name: 'Velocidad de inyección', unit: 'mm/s', real: false, note: 'irrelevante' },
  { id: 'TM2', name: 'TM² (centrado)', unit: '', real: true, note: 'curvatura real en TM' },
  { id: 'PxTE', name: 'P × TE (centrado)', unit: '', real: false, note: 'interacción inexistente' },
]
const TRUE_SET = PREDS.filter((p) => p.real).map((p) => p.id)

type Row = Record<string, number>
function generate(seed: number): Row[] {
  const rng = makeRng(seed)
  return Array.from({ length: 200 }, () => {
    const TM = normal(rng, 55, 8)
    const TA = 22 + 0.4 * (TM - 55) + normal(rng, 0, 1.2)
    const P = normal(rng, 1000, 120)
    const TE = uniform(rng, 15, 30)
    const H = uniform(rng, 0.02, 0.2) * 100
    const V = uniform(rng, 40, 80)
    const y = 1.8 + 0.012 * (TM - 55) + 0.0006 * (TM - 55) ** 2 - 0.0009 * (P - 1000) - 0.015 * (TE - 22.5) + 0.012 * (H - 11) + normal(rng, 0, 0.04)
    return { TM, TA, P, TE, H, V, y }
  })
}
function design(rows: Row[], ids: string[], ctr: Row): number[][] {
  return rows.map((r) =>
    ids.map((id) => {
      if (id === 'TM2') return (r.TM - ctr.TM) ** 2
      if (id === 'PxTE') return (r.P - ctr.P) * (r.TE - ctr.TE)
      return r[id]
    }),
  )
}
function vifs(X: number[][]): number[] {
  if (X[0].length < 2) return X[0].map(() => 1)
  return X[0].map((_, j) => {
    const others = X.map((r) => r.filter((_, k) => k !== j))
    const fit = ols(
      others,
      X.map((r) => r[j]),
    )
    return fit ? 1 / Math.max(1e-9, 1 - fit.r2) : Infinity
  })
}
function fitEval(train: Row[], test: Row[], ids: string[]) {
  const ctr: Row = { TM: mean(train.map((r) => r.TM)), P: mean(train.map((r) => r.P)), TE: mean(train.map((r) => r.TE)) }
  if (!ids.length) {
    const m = mean(train.map((r) => r.y))
    const rmse = Math.sqrt(mean(test.map((r) => (r.y - m) ** 2)))
    return { fit: null, ctr, rmseTest: rmse, r2Test: 0, predTest: test.map(() => m), vif: [] as number[] }
  }
  const Xtr = design(train, ids, ctr)
  const fit = ols(
    Xtr,
    train.map((r) => r.y),
  )
  if (!fit) return null
  const Xte = design(test, ids, ctr)
  const predTest = Xte.map((x) => fit.coef[0] + x.reduce((s, v, i) => s + v * fit.coef[i + 1], 0))
  const yt = test.map((r) => r.y)
  const my = mean(yt)
  const sse = yt.reduce((s, v, i) => s + (v - predTest[i]) ** 2, 0)
  const sst = yt.reduce((s, v) => s + (v - my) ** 2, 0)
  return { fit, ctr, rmseTest: Math.sqrt(sse / yt.length), r2Test: 1 - sse / sst, predTest, vif: vifs(Xtr) }
}

function divColor(r: number) {
  // divergente: naranja (−) · gris neutro (0) · azul (+)
  const neg = [196, 90, 22]
  const pos = [37, 125, 224]
  const mid = [236, 238, 234]
  const a = Math.min(1, Math.abs(r))
  const c = r < 0 ? neg : pos
  return `rgb(${mid.map((m, i) => Math.round(m + (c[i] - m) * a)).join(',')})`
}

const VARS = ['TM', 'TA', 'P', 'TE', 'H', 'V', 'y']

export default function RegresionMultiple() {
  const [seed, setSeed] = useState(() => randomSeed())
  const data = useMemo(() => generate(seed), [seed])
  const train = useMemo(() => data.slice(0, 150), [data])
  const test = useMemo(() => data.slice(150), [data])
  const [sel, setSel] = useState<string[]>([])
  const [usedAuto, setUsedAuto] = useState(false)
  const [done, setDone] = useState<number | null>(null)
  const { submit } = useScore()

  const res = useMemo(() => fitEval(train, test, sel), [train, test, sel])
  const best = useMemo(() => fitEval(train, test, TRUE_SET), [train, test])
  const corr = useMemo(
    () =>
      VARS.map((a) =>
        VARS.map((b) =>
          correlation(
            data.map((r) => r[a]),
            data.map((r) => r[b]),
          ),
        ),
      ),
    [data],
  )

  const toggle = (id: string) => {
    setSel(sel.includes(id) ? sel.filter((s) => s !== id) : [...sel, id])
    setDone(null)
  }
  const backward = () => {
    let cur = PREDS.map((p) => p.id)
    for (let it = 0; it < 10; it++) {
      const r = fitEval(train, test, cur)
      if (!r?.fit) break
      const ps = r.fit.p.slice(1)
      let worst = -1
      ps.forEach((p, i) => {
        if (p > 0.05 && (worst < 0 || p > ps[worst])) worst = i
      })
      if (worst < 0) break
      cur = cur.filter((_, i) => i !== worst)
    }
    setSel(cur)
    setUsedAuto(true)
    setDone(null)
  }

  const irrelevant = sel.filter((s) => !TRUE_SET.includes(s)).length
  const missing = TRUE_SET.filter((s) => !sel.includes(s)).length
  const maxVif = res?.vif.length ? Math.max(...res.vif) : 1
  const scoreNow = () => {
    if (!res || !best) return 0
    const acc = 60 * Math.max(0, Math.min(1, (res.r2Test - 0.3) / (best.r2Test - 0.3)))
    const pars = Math.max(0, 20 - 8 * irrelevant)
    const col = maxVif < 5 ? 20 : maxVif < 10 ? 10 : 0
    const s = acc + pars + col
    return usedAuto ? Math.min(60, s) : s
  }
  const deliver = () => {
    const s = scoreNow()
    setDone(s)
    submit(s)
  }

  return (
    <>
      <Theory>
        <h4>Modelo</h4>
        <Formula>y = β₀ + β₁x₁ + β₂x₂ + … + βₖxₖ + ε</Formula>
        <p>
          La variable respuesta es la <strong>contracción</strong> (%) de la carcasa CX-200 tras el moldeo. Tienes 200 lotes con 6 variables de proceso. Se separan 150 lotes para ajustar
          (entrenamiento) y 50 para validar (prueba).
        </p>
        <h4>Cuidado con</h4>
        <ul>
          <li>
            <strong>Colinealidad:</strong> si dos predictores se mueven juntos, sus coeficientes se vuelven inestables. Mídela con el VIF: VIFⱼ = 1 / (1 − R²ⱼ), donde R²ⱼ viene de regresar xⱼ contra
            los demás. VIF &gt; 5 es preocupante y &gt; 10 es grave.
          </li>
          <li>
            <strong>Sobreajuste:</strong> el R² siempre sube al agregar variables. El R² ajustado y el error en datos de prueba no.
          </li>
          <li>
            <strong>Curvatura:</strong> un patrón en U en los residuos sugiere un término cuadrático. Centrar la variable antes de elevarla al cuadrado reduce la colinealidad con el término lineal.
          </li>
        </ul>
        <Formula>R²aj = 1 − (1 − R²)(n − 1)/(n − p − 1)</Formula>
        <p>Puntaje: precisión en los datos de prueba (60), parsimonia sin variables irrelevantes (20) y VIF bajo control (20). La eliminación automática hacia atrás limita el puntaje a 60.</p>
      </Theory>
      <div className="side-layout">
        <div className="stack">
          <Panel
            title="Predictores candidatos"
            actions={
              <button
                className="btn ghost sm"
                onClick={() => {
                  setSeed(randomSeed())
                  setDone(null)
                }}
                title="Generar otro conjunto de datos"
              >
                <RefreshCw size={14} /> Nuevos datos
              </button>
            }
          >
            <div className="stack">
              {PREDS.map((p, i) => (
                <label key={p.id} className="row small" style={{ gap: 8 }}>
                  <input type="checkbox" checked={sel.includes(p.id)} onChange={() => toggle(p.id)} />
                  <span>
                    <strong>{p.id}</strong> {p.name} {p.unit && <span className="muted">({p.unit})</span>}
                    {i >= 6 && <span className="muted"> · término derivado</span>}
                  </span>
                </label>
              ))}
            </div>
            <div className="row mt">
              <button className="btn ghost sm" onClick={backward}>
                <Wand2 size={14} /> Eliminación hacia atrás (p &gt; 0,05)
              </button>
            </div>
          </Panel>
          <Panel title="Matriz de correlación (todos los datos)">
            <div className="scroll-x">
              <table className="table" style={{ fontSize: 12 }}>
                <thead>
                  <tr>
                    <th></th>
                    {VARS.map((v) => (
                      <th key={v} className="num">
                        {v}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {VARS.map((a, i) => (
                    <tr key={a}>
                      <th>{a}</th>
                      {VARS.map((b, j) => (
                        <td
                          key={b}
                          className="num"
                          style={{ background: divColor(corr[i][j]), color: Math.abs(corr[i][j]) > 0.6 ? '#fff' : 'var(--ink)' }}
                          title={`r(${a}, ${b}) = ${fmt(corr[i][j], 3)}`}
                        >
                          {fmtFixed(corr[i][j], 2)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small muted">Azul: correlación positiva · naranja: negativa · gris: cercana a cero.</p>
          </Panel>
        </div>
        <div className="stack">
          <div className="kpis">
            <Kpi label="R² (entrenamiento)" value={res?.fit ? `${fmtFixed(res.fit.r2 * 100, 1)} %` : '—'} />
            <Kpi label="R² ajustado" value={res?.fit ? `${fmtFixed(res.fit.adjR2 * 100, 1)} %` : '—'} />
            <Kpi
              label="R² en prueba"
              value={res ? `${fmtFixed(res.r2Test * 100, 1)} %` : '—'}
              tone={res && best ? (res.r2Test >= best.r2Test - 0.02 ? 'good' : res.r2Test > 0.6 ? 'warn' : 'bad') : undefined}
            />
            <Kpi label="RMSE en prueba" value={res ? `${fmtFixed(res.rmseTest, 4)} %` : '—'} />
            <Kpi label="VIF máximo" value={res?.vif.length ? fmt(maxVif, 1) : '—'} tone={maxVif < 5 ? 'good' : maxVif < 10 ? 'warn' : 'bad'} />
          </div>
          {res?.fit && (
            <Panel title="Coeficientes">
              <table className="table">
                <thead>
                  <tr>
                    <th>Término</th>
                    <th className="num">Coef.</th>
                    <th className="num">EE</th>
                    <th className="num">t</th>
                    <th className="num">p</th>
                    <th className="num">VIF</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Constante</td>
                    <td className="num">{fmt(res.fit.coef[0], 4)}</td>
                    <td className="num">{fmt(res.fit.se[0], 4)}</td>
                    <td className="num">{fmt(res.fit.t[0], 2)}</td>
                    <td className="num">{fmtP(res.fit.p[0])}</td>
                    <td></td>
                  </tr>
                  {sel.map((id, i) => (
                    <tr key={id}>
                      <td>{id}</td>
                      <td className="num">{fmt(res.fit!.coef[i + 1], 5)}</td>
                      <td className="num">{fmt(res.fit!.se[i + 1], 5)}</td>
                      <td className="num">{fmt(res.fit!.t[i + 1], 2)}</td>
                      <td className="num" style={{ fontWeight: res.fit!.p[i + 1] < 0.05 ? 700 : 400 }}>
                        {fmtP(res.fit!.p[i + 1])}
                      </td>
                      <td className="num" style={{ color: res.vif[i] > 10 ? 'var(--bad)' : res.vif[i] > 5 ? 'var(--warn)' : undefined, fontWeight: res.vif[i] > 5 ? 700 : 400 }}>
                        {fmt(res.vif[i], 1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="small mt">
                F = {fmt(res.fit.F, 1)} (p {fmtP(res.fit.pF)}) · s = {fmt(Math.sqrt(res.fit.mse), 4)} · n = {res.fit.n}
              </p>
            </Panel>
          )}
          {!sel.length && <Feedback tone="info">Marca predictores para ajustar el modelo. Empieza por los que más correlacionan con y y revisa la colinealidad entre ellos.</Feedback>}
          {res?.fit && (
            <div className="grid g2">
              <Panel>
                <XYChart
                  title="Residuos vs. ajustados (entrenamiento)"
                  series={[{ name: 'Residuo', color: 'var(--s1)', type: 'scatter', r: 3, points: res.fit.fitted.map((f, i) => ({ x: f, y: res.fit!.residuals[i] })) }]}
                  refs={[{ axis: 'y', value: 0 }]}
                  xLabel="Ajustado (%)"
                  yLabel="Residuo"
                  legend={false}
                  height={240}
                  xFormat={(v) => fmt(v, 2)}
                  yFormat={(v) => fmt(v, 3)}
                />
              </Panel>
              <Panel>
                <XYChart
                  title="Residuos vs. temperatura del molde"
                  series={[{ name: 'Residuo', color: 'var(--s1)', type: 'scatter', r: 3, points: train.map((r, i) => ({ x: r.TM, y: res.fit!.residuals[i] })) }]}
                  refs={[{ axis: 'y', value: 0 }]}
                  xLabel="TM (°C)"
                  yLabel="Residuo"
                  legend={false}
                  height={240}
                  xFormat={(v) => fmt(v, 0)}
                  yFormat={(v) => fmt(v, 3)}
                />
              </Panel>
            </div>
          )}
          {res && sel.length > 0 && (
            <Panel>
              <XYChart
                title="Predicción vs. real en los 50 lotes de prueba"
                series={[
                  { name: 'Lote de prueba', color: 'var(--s1)', type: 'scatter', points: test.map((r, i) => ({ x: r.y, y: res.predTest[i] })) },
                  {
                    name: 'Predicción perfecta',
                    color: 'var(--ink-3)',
                    type: 'line',
                    dashed: true,
                    points: [
                      { x: Math.min(...test.map((r) => r.y)), y: Math.min(...test.map((r) => r.y)) },
                      { x: Math.max(...test.map((r) => r.y)), y: Math.max(...test.map((r) => r.y)) },
                    ],
                  },
                ]}
                xLabel="Contracción real (%)"
                yLabel="Predicha (%)"
                height={260}
                xFormat={(v) => fmt(v, 2)}
                yFormat={(v) => fmt(v, 2)}
              />
            </Panel>
          )}
          <Panel>
            <div className="row between">
              <span className="small">
                {sel.length} términos · {missing ? `${missing} efecto(s) real(es) sin incluir` : 'todos los efectos reales incluidos'}
              </span>
              <button className="btn" onClick={deliver} disabled={!sel.length}>
                <Send size={16} /> Entregar modelo
              </button>
            </div>
          </Panel>
          {done !== null && (
            <>
              <ScoreCard
                score={done}
                detail={`R² prueba ${fmtFixed((res?.r2Test ?? 0) * 100, 1)} % (modelo verdadero: ${fmtFixed((best?.r2Test ?? 0) * 100, 1)} %) · ${irrelevant} término(s) irrelevante(s) · VIF máx. ${fmt(maxVif, 1)}${usedAuto ? ' · selección automática (máx. 60)' : ''}`}
              />
              <Panel title="Lo que había en los datos">
                <table className="table">
                  <tbody>
                    {PREDS.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.id}</strong>
                        </td>
                        <td>{p.note}</td>
                        <td>{sel.includes(p.id) === p.real ? '✓ bien decidido' : p.real ? 'faltó incluirlo' : 'sobraba'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            </>
          )}
        </div>
      </div>
    </>
  )
}
