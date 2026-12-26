import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Feedback, Formula, Panel, ScoreCard, Seg, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { BarChart } from '../../engines/charts/Charts'
import { useSaved } from '../../store/progress'
import { fmt, uid } from '../../lib/format'

interface Row {
  id: string
  name: string
  freq: number
  cost: number
}
const DATASETS: { id: string; name: string; rows: Row[] }[] = [
  {
    id: 'def',
    name: 'Defectos de carcasa CX-200 (4 semanas)',
    rows: [
      { id: 'a', name: 'Rebaba', freq: 412, cost: 1800 },
      { id: 'b', name: 'Espesor fuera', freq: 231, cost: 9500 },
      { id: 'c', name: 'Rechupe', freq: 118, cost: 9500 },
      { id: 'd', name: 'Raya', freq: 64, cost: 1200 },
      { id: 'e', name: 'Color', freq: 41, cost: 9500 },
      { id: 'f', name: 'Burbuja', freq: 22, cost: 9500 },
      { id: 'g', name: 'Deformación', freq: 13, cost: 9500 },
    ],
  },
  {
    id: 'paros',
    name: 'Causas de paro en inyección (min/mes)',
    rows: [
      { id: 'a', name: 'Cambio de molde', freq: 1140, cost: 4000 },
      { id: 'b', name: 'Falta de material', freq: 380, cost: 4000 },
      { id: 'c', name: 'Falla hidráulica', freq: 610, cost: 4000 },
      { id: 'd', name: 'Ajuste de parámetros', freq: 290, cost: 4000 },
      { id: 'e', name: 'Limpieza', freq: 120, cost: 4000 },
      { id: 'f', name: 'Sin operario', freq: 75, cost: 4000 },
      { id: 'g', name: 'Otros', freq: 60, cost: 4000 },
    ],
  },
  {
    id: 'quejas',
    name: 'Reclamos de clientes (año)',
    rows: [
      { id: 'a', name: 'Entrega tarde', freq: 46, cost: 2_500_000 },
      { id: 'b', name: 'Cantidad incompleta', freq: 21, cost: 1_200_000 },
      { id: 'c', name: 'Pieza no ajusta', freq: 17, cost: 6_800_000 },
      { id: 'd', name: 'Apariencia', freq: 14, cost: 900_000 },
      { id: 'e', name: 'Certificado incompleto', freq: 9, cost: 150_000 },
      { id: 'f', name: 'Empaque dañado', freq: 6, cost: 400_000 },
    ],
  },
]

function paretoOf(rows: Row[], by: 'freq' | 'cost') {
  const vals = rows.map((r) => ({ ...r, v: by === 'freq' ? r.freq : r.freq * r.cost })).sort((a, b) => b.v - a.v)
  const total = vals.reduce((s, r) => s + r.v, 0) || 1
  let acc = 0
  return vals.map((r) => {
    acc += r.v
    return { ...r, pct: (r.v / total) * 100, cum: (acc / total) * 100 }
  })
}
function vitalFew(p: ReturnType<typeof paretoOf>) {
  const out: string[] = []
  for (const r of p) {
    out.push(r.id)
    if (r.cum >= 80) break
  }
  return out
}

interface Project {
  id: string
  name: string
  scores: number[]
}
const CRITERIA = ['Impacto en el cliente', 'Ahorro', 'Facilidad', 'Rapidez']

export default function Pareto() {
  const [tab, setTab] = useState<'pareto' | 'matriz' | 'propio'>('pareto')
  const [ds, setDs] = useState(DATASETS[0].id)
  const [by, setBy] = useState<'freq' | 'cost'>('freq')
  const [sel, setSel] = useState<string[]>([])
  const [results, setResults] = useState<Record<string, number>>({})
  const [own, setOwn] = useSaved<Row[]>('pareto:own', [
    { id: uid(), name: 'Categoría A', freq: 50, cost: 1 },
    { id: uid(), name: 'Categoría B', freq: 30, cost: 1 },
    { id: uid(), name: 'Categoría C', freq: 10, cost: 1 },
  ])
  const [weights, setWeights] = useSaved('pareto:weights', [0.4, 0.3, 0.2, 0.1])
  const [projects, setProjects] = useSaved<Project[]>('pareto:projects', [
    { id: 'p1', name: 'Reducir rebaba en CX-200', scores: [9, 7, 5, 6] },
    { id: 'p2', name: 'SMED en inyectoras', scores: [5, 8, 7, 7] },
    { id: 'p3', name: 'Entregas a tiempo (OTIF)', scores: [9, 5, 4, 4] },
    { id: 'p4', name: '5S en bodega', scores: [2, 3, 9, 9] },
  ])
  const { submit } = useScore()
  const data = DATASETS.find((d) => d.id === ds)!
  const p = useMemo(() => paretoOf(data.rows, by), [data, by])
  const key = `${ds}|${by}`
  const vf = vitalFew(p)
  const correct = sel.length === vf.length && vf.every((x) => sel.includes(x))
  const partial = (sel.filter((x) => vf.includes(x)).length - sel.filter((x) => !vf.includes(x)).length) / vf.length

  const evaluate = () => {
    const s = Math.max(0, partial) * 100
    const n = { ...results, [key]: s }
    setResults(n)
    const vals = Object.values(n)
    submit(vals.length >= 2 ? vals.reduce((a, b) => a + b, 0) / vals.length : s * 0.6)
  }
  const ownP = paretoOf(own, 'freq')
  const wsum = weights.reduce((a, b) => a + b, 0) || 1
  const ranked = [...projects].map((pr) => ({ ...pr, total: pr.scores.reduce((s, x, i) => s + x * weights[i], 0) / wsum })).sort((a, b) => b.total - a.total)

  return (
    <>
      <Theory>
        <h4>Principio de Pareto</h4>
        <p>Pocas causas (las vitales) explican la mayor parte del efecto. Se ordenan las categorías de mayor a menor y se traza el porcentaje acumulado; el foco va a las que suman cerca del 80 %.</p>
        <Formula>% acumulado = Σ (categorías hasta i) / total × 100</Formula>
        <h4>Frecuencia vs. costo</h4>
        <p>Un Pareto por frecuencia puede cambiar por completo al ponderar por costo: un defecto poco frecuente pero caro puede ser el más importante.</p>
        <h4>Matriz de priorización</h4>
        <p>Compara proyectos candidatos con criterios ponderados. Puntaje = Σ (peso × calificación).</p>
        <h4>Cómo usar el simulador</h4>
        <p>Elige un conjunto de datos, cambia entre frecuencia y costo, haz clic en las barras de las categorías vitales y evalúa. Haz al menos dos análisis distintos para el puntaje completo.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'pareto', label: 'Análisis de Pareto' },
          { id: 'matriz', label: 'Matriz de priorización' },
          { id: 'propio', label: 'Mis datos' },
        ]}
      />
      {tab === 'pareto' && (
        <div className="stack">
          <div className="row">
            <select
              className="input"
              value={ds}
              onChange={(e) => {
                setDs(e.target.value)
                setSel([])
              }}
              aria-label="Conjunto de datos"
            >
              {DATASETS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <Seg
              value={by}
              onChange={(v) => {
                setBy(v)
                setSel([])
              }}
              options={[
                { value: 'freq', label: 'Por frecuencia' },
                { value: 'cost', label: 'Por costo' },
              ]}
            />
            <span className="small muted">Haz clic en las barras para seleccionar las categorías vitales.</span>
          </div>
          <div className="grid g2" style={{ gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)' }}>
            <Panel>
              <BarChart
                title={`${data.name} — ${by === 'freq' ? 'frecuencia' : 'costo'}`}
                categories={p.map((r) => r.name)}
                series={[{ name: '% del total', color: 'var(--s1)', values: p.map((r) => r.pct) }]}
                line={{ name: '% acumulado', color: 'var(--s2)', values: p.map((r) => r.cum) }}
                refs={[{ axis: 'y', value: 80, label: '80 %' }]}
                yMax={100}
                yFormat={(v) => `${fmt(v, 0)} %`}
                highlight={sel.length ? (i) => sel.includes(p[i].id) : undefined}
                onBarClick={(i) => setSel(sel.includes(p[i].id) ? sel.filter((x) => x !== p[i].id) : [...sel, p[i].id])}
                height={320}
              />
            </Panel>
            <Panel title="Tabla de Pareto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Categoría</th>
                    <th className="num">{by === 'freq' ? 'Frecuencia' : 'Costo ($)'}</th>
                    <th className="num">%</th>
                    <th className="num">% acum.</th>
                  </tr>
                </thead>
                <tbody>
                  {p.map((r) => (
                    <tr key={r.id} className={sel.includes(r.id) ? 'hl' : ''}>
                      <td>{r.name}</td>
                      <td className="num">{fmt(r.v, 0)}</td>
                      <td className="num">{fmt(r.pct, 1)}</td>
                      <td className="num">{fmt(r.cum, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button className="btn mt" disabled={!sel.length} onClick={evaluate}>
                Evaluar selección ({sel.length})
              </button>
            </Panel>
          </div>
          {results[key] !== undefined && (
            <>
              <ScoreCard score={results[key]} detail={`Análisis realizados: ${Object.keys(results).length}. El puntaje del módulo promedia todos los análisis (mínimo dos).`} />
              <Feedback tone={correct ? 'good' : 'warn'}>
                Las categorías vitales son: {vf.map((id) => p.find((r) => r.id === id)!.name).join(', ')} (llegan al {fmt(p[vf.length - 1].cum, 0)} % acumulado).
                {ds === 'def' && by === 'cost' && ' Por costo cambian las prioridades: el espesor fuera de especificación cuesta más que la rebaba, que se puede reprocesar.'}
              </Feedback>
            </>
          )}
        </div>
      )}
      {tab === 'matriz' && (
        <div className="grid g2">
          <Panel title="Criterios y pesos">
            <table className="table">
              <thead>
                <tr>
                  <th>Proyecto</th>
                  {CRITERIA.map((c, i) => (
                    <th key={c} className="num">
                      {c}
                      <br />
                      <input
                        type="number"
                        step={0.05}
                        min={0}
                        max={1}
                        value={weights[i]}
                        onChange={(e) => setWeights(weights.map((w, k) => (k === i ? Number(e.target.value) : w)))}
                        aria-label={`Peso de ${c}`}
                        style={{ width: 64 }}
                      />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {projects.map((pr) => (
                  <tr key={pr.id}>
                    <td>
                      <input value={pr.name} onChange={(e) => setProjects(projects.map((x) => (x.id === pr.id ? { ...x, name: e.target.value } : x)))} aria-label="Nombre del proyecto" />
                    </td>
                    {pr.scores.map((s, i) => (
                      <td key={i}>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={s}
                          onChange={(e) => setProjects(projects.map((x) => (x.id === pr.id ? { ...x, scores: x.scores.map((y, k) => (k === i ? Number(e.target.value) : y)) } : x)))}
                          aria-label={`Calificación ${CRITERIA[i]}`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="small muted mt">Califica de 1 a 10. Los pesos suman {fmt(wsum, 2)}.</p>
          </Panel>
          <Panel title="Ranking">
            <BarChart categories={ranked.map((r) => r.name)} series={[{ name: 'Puntaje ponderado', color: 'var(--s1)', values: ranked.map((r) => r.total) }]} yMax={10} height={260} />
            <Feedback tone="info">Prueba cómo cambia el ranking si das más peso a la facilidad que al impacto: los proyectos “fáciles” suben, pero suelen resolver poco para el cliente.</Feedback>
          </Panel>
        </div>
      )}
      {tab === 'propio' && (
        <div className="grid g2">
          <Panel title="Mis categorías">
            <table className="table">
              <thead>
                <tr>
                  <th>Categoría</th>
                  <th className="num">Frecuencia</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {own.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <input value={r.name} onChange={(e) => setOwn(own.map((x) => (x.id === r.id ? { ...x, name: e.target.value } : x)))} aria-label="Categoría" />
                    </td>
                    <td>
                      <input type="number" value={r.freq} onChange={(e) => setOwn(own.map((x) => (x.id === r.id ? { ...x, freq: Number(e.target.value) } : x)))} aria-label="Frecuencia" />
                    </td>
                    <td>
                      <button className="btn ghost icon sm" onClick={() => setOwn(own.filter((x) => x.id !== r.id))} aria-label="Quitar">
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="btn ghost sm mt" onClick={() => setOwn([...own, { id: uid(), name: 'Nueva', freq: 0, cost: 1 }])}>
              <Plus size={13} /> Agregar categoría
            </button>
          </Panel>
          <Panel>
            <BarChart
              title="Mi diagrama de Pareto"
              categories={ownP.map((r) => r.name)}
              series={[{ name: '% del total', color: 'var(--s1)', values: ownP.map((r) => r.pct) }]}
              line={{ name: '% acumulado', color: 'var(--s2)', values: ownP.map((r) => r.cum) }}
              refs={[{ axis: 'y', value: 80, label: '80 %' }]}
              yMax={100}
              yFormat={(v) => `${fmt(v, 0)} %`}
              height={300}
            />
          </Panel>
        </div>
      )}
    </>
  )
}
