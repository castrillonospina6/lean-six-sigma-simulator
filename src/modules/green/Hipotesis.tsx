import { useMemo, useState } from 'react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Select, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { XYChart } from '../../engines/charts/Charts'
import { SERIES } from '../../engines/charts/scales'
import { makeRng, normal, poisson, randomSeed, shuffle, type RNG } from '../../lib/random'
import { anovaOneWay, chi2Independence, fTestVariances, mean, sd, tOneSample, tPaired, tTwoSample, type TestResult } from '../../lib/stats'
import { fmt, fmtFixed, fmtP } from '../../lib/format'

type TestId = 't1' | 't2' | 'tp' | 'anova' | 'chi2' | 'f'
const TESTS: { id: TestId; label: string; when: string }[] = [
  { id: 't1', label: 't de una muestra', when: 'Una media contra un valor objetivo' },
  { id: 't2', label: 't de dos muestras', when: 'Dos medias de grupos independientes' },
  { id: 'tp', label: 't pareada', when: 'Antes/después sobre las mismas unidades' },
  { id: 'anova', label: 'ANOVA de un factor', when: 'Tres o más medias' },
  { id: 'chi2', label: 'Chi-cuadrado de independencia', when: 'Relación entre dos variables categóricas' },
  { id: 'f', label: 'F de igualdad de varianzas', when: 'Comparar la variación de dos grupos' },
]

interface Scenario {
  test: TestId
  title: string
  question: string
  groups?: { name: string; data: number[] }[]
  table?: { rows: string[]; cols: string[]; data: number[][] }
  mu0?: number
  unit: string
}

const round = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d

function makeScenario(test: TestId, rng: RNG): Scenario {
  const real = rng() < 0.55
  switch (test) {
    case 't1': {
      const m = 2.5 + (real ? 0.02 + rng() * 0.02 : 0)
      return {
        test,
        title: 'Espesor de la inyectora 3',
        question: '¿El espesor promedio de la inyectora 3 es distinto del nominal de 2,50 mm?',
        groups: [{ name: 'Inyectora 3', data: Array.from({ length: 12 }, () => round(normal(rng, m, 0.025), 3)) }],
        mu0: 2.5,
        unit: 'mm',
      }
    }
    case 't2': {
      const d = real ? 3 + rng() * 2 : 0
      return {
        test,
        title: 'Tiempo de ciclo por turno',
        question: '¿El tiempo de ciclo de ensamble es distinto entre el turno de día y el de noche?',
        groups: [
          { name: 'Día', data: Array.from({ length: 15 }, () => round(normal(rng, 58, 4), 1)) },
          { name: 'Noche', data: Array.from({ length: 15 }, () => round(normal(rng, 58 + d, 4), 1)) },
        ],
        unit: 's',
      }
    }
    case 'tp': {
      const base = Array.from({ length: 10 }, () => normal(rng, 90, 12))
      const red = real ? 12 + rng() * 10 : 0
      return {
        test,
        title: 'Cambio de molde antes y después de SMED',
        question: 'Se midió el tiempo de cambio en las mismas 10 inyectoras antes y después del taller SMED. ¿Hubo un cambio?',
        groups: [
          { name: 'Antes', data: base.map((b) => round(b, 0)) },
          { name: 'Después', data: base.map((b) => round(b - red + normal(rng, 0, 8), 0)) },
        ],
        unit: 'min',
      }
    }
    case 'anova': {
      const shifts = real ? [0, 1.2 + rng(), -0.5] : [0, 0, 0]
      return {
        test,
        title: 'Resistencia por proveedor de resina',
        question: '¿La resistencia al impacto difiere entre los tres proveedores de resina?',
        groups: ['Proveedor A', 'Proveedor B', 'Proveedor C'].map((n, i) => ({ name: n, data: Array.from({ length: 8 }, () => round(normal(rng, 24 + shifts[i], 1.1), 1)) })),
        unit: 'kJ/m²',
      }
    }
    case 'chi2': {
      const base = [
        [0.5, 0.3, 0.2],
        [0.5, 0.3, 0.2],
        [0.5, 0.3, 0.2],
      ]
      if (real) base[2] = [0.3, 0.45, 0.25]
      const data = base.map((r) => r.map((p) => poisson(rng, p * 90)))
      return {
        test,
        title: 'Tipo de defecto por turno',
        question: '¿El tipo de defecto depende del turno?',
        table: { rows: ['Mañana', 'Tarde', 'Noche'], cols: ['Rebaba', 'Espesor', 'Raya'], data },
        unit: 'piezas',
      }
    }
    case 'f': {
      const ratio = real ? 1.8 + rng() * 0.6 : 1
      return {
        test,
        title: 'Variación de la máquina nueva',
        question: '¿La inyectora nueva tiene una variación de espesor distinta a la antigua?',
        groups: [
          { name: 'Antigua', data: Array.from({ length: 15 }, () => round(normal(rng, 2.5, 0.03 * ratio), 3)) },
          { name: 'Nueva', data: Array.from({ length: 15 }, () => round(normal(rng, 2.5, 0.03), 3)) },
        ],
        unit: 'mm',
      }
    }
  }
}

function run(test: TestId, sc: Scenario): TestResult | null {
  const g = sc.groups?.map((x) => x.data) ?? []
  try {
    switch (test) {
      case 't1':
        return g.length >= 1 ? tOneSample(g[0], sc.mu0 ?? mean(g[0])) : null
      case 't2':
        return g.length >= 2 ? tTwoSample(g[0], g[1]) : null
      case 'tp':
        return g.length >= 2 && g[0].length === g[1].length ? tPaired(g[0], g[1]) : null
      case 'anova':
        return g.length >= 2 ? anovaOneWay(g) : null
      case 'chi2':
        return sc.table ? chi2Independence(sc.table.data) : null
      case 'f':
        return g.length >= 2 ? fTestVariances(g[0], g[1]) : null
    }
  } catch {
    return null
  }
}

function DataView({ sc }: { sc: Scenario }) {
  if (sc.table)
    return (
      <table className="table">
        <thead>
          <tr>
            <th>Turno</th>
            {sc.table.cols.map((c) => (
              <th key={c} className="num">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sc.table.rows.map((r, i) => (
            <tr key={r}>
              <td>{r}</td>
              {sc.table!.data[i].map((v, j) => (
                <td key={j} className="num">
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    )
  const gs = sc.groups!
  return (
    <div className="stack">
      <XYChart
        series={gs.map((g, gi) => ({
          name: g.name,
          color: SERIES[gi],
          type: 'scatter',
          r: 4.5,
          points: g.data.map((v, i) => ({ x: gi + 1 + ((i % 5) - 2) * 0.05, y: v, label: `${g.name} #${i + 1}` })),
        }))}
        xTicks={gs.map((_, i) => i + 1)}
        xFormat={(v) => gs[Math.round(v) - 1]?.name ?? ''}
        xDomain={[0.5, gs.length + 0.5]}
        yLabel={sc.unit}
        height={230}
        refs={sc.mu0 !== undefined ? [{ axis: 'y', value: sc.mu0, label: `μ₀ ${sc.mu0}` }] : []}
      />
      <table className="table">
        <thead>
          <tr>
            <th>Grupo</th>
            <th className="num">n</th>
            <th className="num">Media</th>
            <th className="num">Desv. est.</th>
          </tr>
        </thead>
        <tbody>
          {gs.map((g) => (
            <tr key={g.name}>
              <td>{g.name}</td>
              <td className="num">{g.data.length}</td>
              <td className="num">{fmtFixed(mean(g.data), 3)}</td>
              <td className="num">{fmtFixed(sd(g.data), 3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <details>
        <summary className="small">Ver datos crudos</summary>
        <p className="small num">{gs.map((g) => `${g.name}: ${g.data.join('; ')}`).join(' | ')}</p>
      </details>
    </div>
  )
}

const ROUNDS = 5

export default function Hipotesis() {
  const [tab, setTab] = useState<'reto' | 'calc'>('reto')
  const [seed, setSeed] = useState(randomSeed)
  const scenarios = useMemo(() => {
    const rng = makeRng(seed)
    return shuffle(rng, ['t1', 't2', 'tp', 'anova', 'chi2', 'f'] as TestId[])
      .slice(0, ROUNDS)
      .map((t) => makeScenario(t, rng))
  }, [seed])
  const [round_, setRound] = useState(0)
  const [chosen, setChosen] = useState<TestId | ''>('')
  const [alpha, setAlpha] = useState('0.05')
  const [result, setResult] = useState<TestResult | null>(null)
  const [decision, setDecision] = useState<'' | 'rechazar' | 'no'>('')
  const [log, setLog] = useState<{ test: boolean; decision: boolean }[]>([])
  const { submit } = useScore()
  const sc = scenarios[round_]
  const a = Number(alpha)
  const finished = log.length === ROUNDS

  const confirm = () => {
    if (!result) return
    const correctDecision = (result.p < a ? 'rechazar' : 'no') === decision
    const entry = { test: chosen === sc.test, decision: correctDecision }
    const n = [...log, entry]
    setLog(n)
    if (n.length === ROUNDS) submit((n.reduce((s, x) => s + (x.test ? 1 : 0) + (x.decision ? 1 : 0), 0) / (ROUNDS * 2)) * 100)
  }
  const next = () => {
    setRound(round_ + 1)
    setChosen('')
    setResult(null)
    setDecision('')
  }
  const restart = () => {
    setSeed(randomSeed())
    setRound(0)
    setChosen('')
    setResult(null)
    setDecision('')
    setLog([])
  }
  const answered = log.length > round_

  // calculadora libre
  const [calcTest, setCalcTest] = useState<TestId>('t2')
  const [txt, setTxt] = useState(['58 61 57 60 59 62 58 57', '63 61 64 60 65 62 63 61', ''])
  const [mu0, setMu0] = useState('60')
  const parse = (s: string) =>
    s
      .split(/[\s;]+/)
      .map((x) => Number(x.replace(',', '.')))
      .filter((x) => Number.isFinite(x))
  const calcSc: Scenario = {
    test: calcTest,
    title: '',
    question: '',
    unit: '',
    mu0: Number(mu0),
    groups: txt.map((t, i) => ({ name: `Grupo ${i + 1}`, data: parse(t) })).filter((g) => g.data.length > 1),
  }
  const calcRes = calcTest === 'chi2' ? null : run(calcTest, calcSc)

  return (
    <>
      <Theory>
        <h4>Lógica de la prueba</h4>
        <p>H₀ supone que no hay diferencia (o no hay relación). El valor p es la probabilidad de observar datos tan extremos si H₀ fuera cierta. Si p &lt; α, se rechaza H₀.</p>
        <Formula>t = (x̄ − μ₀) / (s/√n) ; t Welch = (x̄₁ − x̄₂)/√(s₁²/n₁ + s₂²/n₂)</Formula>
        <Formula>F (ANOVA) = CM entre / CM dentro ; χ² = Σ (O − E)² / E</Formula>
        <h4>Elegir la prueba</h4>
        <ul>
          {TESTS.map((t) => (
            <li key={t.id}>
              <strong>{t.label}:</strong> {t.when}.
            </li>
          ))}
        </ul>
        <h4>Errores</h4>
        <p>Tipo I (α): rechazar H₀ cuando es cierta. Tipo II (β): no rechazarla cuando es falsa. “No rechazar” no prueba que H₀ sea verdadera.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'reto', label: `Reto: ${ROUNDS} casos de planta` },
          { id: 'calc', label: 'Calculadora con tus datos' },
        ]}
      />
      {tab === 'reto' && !finished && (
        <div className="grid g2">
          <Panel title={`Caso ${round_ + 1} de ${ROUNDS}: ${sc.title}`}>
            <p>
              <strong>{sc.question}</strong>
            </p>
            <DataView sc={sc} />
          </Panel>
          <div className="stack">
            <Panel title="1. Elige la prueba">
              <div className="option-list">
                {TESTS.map((t) => (
                  <button
                    key={t.id}
                    className={`option ${chosen === t.id ? 'picked-good' : ''}`}
                    disabled={answered}
                    onClick={() => {
                      setChosen(t.id)
                      setResult(run(t.id, sc))
                      setDecision('')
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </Panel>
            {chosen && (
              <Panel title="2. Resultado y decisión">
                {result ? (
                  <>
                    <div className="row mb">
                      <Select label="Nivel de significancia α" value={alpha} onChange={setAlpha} options={['0.01', '0.05', '0.10'].map((x) => ({ value: x, label: x.replace('.', ',') }))} />
                    </div>
                    <div className="kpis">
                      <Kpi label="Estadístico" value={`${result.statName} = ${fmt(result.stat, 3)}`} />
                      <Kpi label="Grados de libertad" value={Array.isArray(result.df) ? result.df.map((d) => fmt(d, 1)).join(', ') : fmt(result.df, 1)} />
                      <Kpi label="Valor p" value={fmtP(result.p)} />
                    </div>
                    <div className="option-list mt">
                      <button className={`option ${decision === 'rechazar' ? 'picked-good' : ''}`} disabled={answered} onClick={() => setDecision('rechazar')}>
                        Rechazar H₀: hay evidencia de diferencia o relación
                      </button>
                      <button className={`option ${decision === 'no' ? 'picked-good' : ''}`} disabled={answered} onClick={() => setDecision('no')}>
                        No rechazar H₀: no hay evidencia suficiente
                      </button>
                    </div>
                  </>
                ) : (
                  <Feedback tone="warn">Esta prueba no se puede aplicar a estos datos. Revisa qué tipo de datos y cuántos grupos tienes.</Feedback>
                )}
                {!answered && (
                  <button className="btn mt" disabled={!decision || !result} onClick={confirm}>
                    Confirmar
                  </button>
                )}
                {answered && (
                  <div className="stack mt">
                    <Feedback tone={log[round_].test && log[round_].decision ? 'good' : 'warn'}>
                      Prueba correcta: <strong>{TESTS.find((t) => t.id === sc.test)!.label}</strong>.{' '}
                      {log[round_].decision
                        ? 'Tu decisión es coherente con el valor p.'
                        : `Con p = ${fmtP(result!.p)} y α = ${alpha.replace('.', ',')}, la decisión era ${result!.p < a ? 'rechazar' : 'no rechazar'} H₀.`}
                    </Feedback>
                    {round_ < ROUNDS - 1 && (
                      <button className="btn" onClick={next}>
                        Siguiente caso
                      </button>
                    )}
                  </div>
                )}
              </Panel>
            )}
          </div>
        </div>
      )}
      {tab === 'reto' && finished && (
        <div className="stack">
          <ScoreCard
            score={(log.reduce((s, x) => s + (x.test ? 1 : 0) + (x.decision ? 1 : 0), 0) / (ROUNDS * 2)) * 100}
            detail={`Pruebas correctas ${log.filter((x) => x.test).length}/${ROUNDS} · decisiones correctas ${log.filter((x) => x.decision).length}/${ROUNDS}`}
            onRetry={restart}
          />
        </div>
      )}
      {tab === 'calc' && (
        <div className="grid g2">
          <Panel title="Datos (separados por espacios o punto y coma)">
            <div className="stack">
              <Select label="Prueba" value={calcTest} onChange={setCalcTest} options={TESTS.filter((t) => t.id !== 'chi2').map((t) => ({ value: t.id, label: t.label }))} />
              {calcTest === 't1' && (
                <label className="field">
                  <span>Valor objetivo μ₀</span>
                  <input value={mu0} onChange={(e) => setMu0(e.target.value)} />
                </label>
              )}
              {txt.map((t, i) => (
                <label key={i} className="field">
                  <span>Grupo {i + 1}</span>
                  <textarea value={t} onChange={(e) => setTxt(txt.map((x, k) => (k === i ? e.target.value : x)))} />
                </label>
              ))}
            </div>
          </Panel>
          <Panel title="Resultado">
            {calcRes ? (
              <div className="stack">
                <div className="kpis">
                  <Kpi label="Prueba" value={calcRes.name} />
                  <Kpi label="Estadístico" value={`${calcRes.statName} = ${fmt(calcRes.stat, 4)}`} />
                  <Kpi label="Valor p" value={fmtP(calcRes.p)} tone={calcRes.p < 0.05 ? 'good' : undefined} />
                </div>
                <p className="small muted">{calcRes.p < 0.05 ? 'Con α = 0,05 se rechaza H₀.' : 'Con α = 0,05 no se rechaza H₀.'}</p>
                {calcSc.groups && calcSc.groups.length > 0 && <DataView sc={{ ...calcSc, groups: calcSc.groups }} />}
              </div>
            ) : (
              <p className="muted">Ingresa al menos dos valores por grupo (y el mismo número de datos en ambos grupos para la t pareada).</p>
            )}
          </Panel>
        </div>
      )}
    </>
  )
}
