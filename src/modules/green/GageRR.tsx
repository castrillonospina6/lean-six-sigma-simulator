import { useMemo, useState } from 'react'
import { Shuffle } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Slider, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { BarChart, XYChart } from '../../engines/charts/Charts'
import { SERIES } from '../../engines/charts/scales'
import { makeRng, normal, randomSeed } from '../../lib/random'
import { fCdf, mean } from '../../lib/stats'
import { fmt, fmtFixed, fmtP } from '../../lib/format'

const P = 10
const O = 3
const R = 3
const OPS = ['Ana', 'Luis', 'Marta']

interface Cfg {
  part: number
  repeat: number
  oper: number
  inter: number
}

function genStudy(seed: number, c: Cfg) {
  const rng = makeRng(seed)
  const parts = Array.from({ length: P }, () => normal(rng, 0, c.part))
  const ops = Array.from({ length: O }, () => normal(rng, 0, c.oper))
  const y: number[][][] = parts.map((pv) =>
    ops.map((ov) => {
      const po = normal(rng, 0, c.inter)
      return Array.from({ length: R }, () => 2.5 + pv + ov + po + normal(rng, 0, c.repeat))
    }),
  )
  return y
}

function gageAnova(y: number[][][]) {
  const p = y.length
  const o = y[0].length
  const r = y[0][0].length
  const all = y.flat(2)
  const gm = mean(all)
  const pm = y.map((pi) => mean(pi.flat()))
  const om = Array.from({ length: o }, (_, j) => mean(y.map((pi) => pi[j]).flat()))
  const cm = y.map((pi) => pi.map((c) => mean(c)))
  const ssp = o * r * pm.reduce((s, v) => s + (v - gm) ** 2, 0)
  const sso = p * r * om.reduce((s, v) => s + (v - gm) ** 2, 0)
  let sspo = 0
  let sse = 0
  y.forEach((pi, i) =>
    pi.forEach((c, j) => {
      sspo += r * (cm[i][j] - pm[i] - om[j] + gm) ** 2
      c.forEach((v) => (sse += (v - cm[i][j]) ** 2))
    }),
  )
  const dfp = p - 1
  const dfo = o - 1
  const dfpo = dfp * dfo
  const dfe = p * o * (r - 1)
  const msp = ssp / dfp
  const mso = sso / dfo
  const mspo = sspo / dfpo
  const mse = sse / dfe
  const pInter = 1 - fCdf(mspo / mse, dfpo, dfe)
  const pooled = pInter > 0.25
  let repeat: number
  let inter: number
  let oper: number
  let part: number
  const table = [
    { src: 'Parte', df: dfp, ss: ssp, ms: msp },
    { src: 'Operario', df: dfo, ss: sso, ms: mso },
    { src: 'Parte × Operario', df: dfpo, ss: sspo, ms: mspo },
    { src: 'Repetibilidad', df: dfe, ss: sse, ms: mse },
  ]
  if (pooled) {
    const msPool = (sspo + sse) / (dfpo + dfe)
    repeat = msPool
    inter = 0
    oper = Math.max(0, (mso - msPool) / (p * r))
    part = Math.max(0, (msp - msPool) / (o * r))
  } else {
    repeat = mse
    inter = Math.max(0, (mspo - mse) / r)
    oper = Math.max(0, (mso - mspo) / (p * r))
    part = Math.max(0, (msp - mspo) / (o * r))
  }
  const reprod = oper + inter
  const grr = repeat + reprod
  const total = grr + part
  const sv = (v: number) => (Math.sqrt(v) / Math.sqrt(total)) * 100
  const ndc = Math.max(0, Math.floor((1.41 * Math.sqrt(part)) / Math.sqrt(grr)))
  return {
    table,
    pInter,
    pooled,
    comps: [
      { name: 'Gage R&R total', v: grr },
      { name: 'Repetibilidad', v: repeat },
      { name: 'Reproducibilidad', v: reprod },
      { name: 'Parte a parte', v: part },
    ].map((c) => ({ ...c, contrib: (c.v / total) * 100, sv: sv(c.v) })),
    pctGrr: sv(grr),
    ndc,
    pm,
    om,
    cm,
    repeat,
    reprod,
  }
}

const verdictOf = (pct: number) => (pct < 10 ? 'aceptable' : pct <= 30 ? 'marginal' : 'inaceptable')

const CHALLENGES: Cfg[] = [
  { part: 0.05, repeat: 0.004, oper: 0.002, inter: 0.001 },
  { part: 0.03, repeat: 0.012, oper: 0.002, inter: 0.002 },
  { part: 0.03, repeat: 0.003, oper: 0.012, inter: 0.002 },
]

function StudyCharts({ y }: { y: number[][][] }) {
  const a = gageAnova(y)
  return (
    <div className="grid g2">
      <Panel>
        <XYChart
          title="Medición promedio por parte y operario"
          series={OPS.map((op, j) => ({ name: op, color: SERIES[j], showPoints: true, points: a.cm.map((row, i) => ({ x: i + 1, y: row[j] })) }))}
          xLabel="Parte"
          yLabel="Espesor (mm)"
          yFormat={(v) => fmt(v, 3)}
          xFormat={(v) => fmt(v, 0)}
          height={250}
        />
      </Panel>
      <Panel>
        <BarChart
          title="Rango promedio de las 3 repeticiones por operario"
          categories={OPS}
          series={[{ name: 'Rango promedio', color: 'var(--s1)', values: OPS.map((_, j) => mean(y.map((pi) => Math.max(...pi[j]) - Math.min(...pi[j])))) }]}
          height={250}
          yFormat={(v) => fmt(v, 4)}
        />
      </Panel>
    </div>
  )
}

export default function GageRR() {
  const [tab, setTab] = useState<'sim' | 'reto'>('sim')
  const [seed, setSeed] = useState(randomSeed)
  const [cfg, setCfg] = useState<Cfg>({ part: 0.04, repeat: 0.006, oper: 0.004, inter: 0.002 })
  const y = useMemo(() => genStudy(seed, cfg), [seed, cfg])
  const a = gageAnova(y)
  const v = verdictOf(a.pctGrr)

  const [cIdx, setCIdx] = useState(0)
  const [cSeed] = useState(randomSeed)
  const cy = useMemo(() => genStudy(cSeed + cIdx * 17, CHALLENGES[cIdx]), [cSeed, cIdx])
  const ca = gageAnova(cy)
  const [answers, setAnswers] = useState<Record<number, { verdict?: string; source?: string }>>({})
  const [revealed, setRevealed] = useState<Record<number, boolean>>({})
  const { submit } = useScore()
  const keyOf = (i: number) => {
    const an = gageAnova(genStudy(cSeed + i * 17, CHALLENGES[i]))
    return { verdict: verdictOf(an.pctGrr), source: an.repeat >= an.reprod ? 'repetibilidad' : 'reproducibilidad' }
  }
  const scoreAll = () => {
    let pts = 0
    CHALLENGES.forEach((_, i) => {
      const k = keyOf(i)
      if (answers[i]?.verdict === k.verdict) pts++
      if (answers[i]?.source === k.source) pts++
    })
    return (pts / (CHALLENGES.length * 2)) * 100
  }
  const allRevealed = CHALLENGES.every((_, i) => revealed[i])

  return (
    <>
      <Theory>
        <h4>Análisis del sistema de medición</h4>
        <p>
          Antes de analizar datos hay que saber cuánta de la variación observada viene del sistema de medición. El estudio cruzado típico: 10 partes, 3 operarios, 3 repeticiones, en orden aleatorio.
        </p>
        <Formula>σ²_total = σ²_parte + σ²_repetibilidad + σ²_reproducibilidad</Formula>
        <Formula>%GRR = 100 × σ_GRR / σ_total ; ndc = 1,41 × σ_parte / σ_GRR</Formula>
        <ul>
          <li>
            <strong>Repetibilidad (EV):</strong> variación del equipo; mismo operario, misma parte.
          </li>
          <li>
            <strong>Reproducibilidad (AV):</strong> diferencias entre operarios (y su interacción con las partes).
          </li>
          <li>%GRR &lt; 10 % aceptable; 10–30 % marginal; &gt; 30 % inaceptable. ndc ≥ 5.</li>
        </ul>
        <h4>Método ANOVA</h4>
        <p>Si la interacción parte × operario no es significativa (p &gt; 0,25), se combina con el error para estimar la repetibilidad.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'sim', label: 'Simulador del estudio' },
          { id: 'reto', label: 'Reto: diagnostica tres calibradores' },
        ]}
      />
      {tab === 'sim' && (
        <div className="side-layout">
          <Panel title="Fuentes de variación (desviación estándar, mm)">
            <div className="stack">
              <Slider label="Entre partes" value={cfg.part} min={0.005} max={0.08} step={0.001} onChange={(x) => setCfg({ ...cfg, part: x })} digits={3} />
              <Slider label="Repetibilidad (equipo)" value={cfg.repeat} min={0.001} max={0.03} step={0.001} onChange={(x) => setCfg({ ...cfg, repeat: x })} digits={3} />
              <Slider label="Diferencia entre operarios" value={cfg.oper} min={0} max={0.03} step={0.001} onChange={(x) => setCfg({ ...cfg, oper: x })} digits={3} />
              <Slider label="Interacción parte × operario" value={cfg.inter} min={0} max={0.02} step={0.001} onChange={(x) => setCfg({ ...cfg, inter: x })} digits={3} />
              <button className="btn ghost sm" onClick={() => setSeed(randomSeed())}>
                <Shuffle size={14} /> Repetir el estudio
              </button>
            </div>
          </Panel>
          <div className="stack">
            <div className="kpis">
              <Kpi label="%GRR (estudio)" value={`${fmtFixed(a.pctGrr, 1)} %`} tone={v === 'aceptable' ? 'good' : v === 'marginal' ? 'warn' : 'bad'} sub={v} />
              <Kpi label="%Contribución GRR" value={`${fmtFixed(a.comps[0].contrib, 1)} %`} />
              <Kpi label="Categorías distintas (ndc)" value={a.ndc} tone={a.ndc >= 5 ? 'good' : 'bad'} />
              <Kpi label="Interacción P×O" value={`p = ${fmtP(a.pInter)}`} sub={a.pooled ? 'se combina con el error' : 'significativa'} />
            </div>
            <Panel>
              <BarChart
                title="Componentes de variación"
                categories={a.comps.map((c) => c.name)}
                series={[
                  { name: '% contribución', color: 'var(--s1)', values: a.comps.map((c) => c.contrib) },
                  { name: '% variación del estudio', color: 'var(--s2)', values: a.comps.map((c) => c.sv) },
                ]}
                refs={[
                  { axis: 'y', value: 10, label: '10 %' },
                  { axis: 'y', value: 30, label: '30 %' },
                ]}
                yMax={100}
                height={250}
                yFormat={(x) => `${fmt(x, 0)} %`}
              />
            </Panel>
            <StudyCharts y={y} />
            <Panel title="Tabla ANOVA de dos factores">
              <table className="table">
                <thead>
                  <tr>
                    <th>Fuente</th>
                    <th className="num">gl</th>
                    <th className="num">SC</th>
                    <th className="num">CM</th>
                  </tr>
                </thead>
                <tbody>
                  {a.table.map((t) => (
                    <tr key={t.src}>
                      <td>{t.src}</td>
                      <td className="num">{t.df}</td>
                      <td className="num">{t.ss.toExponential(3)}</td>
                      <td className="num">{t.ms.toExponential(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          </div>
        </div>
      )}
      {tab === 'reto' && (
        <div className="stack">
          <div className="row">
            {CHALLENGES.map((_, i) => (
              <button key={i} className={`btn ${cIdx === i ? '' : 'ghost'}`} onClick={() => setCIdx(i)}>
                Calibrador {i + 1} {revealed[i] ? '✓' : ''}
              </button>
            ))}
          </div>
          <p className="muted">
            Observa las gráficas del estudio y decide antes de ver el ANOVA. Las líneas que se separan entre operarios indican reproducibilidad; rangos grandes indican repetibilidad.
          </p>
          <StudyCharts y={cy} />
          <div className="grid g2">
            <Panel title="Tu diagnóstico">
              <div className="stack">
                <label className="field">
                  <span>Veredicto del sistema de medición</span>
                  <select value={answers[cIdx]?.verdict ?? ''} disabled={revealed[cIdx]} onChange={(e) => setAnswers({ ...answers, [cIdx]: { ...answers[cIdx], verdict: e.target.value } })}>
                    <option value="">Elegir…</option>
                    <option value="aceptable">Aceptable (&lt; 10 %)</option>
                    <option value="marginal">Marginal (10–30 %)</option>
                    <option value="inaceptable">Inaceptable (&gt; 30 %)</option>
                  </select>
                </label>
                <label className="field">
                  <span>Fuente dominante del error de medición</span>
                  <select value={answers[cIdx]?.source ?? ''} disabled={revealed[cIdx]} onChange={(e) => setAnswers({ ...answers, [cIdx]: { ...answers[cIdx], source: e.target.value } })}>
                    <option value="">Elegir…</option>
                    <option value="repetibilidad">Repetibilidad: el equipo</option>
                    <option value="reproducibilidad">Reproducibilidad: los operarios</option>
                  </select>
                </label>
                <button
                  className="btn"
                  disabled={!answers[cIdx]?.verdict || !answers[cIdx]?.source || revealed[cIdx]}
                  onClick={() => {
                    const n = { ...revealed, [cIdx]: true }
                    setRevealed(n)
                    if (CHALLENGES.every((_, i) => n[i])) submit(scoreAll())
                  }}
                >
                  Confirmar y ver resultados
                </button>
              </div>
            </Panel>
            {revealed[cIdx] && (
              <Panel title="Resultado del ANOVA">
                <div className="kpis">
                  <Kpi label="%GRR" value={`${fmtFixed(ca.pctGrr, 1)} %`} sub={verdictOf(ca.pctGrr)} />
                  <Kpi label="Repetibilidad" value={`${fmtFixed(ca.comps[1].sv, 1)} %`} />
                  <Kpi label="Reproducibilidad" value={`${fmtFixed(ca.comps[2].sv, 1)} %`} />
                  <Kpi label="ndc" value={ca.ndc} />
                </div>
                <Feedback tone={answers[cIdx]?.verdict === keyOf(cIdx).verdict && answers[cIdx]?.source === keyOf(cIdx).source ? 'good' : 'warn'}>
                  {ca.repeat >= ca.reprod
                    ? 'Domina la repetibilidad: revisa el equipo, su fijación y el método de sujeción de la pieza.'
                    : 'Domina la reproducibilidad: estandariza el método de medición entre operarios y entrénalos.'}
                </Feedback>
              </Panel>
            )}
          </div>
          {allRevealed && <ScoreCard score={scoreAll()} detail="Veredicto y fuente dominante en los tres calibradores." />}
        </div>
      )}
    </>
  )
}
