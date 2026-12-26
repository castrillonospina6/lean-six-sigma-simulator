import { useMemo, useState } from 'react'
import { Send } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Slider, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { SortingBoard } from '../../components/SortingBoard'
import { BarChart, XYChart } from '../../engines/charts/Charts'
import { fmt, pct } from '../../lib/format'

const ITEMS = [
  { id: 'c1', text: 'Capacitación de operarios en el nuevo estándar de inyección', answer: 'P' },
  { id: 'c2', text: 'AMEF de diseño de la CX-300', answer: 'P' },
  { id: 'c3', text: 'Mantenimiento preventivo de moldes', answer: 'P' },
  { id: 'c4', text: 'Evaluación y desarrollo de proveedores de resina', answer: 'P' },
  { id: 'c5', text: 'Estudios de capacidad antes de liberar un proceso', answer: 'P' },
  { id: 'c6', text: 'Inspección de recibo de la resina', answer: 'E' },
  { id: 'c7', text: 'Inspección final al 100 % de las carcasas', answer: 'E' },
  { id: 'c8', text: 'Calibración de calibradores y micrómetros', answer: 'E' },
  { id: 'c9', text: 'Auditoría de producto en el almacén', answer: 'E' },
  { id: 'c10', text: 'Pruebas de laboratorio de primera pieza', answer: 'E' },
  { id: 'c11', text: 'Chatarra de piezas con rechupes', answer: 'FI' },
  { id: 'c12', text: 'Reproceso de rebabas en el área de terminado', answer: 'FI' },
  { id: 'c13', text: 'Tiempo de máquina perdido por lotes rechazados en planta', answer: 'FI' },
  { id: 'c14', text: 'Reinspección de lotes retenidos', answer: 'FI' },
  { id: 'c15', text: 'Análisis de falla de un lote rechazado por calidad en planta', answer: 'FI' },
  { id: 'c16', text: 'Devoluciones del cliente por carcasas fisuradas', answer: 'FE' },
  { id: 'c17', text: 'Garantías y reemplazos en campo', answer: 'FE' },
  { id: 'c18', text: 'Fletes urgentes para reponer un lote rechazado por el cliente', answer: 'FE' },
  { id: 'c19', text: 'Atención de reclamos del cliente', answer: 'FE' },
  { id: 'c20', text: 'Descuento concedido por entregar fuera de especificación', answer: 'FE' },
]
const CATS = [
  { id: 'P', label: 'Prevención', hint: 'evitar que ocurran defectos' },
  { id: 'E', label: 'Evaluación', hint: 'detectar defectos' },
  { id: 'FI', label: 'Falla interna', hint: 'defectos hallados antes de entregar' },
  { id: 'FE', label: 'Falla externa', hint: 'defectos que llegan al cliente' },
]

/* Modelo de costo de calidad (millones de $ por año) */
const VOL = 1_200_000
const D0 = 0.04
const KP = 0.015
const KA = 0.01
const C_INT = 0.002
const C_EXT = 0.05
const DMIN = 0.0005
function coq(P: number, A: number) {
  const d = DMIN + (D0 - DMIN) * Math.exp(-KP * P)
  const e = 1 - Math.exp(-KA * A)
  const defects = d * VOL
  const FI = defects * e * C_INT
  const FE = defects * (1 - e) * C_EXT
  return { P, A, FI, FE, total: P + A + FI + FE, d, e }
}
const OPT = (() => {
  let best = coq(0, 0)
  for (let P = 0; P <= 600; P += 5)
    for (let A = 0; A <= 300; A += 5) {
      const c = coq(P, A)
      if (c.total < best.total) best = c
    }
  return best
})()
const START = coq(40, 120)

export default function Coq() {
  const [tab, setTab] = useState<'clasif' | 'modelo'>('clasif')
  const [P, setP] = useState(40)
  const [A, setA] = useState(120)
  const [sortScore, setSortScore] = useState<number | null>(null)
  const [optScore, setOptScore] = useState<number | null>(null)
  const { submit } = useScore()
  const c = coq(P, A)
  const report = (a: number | null, b: number | null) => submit((a ?? 0) * 0.4 + (b ?? 0) * 0.6)
  const curve = useMemo(() => Array.from({ length: 61 }, (_, i) => coq(i * 10, A)), [A])

  return (
    <>
      <Theory>
        <h4>Costo de la calidad (modelo PAF)</h4>
        <ul>
          <li>
            <strong>Prevención:</strong> actividades para que el defecto no ocurra.
          </li>
          <li>
            <strong>Evaluación:</strong> medir e inspeccionar para detectar defectos.
          </li>
          <li>
            <strong>Falla interna:</strong> defectos encontrados antes de que el producto salga.
          </li>
          <li>
            <strong>Falla externa:</strong> defectos que encuentra el cliente.
          </li>
        </ul>
        <Formula>COQ = Prevención + Evaluación + Falla interna + Falla externa</Formula>
        <p>
          Regla 1-10-100: prevenir cuesta 1, corregir dentro de la planta 10 y corregir donde el cliente 100. Las fallas son el costo de la «mala calidad»; prevención y evaluación son la inversión
          para evitarlo.
        </p>
        <p>
          Modelo del reto: 1,2 millones de carcasas al año. Invertir en prevención baja la tasa de defectos; invertir en evaluación aumenta la fracción de defectos que se atrapa en la planta. Cada
          defecto atrapado cuesta {fmt(C_INT * 1e6, 0)} $; cada defecto que llega al cliente, {fmt(C_EXT * 1e6, 0)} $.
        </p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'clasif', label: `1. Clasificar costos${sortScore !== null ? ' ✓' : ''}` },
          { id: 'modelo', label: `2. Optimizar la inversión${optScore !== null ? ' ✓' : ''}` },
        ]}
      />
      {tab === 'clasif' && (
        <Panel title="Clasifica cada costo de Termoplásticos Andinos">
          <SortingBoard
            items={ITEMS}
            categories={CATS}
            columns={4}
            onScore={(s) => {
              setSortScore(s)
              report(s, optScore)
            }}
          />
        </Panel>
      )}
      {tab === 'modelo' && (
        <div className="side-layout">
          <div className="stack">
            <Panel title="Presupuesto anual de calidad">
              <Slider
                label="Prevención"
                value={P}
                min={0}
                max={600}
                step={5}
                unit=" M$"
                digits={0}
                onChange={(v) => {
                  setP(v)
                  setOptScore(null)
                }}
              />
              <Slider
                label="Evaluación"
                value={A}
                min={0}
                max={300}
                step={5}
                unit=" M$"
                digits={0}
                onChange={(v) => {
                  setA(v)
                  setOptScore(null)
                }}
              />
              <div className="kpis mt">
                <Kpi label="Tasa de defectos" value={pct(c.d, 2)} />
                <Kpi label="Defectos atrapados" value={pct(c.e, 0)} />
                <Kpi label="COQ total" value={`${fmt(c.total, 0)} M$`} tone={c.total <= OPT.total * 1.03 ? 'good' : c.total <= START.total ? 'warn' : 'bad'} sub={`hoy ${fmt(START.total, 0)} M$`} />
                <Kpi label="Fallas / COQ" value={pct((c.FI + c.FE) / c.total, 0)} />
              </div>
              <button
                className="btn mt"
                onClick={() => {
                  const s = Math.max(0, Math.min(100, ((START.total - c.total) / (START.total - OPT.total)) * 100))
                  setOptScore(s)
                  report(sortScore, s)
                }}
              >
                <Send size={16} /> Proponer presupuesto
              </button>
            </Panel>
            {optScore !== null && (
              <ScoreCard
                score={(sortScore ?? 0) * 0.4 + optScore * 0.6}
                detail={`COQ ${fmt(c.total, 0)} M$ vs. óptimo ${fmt(OPT.total, 0)} M$ (prevención ${fmt(OPT.P, 0)}, evaluación ${fmt(OPT.A, 0)}) · clasificación ${sortScore !== null ? Math.round(sortScore) : '—'}/100`}
              />
            )}
          </div>
          <div className="stack">
            <Panel>
              <BarChart
                title="Composición del costo de calidad (M$/año)"
                categories={['Situación actual', 'Tu propuesta']}
                series={[
                  { name: 'Prevención', color: 'var(--s1)', values: [START.P, c.P] },
                  { name: 'Evaluación', color: 'var(--s2)', values: [START.A, c.A] },
                  { name: 'Falla interna', color: 'var(--s3)', values: [START.FI, c.FI] },
                  { name: 'Falla externa', color: 'var(--s4)', values: [START.FE, c.FE] },
                ]}
                stacked
                yFormat={(v) => fmt(v, 0)}
                height={260}
              />
            </Panel>
            <Panel>
              <XYChart
                title={`Costos según la inversión en prevención (evaluación fija en ${A} M$)`}
                series={[
                  { name: 'Prevención + evaluación', color: 'var(--s1)', type: 'line', points: curve.map((k) => ({ x: k.P, y: k.P + k.A })) },
                  { name: 'Fallas (interna + externa)', color: 'var(--s4)', type: 'line', points: curve.map((k) => ({ x: k.P, y: k.FI + k.FE })) },
                  { name: 'COQ total', color: 'var(--ink)', type: 'line', width: 3, points: curve.map((k) => ({ x: k.P, y: k.total })) },
                ]}
                refs={[{ axis: 'x', value: P, label: 'tu prevención', color: 'var(--signal)' }]}
                xLabel="Prevención (M$/año)"
                yLabel="M$/año"
                xFormat={(v) => fmt(v, 0)}
                yFormat={(v) => fmt(v, 0)}
                height={280}
                zeroY
              />
            </Panel>
            <Feedback tone="info">
              Fíjate en cómo el óptimo combina mucha más prevención con menos evaluación que la situación actual: la inspección encuentra defectos, la prevención evita que existan.
            </Feedback>
          </div>
        </div>
      )}
    </>
  )
}
