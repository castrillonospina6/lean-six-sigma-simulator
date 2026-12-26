import { useMemo, useState } from 'react'
import { Dices } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, Quiz, ScoreCard, Seg, Slider, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { BarChart, HistogramChart } from '../../engines/charts/Charts'
import { makeRng, normal, randomSeed } from '../../lib/random'
import { histogram, mean, sd } from '../../lib/stats'
import { fmt, fmtFixed, pct } from '../../lib/format'

/* ---------- QFD ---------- */
const NEEDS = [
  { name: 'Resiste sol y lluvia', w: 5 },
  { name: 'No se agrieta con golpes', w: 4 },
  { name: 'Fácil de instalar', w: 3 },
  { name: 'Mantiene el color por años', w: 3 },
  { name: 'Precio competitivo', w: 4 },
]
const TECH = ['Aditivo UV (%)', 'Resistencia al impacto (kJ/m²)', 'Grado IP del sello', 'N.º de tornillos de montaje', 'Espesor de pared (mm)', 'Costo de material ($/pieza)']
const EXPERT = [
  [9, 0, 9, 0, 1, 0],
  [3, 9, 0, 0, 9, 0],
  [0, 0, 3, 9, 0, 0],
  [9, 0, 0, 0, 0, 0],
  [3, 1, 3, 1, 3, 9],
]
const LEVELS = [0, 1, 3, 9]
const techImportance = (m: number[][]) => TECH.map((_, j) => NEEDS.reduce((s, n, i) => s + n.w * m[i][j], 0))
const top3 = (v: number[]) =>
  v
    .map((x, i) => [x, i])
    .sort((a, b) => b[0] - a[0])
    .slice(0, 3)
    .map((x) => x[1])

/* ---------- Pugh ---------- */
const CRITERIA = ['Hermeticidad', 'Costo unitario', 'Facilidad de instalación', 'Resistencia UV', 'Facilidad de moldeo', 'Reparabilidad en campo']
const CONCEPTS = [
  {
    id: 'C1',
    name: 'Empaque sobremoldeado + 4 tornillos, en ASA',
    facts: 'Sella muy bien. ASA resiste UV por naturaleza. El sobremoldeo exige un segundo molde y encarece la pieza. Se instala y se abre igual que la actual.',
  },
  {
    id: 'C2',
    name: 'Cierre a presión (snap-fit) con O-ring, en PC/ABS pintado',
    facts: 'Sella bien. Se instala sin herramientas y se abre para reparar. Costo similar al actual. La pintura UV protege como la actual, se moldea igual.',
  },
  {
    id: 'C3',
    name: 'Carcasa soldada por ultrasonido, en ABS con estabilizador UV',
    facts: 'Sellado permanente excelente. Requiere soldadora (más costo). No se puede abrir: instalación del cableado más difícil y sin reparación. UV mejorado. Se moldea igual.',
  },
]
// +1 mejor, 0 igual, −1 peor que el datum (CX-200 actual)
const PUGH_EXPERT = [
  [1, 1, 1],
  [-1, 0, -1],
  [0, 1, -1],
  [1, 0, 1],
  [-1, 0, 0],
  [0, 1, -1],
]

/* ---------- Tolerancias ---------- */
interface Comp {
  id: string
  name: string
  nominal: number
  sign: number
  count: number
  tols: { t: number; cost: number }[]
}
const COMPS: Comp[] = [
  {
    id: 'H',
    name: 'Cavidad de la carcasa (H)',
    nominal: 62,
    sign: 1,
    count: 1,
    tols: [
      { t: 0.3, cost: 0 },
      { t: 0.15, cost: 0.2 },
      { t: 0.08, cost: 0.6 },
    ],
  },
  {
    id: 'P',
    name: 'Tarjeta electrónica (P)',
    nominal: 58,
    sign: -1,
    count: 1,
    tols: [
      { t: 0.2, cost: 0 },
      { t: 0.1, cost: 0.1 },
      { t: 0.05, cost: 0.35 },
    ],
  },
  {
    id: 'C',
    name: 'Clip de sujeción (C) × 2',
    nominal: 1.2,
    sign: -1,
    count: 2,
    tols: [
      { t: 0.1, cost: 0 },
      { t: 0.05, cost: 0.1 },
      { t: 0.025, cost: 0.3 },
    ],
  },
  {
    id: 'K',
    name: 'Empaque (K)',
    nominal: 1.2,
    sign: -1,
    count: 1,
    tols: [
      { t: 0.25, cost: 0 },
      { t: 0.12, cost: 0.12 },
      { t: 0.06, cost: 0.3 },
    ],
  },
]
const LSL = 0.1
const USL = 0.7
const SHRINK = 0.1 // la cavidad sale 0,10 mm más pequeña en promedio
function stack(levels: number[], hNom: number) {
  const mu = hNom - SHRINK - COMPS.slice(1).reduce((s, c) => s + c.nominal * c.count, 0)
  const varG = COMPS.reduce((s, c, i) => s + c.count * (c.tols[levels[i]].t / 3) ** 2, 0)
  const sG = Math.sqrt(varG)
  const cpk = Math.min(USL - mu, mu - LSL) / (3 * sG)
  const cost = COMPS.reduce((s, c, i) => s + c.tols[levels[i]].cost * c.count, 0)
  const worst = COMPS.reduce((s, c, i) => s + c.count * c.tols[levels[i]].t, 0)
  return { mu, sG, cpk, cost, worst, rss: 3 * sG }
}
const BEST_COST = (() => {
  let best = Infinity
  for (let a = 0; a < 3; a++)
    for (let b = 0; b < 3; b++)
      for (let c = 0; c < 3; c++)
        for (let d = 0; d < 3; d++) {
          const s = stack([a, b, c, d], 62.1)
          if (s.cpk >= 1.33) best = Math.min(best, s.cost)
        }
  return best
})()

const PHASES = ['Definir', 'Medir: QFD', 'Analizar: Pugh', 'Diseñar: tolerancias', 'Verificar']

export default function Dfss() {
  const [tab, setTab] = useState(0)
  const { submit } = useScore()
  const [scores, setScores] = useState<(number | null)[]>([null, null, null, null])
  const setPart = (i: number, v: number) => {
    const n = [...scores]
    n[i] = v
    setScores(n)
    submit((n[0] ?? 0) + (n[1] ?? 0) + (n[2] ?? 0) + (n[3] ?? 0))
  }

  // QFD
  const [m, setM] = useState<number[][]>(() => NEEDS.map(() => TECH.map(() => 0)))
  const [qfdShown, setQfdShown] = useState(false)
  const imp = techImportance(m)
  const impE = techImportance(EXPERT)

  // Pugh
  const [pugh, setPugh] = useState<number[][]>(() => CRITERIA.map(() => CONCEPTS.map(() => 0)))
  const [choice, setChoice] = useState<string | null>(null)

  // Tolerancias
  const [lv, setLv] = useState<number[]>([0, 0, 0, 0])
  const [hNom, setHNom] = useState(62)
  const [mc, setMc] = useState<number[] | null>(null)
  const st = stack(lv, hNom)
  const runMc = () => {
    const rng = makeRng(randomSeed())
    const out: number[] = []
    for (let i = 0; i < 10000; i++) {
      let g = normal(rng, hNom - SHRINK, COMPS[0].tols[lv[0]].t / 3)
      for (let k = 1; k < COMPS.length; k++) for (let r = 0; r < COMPS[k].count; r++) g -= normal(rng, COMPS[k].nominal, COMPS[k].tols[lv[k]].t / 3)
      out.push(g)
    }
    setMc(out)
  }
  const mcStats = useMemo(() => {
    if (!mc) return null
    const mu = mean(mc)
    const s = sd(mc)
    const out = mc.filter((g) => g < LSL || g > USL).length / mc.length
    return { mu, s, cpk: Math.min(USL - mu, mu - LSL) / (3 * s), out, bins: histogram(mc, 40, -0.2, 1.0) }
  }, [mc])

  const total = scores.reduce<number>((s, v) => s + (v ?? 0), 0)

  return (
    <>
      <Theory>
        <h4>Diseño para Seis Sigma (DFSS)</h4>
        <p>DMAIC mejora procesos que ya existen. DFSS diseña productos o procesos nuevos para que nazcan capaces. La ruta más usada es DMADV:</p>
        <ul>
          <li>
            <strong>Definir</strong> el proyecto y el mercado.
          </li>
          <li>
            <strong>Medir</strong> la voz del cliente y traducirla a requisitos técnicos (QFD).
          </li>
          <li>
            <strong>Analizar</strong> conceptos alternativos (matriz de Pugh).
          </li>
          <li>
            <strong>Diseñar</strong> el detalle: tolerancias, DFMEA, diseño robusto.
          </li>
          <li>
            <strong>Verificar</strong> con pilotos que el diseño cumple y es capaz.
          </li>
        </ul>
        <Formula>Importancia técnicaⱼ = Σᵢ pesoᵢ × relaciónᵢⱼ (9 fuerte · 3 media · 1 débil)</Formula>
        <Formula>Peor caso: T = Σ tᵢ · RSS: T = √(Σ tᵢ²) · Monte Carlo: simular cada componente</Formula>
      </Theory>
      <Tabs value={String(tab)} onChange={(v) => setTab(Number(v))} tabs={PHASES.map((p, i) => ({ id: String(i), label: `${p}${i > 0 && scores[i - 1] !== null ? ' ✓' : ''}` }))} />

      {tab === 0 && (
        <Panel title="Carcasa CX-300 para exteriores">
          <p>
            Un cliente de equipos de telecomunicaciones pide una versión de la carcasa para instalar en postes a la intemperie. Debe proteger la electrónica del agua y el sol, resistir golpes durante
            la instalación y costar poco más que la CX-200.
          </p>
          <div className="grid g3 mt">
            <Kpi label="Volumen esperado" value="45.000 /año" />
            <Kpi label="Precio objetivo" value="≤ 1,15 × CX-200" />
            <Kpi label="Lanzamiento" value="9 meses" />
          </div>
          <Feedback tone="info">
            En DFSS el objetivo de calidad se fija antes de que exista el proceso. La meta de este proyecto: que el juego de ensamble entre la carcasa y la electrónica tenga Cpk ≥ 1,33 desde el primer
            lote.
          </Feedback>
          <button className="btn mt" onClick={() => setTab(1)}>
            Empezar por la voz del cliente
          </button>
        </Panel>
      )}

      {tab === 1 && (
        <div className="stack">
          <Panel title="Casa de la calidad: haz clic en cada celda para cambiar la relación (vacía → 1 → 3 → 9)">
            <div className="scroll-x">
              <table className="table" style={{ fontSize: 13 }}>
                <thead>
                  <tr>
                    <th>Necesidad del cliente</th>
                    <th className="num">Peso</th>
                    {TECH.map((t) => (
                      <th key={t} style={{ minWidth: 92 }}>
                        {t}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {NEEDS.map((n, i) => (
                    <tr key={n.name}>
                      <td>{n.name}</td>
                      <td className="num">{n.w}</td>
                      {TECH.map((t, j) => (
                        <td key={t} style={{ textAlign: 'center', padding: 2 }}>
                          <button
                            className="btn ghost sm"
                            style={{
                              width: 44,
                              justifyContent: 'center',
                              fontWeight: 800,
                              background: m[i][j] === 9 ? 'var(--ink)' : m[i][j] === 3 ? 'var(--paper-2)' : undefined,
                              color: m[i][j] === 9 ? '#fff' : undefined,
                            }}
                            aria-label={`${n.name} vs ${t}: ${m[i][j] || 'sin relación'}`}
                            onClick={() => {
                              const nm = m.map((r) => [...r])
                              nm[i][j] = LEVELS[(LEVELS.indexOf(nm[i][j]) + 1) % LEVELS.length]
                              setM(nm)
                            }}
                          >
                            {m[i][j] || '·'}
                          </button>
                          {qfdShown && m[i][j] !== EXPERT[i][j] && (
                            <div className="small" style={{ color: 'var(--bad-ink)' }}>
                              exp. {EXPERT[i][j] || '–'}
                            </div>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <th colSpan={2}>Importancia técnica</th>
                    {imp.map((v, j) => (
                      <th key={j} className="num">
                        {v}
                      </th>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </Panel>
          <div className="grid g2">
            <Panel>
              <BarChart
                title="Importancia técnica relativa"
                categories={TECH.map((t) => t.split(' (')[0])}
                series={
                  qfdShown
                    ? [
                        { name: 'Tu matriz', color: 'var(--s1)', values: imp.map((v) => (v / (imp.reduce((a, b) => a + b, 0) || 1)) * 100) },
                        { name: 'Equipo experto', color: 'var(--s2)', values: impE.map((v) => (v / impE.reduce((a, b) => a + b, 0)) * 100) },
                      ]
                    : [{ name: 'Tu matriz', color: 'var(--s1)', values: imp.map((v) => (v / (imp.reduce((a, b) => a + b, 0) || 1)) * 100) }]
                }
                yFormat={(v) => `${fmt(v, 0)} %`}
                height={260}
              />
            </Panel>
            <Panel title="Comparar con el equipo de ingeniería">
              <p className="small">El equipo multifuncional (ventas, diseño, calidad, manufactura) llenó la misma matriz. Compara para ver dónde difieren.</p>
              <button
                className="btn"
                onClick={() => {
                  setQfdShown(true)
                  const agree = m.flat().filter((v, k) => v === EXPERT.flat()[k]).length / m.flat().length
                  const t3 = top3(imp)
                  const hit = top3(impE).filter((x) => t3.includes(x)).length
                  setPart(0, Math.round(agree * 10 + (hit / 3) * 10))
                }}
              >
                Comparar
              </button>
              {qfdShown && (
                <Feedback tone="info">
                  Prioridades del equipo:{' '}
                  {top3(impE)
                    .map((j) => TECH[j].split(' (')[0])
                    .join(', ')}
                  . El aditivo UV y el sello IP dominan porque atienden la necesidad de mayor peso, y el espesor de pared aparece porque sirve a dos necesidades a la vez.
                </Feedback>
              )}
              {scores[0] !== null && <p className="small mt">Puntaje QFD: {scores[0]} / 20</p>}
            </Panel>
          </div>
        </div>
      )}

      {tab === 2 && (
        <div className="stack">
          <div className="grid g3">
            {CONCEPTS.map((c) => (
              <Panel key={c.id} title={`${c.id}: ${c.name}`}>
                <p className="small">{c.facts}</p>
              </Panel>
            ))}
          </div>
          <Panel title="Matriz de Pugh: compara cada concepto contra el datum (CX-200 actual: tornillos, sin empaque, ABS pintado)">
            <div className="scroll-x">
              <table className="table">
                <thead>
                  <tr>
                    <th>Criterio</th>
                    {CONCEPTS.map((c) => (
                      <th key={c.id}>{c.id}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {CRITERIA.map((cr, i) => (
                    <tr key={cr}>
                      <td>{cr}</td>
                      {CONCEPTS.map((c, j) => (
                        <td key={c.id}>
                          <Seg
                            label={`${cr} ${c.id}`}
                            value={pugh[i][j]}
                            onChange={(v) => {
                              const n = pugh.map((r) => [...r])
                              n[i][j] = v
                              setPugh(n)
                            }}
                            options={[
                              { value: -1, label: '−' },
                              { value: 0, label: 'S' },
                              { value: 1, label: '+' },
                            ]}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <th>Σ+ / Σ− / total</th>
                    {CONCEPTS.map((c, j) => {
                      const col = pugh.map((r) => r[j])
                      const p = col.filter((x) => x > 0).length
                      const mn = col.filter((x) => x < 0).length
                      return (
                        <th key={c.id} className="num">
                          {p} / {mn} / {p - mn >= 0 ? '+' : ''}
                          {p - mn}
                        </th>
                      )
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel title="Decisión">
            <div className="option-list">
              {[
                { id: 'C1', t: 'Elegir C1' },
                { id: 'C2', t: 'Elegir C2' },
                { id: 'C3', t: 'Elegir C3' },
                { id: 'H', t: 'Combinar: C2 (snap-fit + O-ring) fabricado en ASA, para quitar su debilidad UV' },
              ].map((o) => (
                <button key={o.id} className={`option ${choice === o.id ? (o.id === 'H' || o.id === 'C2' ? 'picked-good' : 'picked-bad') : ''}`} onClick={() => setChoice(o.id)}>
                  {o.t}
                </button>
              ))}
            </div>
            <button
              className="btn mt"
              disabled={!choice}
              onClick={() => {
                const agree = pugh.flat().filter((v, k) => v === PUGH_EXPERT.flat()[k]).length / pugh.flat().length
                setPart(1, Math.round(agree * 12 + (choice === 'H' ? 8 : choice === 'C2' ? 6 : 0)))
              }}
            >
              Confirmar concepto
            </button>
            {scores[1] !== null && (
              <Feedback tone={choice === 'H' ? 'good' : choice === 'C2' ? 'warn' : 'bad'}>
                Evaluación experta: C1 = 0, C2 = +3, C3 = −1.{' '}
                {choice === 'H'
                  ? 'Excelente: Pugh no solo elige, sirve para combinar las fortalezas de varios conceptos en uno mejor.'
                  : choice === 'C2'
                    ? 'C2 gana, pero su punto débil (UV) se podía eliminar tomando el material de C1.'
                    : 'Revisa la matriz: C2 es el concepto con mejor balance.'}{' '}
                Puntaje: {scores[1]} / 20.
              </Feedback>
            )}
          </Panel>
        </div>
      )}

      {tab === 3 && (
        <div className="side-layout">
          <div className="stack">
            <Panel title="Cadena de tolerancias">
              <Formula>Juego G = H − (P + 2C + K) · especificación 0,10 – 0,70 mm</Formula>
              <p className="small muted">Las tolerancias son ±3σ. Ajustar más cada componente cuesta más por pieza.</p>
              {COMPS.map((c, i) => (
                <div key={c.id} className="mt">
                  <div className="small" style={{ fontWeight: 650 }}>
                    {c.name}: {fmt(c.nominal, 2)} mm
                  </div>
                  <Seg
                    label={c.name}
                    value={lv[i]}
                    onChange={(v) => {
                      const n = [...lv]
                      n[i] = v
                      setLv(n)
                      setMc(null)
                    }}
                    options={c.tols.map((t, k) => ({ value: k, label: `±${fmt(t.t, 3)}${t.cost ? ` (+${fmt(t.cost * c.count, 2)} $)` : ''}` }))}
                  />
                </div>
              ))}
              <div className="mt">
                <Slider
                  label="Nominal de la cavidad en el molde (H)"
                  value={hNom}
                  min={61.8}
                  max={62.3}
                  step={0.01}
                  unit=" mm"
                  digits={2}
                  onChange={(v) => {
                    setHNom(v)
                    setMc(null)
                  }}
                />
                <p className="small muted">El material se contrae: la cavidad real sale 0,10 mm más pequeña que el nominal del molde.</p>
              </div>
              <button className="btn mt" onClick={runMc}>
                <Dices size={16} /> Simular 10.000 ensambles
              </button>
            </Panel>
          </div>
          <div className="stack">
            <div className="kpis">
              <Kpi label="Juego medio" value={`${fmt(st.mu, 3)} mm`} tone={Math.abs(st.mu - 0.4) < 0.02 ? 'good' : 'warn'} />
              <Kpi label="Peor caso (±)" value={`${fmt(st.worst, 3)} mm`} sub="suma lineal de tolerancias" />
              <Kpi label="RSS (±3σ)" value={`${fmt(st.rss, 3)} mm`} sub="raíz de la suma de cuadrados" />
              <Kpi label="Costo adicional" value={`${fmt(st.cost * 1, 2)} $/pieza`} />
            </div>
            {mcStats && (
              <>
                <Panel>
                  <HistogramChart
                    title="Juego de ensamble simulado (Monte Carlo)"
                    bins={mcStats.bins}
                    refs={[
                      { axis: 'x', value: LSL, label: 'LEI', color: 'var(--bad)' },
                      { axis: 'x', value: USL, label: 'LES', color: 'var(--bad)' },
                    ]}
                    xLabel="Juego (mm)"
                    height={260}
                  />
                </Panel>
                <div className="kpis">
                  <Kpi label="Cpk simulado" value={fmtFixed(mcStats.cpk, 2)} tone={mcStats.cpk >= 1.33 ? 'good' : mcStats.cpk >= 1 ? 'warn' : 'bad'} />
                  <Kpi label="Fuera de especificación" value={pct(mcStats.out, 2)} />
                  <Kpi label="σ del juego" value={`${fmt(mcStats.s, 4)} mm`} />
                </div>
                <Panel>
                  <div className="row between">
                    <span className="small">Meta: Cpk ≥ 1,33 al menor costo. El peor caso exige tolerancias mucho más caras de lo necesario.</span>
                    <button
                      className="btn"
                      onClick={() => {
                        const ok = mcStats.cpk >= 1.33
                        setPart(2, Math.round(ok ? 25 + 20 * Math.min(1, (BEST_COST + 0.01) / (st.cost + 0.01)) : Math.max(0, mcStats.cpk / 1.33) * 20))
                      }}
                    >
                      Liberar el diseño
                    </button>
                  </div>
                  {scores[2] !== null && (
                    <Feedback tone={mcStats.cpk >= 1.33 ? 'good' : 'bad'}>
                      {mcStats.cpk >= 1.33
                        ? `Diseño capaz. Costo adicional ${fmt(st.cost, 2)} $ vs. mínimo posible ${fmt(BEST_COST, 2)} $.`
                        : 'El diseño no es capaz todavía. Centra primero la media (compensa la contracción) y luego ajusta la tolerancia que más aporta a la varianza.'}{' '}
                      Puntaje: {scores[2]} / 45.
                    </Feedback>
                  )}
                </Panel>
                <Panel>
                  <BarChart
                    title="Contribución de cada componente a la varianza del juego"
                    categories={COMPS.map((c) => c.id)}
                    series={[{ name: '% de la varianza', color: 'var(--s1)', values: COMPS.map((c, i) => ((c.count * (c.tols[lv[i]].t / 3) ** 2) / st.sG ** 2) * 100) }]}
                    yFormat={(v) => `${fmt(v, 0)} %`}
                    height={220}
                  />
                </Panel>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 4 && (
        <Panel title="Verificar el diseño">
          <Quiz
            questions={[
              {
                q: 'El lote piloto de 125 carcasas cumple todas las dimensiones del plano. ¿Qué falta para afirmar que el diseño satisface al cliente?',
                options: ['Nada, ya está verificado', 'Validación: prueba en condiciones de uso (cámara de lluvia, UV acelerado, caída)', 'Un segundo lote igual', 'Bajar el precio'],
                answer: 1,
                why: 'Verificar = cumple la especificación. Validar = cumple la necesidad del cliente en uso real.',
              },
              {
                q: '¿Qué herramienta se usa en la fase Diseñar para anticipar cómo puede fallar la carcasa?',
                options: ['PFMEA', 'DFMEA', 'Gráfico p', 'VSM'],
                answer: 1,
                why: 'El AMEF de diseño (DFMEA) analiza los modos de falla del producto; el PFMEA, los del proceso.',
              },
              {
                q: 'En el piloto el Cpk del juego resulta 1,05 en vez del 1,45 del Monte Carlo. ¿Qué revisas primero?',
                options: [
                  'Que las distribuciones reales de los componentes (media y σ) coinciden con las supuestas',
                  'El color de la carcasa',
                  'Repetir el Monte Carlo con otra semilla',
                  'Aumentar la especificación',
                ],
                answer: 0,
                why: 'La simulación es tan buena como sus supuestos: comprueba la capacidad real de cada proveedor y el centrado del molde.',
              },
            ]}
            onDone={(s) => setPart(3, Math.round(s * 0.15))}
          />
        </Panel>
      )}

      {scores.every((s) => s !== null) && (
        <div className="mt">
          <ScoreCard score={total} detail={`QFD ${scores[0]}/20 · Pugh ${scores[1]}/20 · tolerancias ${scores[2]}/45 · verificación ${scores[3]}/15`} />
        </div>
      )}
    </>
  )
}
