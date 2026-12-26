import { useMemo, useState } from 'react'
import { FastForward, Pause, Play, RotateCcw } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Seg, Slider, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { LineSim, type LineCfg } from '../../engines/line/lineSim'
import { LineView, StatusLegend } from '../../engines/line/LineView'
import { useSimLoop } from '../../engines/line/useSimLoop'
import { XYChart } from '../../engines/charts/Charts'
import { fmt, pct } from '../../lib/format'

const STATIONS = [
  { name: 'Inyección', ct: { kind: 'normal' as const, mean: 40, sd: 6 }, mtbf: 3000, mttr: 240 },
  { name: 'Refilado', ct: { kind: 'normal' as const, mean: 35, sd: 5 } },
  { name: 'Ensamble', ct: { kind: 'normal' as const, mean: 50, sd: 8 } },
  { name: 'Empaque', ct: { kind: 'normal' as const, mean: 22, sd: 3 } },
]
const SHIFT = 28800 // s
const WIP_TARGET = 30
const SERVICE_TARGET = 0.95

export default function Kanban() {
  const [mode, setMode] = useState<'push' | 'pull'>('push')
  const [release, setRelease] = useState(42)
  const [cards, setCards] = useState(4)
  const [container, setContainer] = useState(2)
  const [demandMean, setDemandMean] = useState(58)
  const [demandCv, setDemandCv] = useState(0.3)
  const [speed, setSpeed] = useState(240)
  const [results, setResults] = useState<{ mode: string; label: string; wip: number; lead: number; service: number; th: number }[]>([])
  const [scored, setScored] = useState<number | null>(null)
  const { submit } = useScore()

  const cfg: LineCfg = useMemo(
    () => ({
      stations: STATIONS,
      mode,
      limits: mode === 'pull' ? STATIONS.map(() => cards * container) : STATIONS.map(() => Infinity),
      release: mode === 'push' ? { kind: 'normal', mean: release, sd: release * 0.1 } : null,
      demand: { kind: 'normal', mean: demandMean, sd: demandMean * demandCv },
      seed: 2024,
    }),
    [mode, release, cards, container, demandMean, demandCv],
  )
  const cfgKey = JSON.stringify(cfg)
  const [simState, setSimState] = useState(() => ({ key: cfgKey, sim: new LineSim(cfg) }))
  if (simState.key !== cfgKey) setSimState({ key: cfgKey, sim: new LineSim(cfg) })
  const sim = simState.sim
  const loop = useSimLoop((steps) => {
    for (let i = 0; i < steps && sim.t < SHIFT; i++) {
      sim.step(1)
      if (sim.t % 60 === 0) sim.history.push(sim.snapshot())
    }
    return sim.t >= SHIFT
  }, speed)

  const finish = () => {
    while (sim.t < SHIFT) {
      sim.step(1)
      if (sim.t % 60 === 0) sim.history.push(sim.snapshot())
    }
    loop.setRunning(false)
    loop.refresh()
  }
  const sum = sim.summary()
  const avgWip = sim.history.length ? sim.history.reduce((s, h) => s + h.wip, 0) / sim.history.length : 0
  const done = sim.t >= SHIFT
  const daily = 1 / demandMean
  const recCards = Math.ceil((daily * (50 + 40) * (1 + 0.2)) / container)

  const record = () => {
    const r = {
      mode,
      label: mode === 'push' ? `Push, liberar cada ${release} s` : `Pull, ${cards} tarjetas × ${container} pzs`,
      wip: avgWip,
      lead: sum.avgLead / 60,
      service: sum.serviceLevel,
      th: sum.throughput * 3600,
    }
    setResults([r, ...results].slice(0, 6))
    if (mode === 'pull') {
      const s = Math.min(1, sum.serviceLevel / SERVICE_TARGET) * 50 + (avgWip <= WIP_TARGET ? 50 : Math.max(0, 50 - (avgWip - WIP_TARGET) * 3))
      setScored(s)
      submit(s)
    } else setScored(null)
  }

  return (
    <>
      <Theory>
        <h4>Push vs. pull</h4>
        <p>
          En un sistema de empuje cada proceso produce según un programa, haya o no consumo aguas abajo: el inventario crece donde hay restricciones. En un sistema de jalón (pull) un proceso solo
          produce para reponer lo que el siguiente consumió; las tarjetas kanban limitan el inventario en proceso.
        </p>
        <Formula>N° de kanbans = D × L × (1 + α) / C</Formula>
        <p>D: demanda por unidad de tiempo; L: tiempo de reposición; α: factor de seguridad; C: piezas por contenedor.</p>
        <Formula>Ley de Little: WIP = rendimiento × tiempo de flujo</Formula>
        <h4>El reto</h4>
        <p>
          Configura el sistema pull para que el nivel de servicio al cliente sea al menos {SERVICE_TARGET * 100} % con un WIP promedio de {WIP_TARGET} piezas o menos en un turno de 8 horas. Compara
          contra el sistema push.
        </p>
      </Theory>
      <div className="side-layout">
        <div className="stack">
          <Panel title="Configuración">
            <div className="stack">
              <Seg
                value={mode}
                onChange={(v) => {
                  setMode(v)
                  loop.setRunning(false)
                }}
                options={[
                  { value: 'push', label: 'Empuje (push)' },
                  { value: 'pull', label: 'Jalón (kanban)' },
                ]}
              />
              {mode === 'push' ? (
                <Slider label="Liberar material cada" value={release} min={30} max={80} onChange={setRelease} unit="s" digits={0} />
              ) : (
                <>
                  <Slider label="Tarjetas por lazo" value={cards} min={1} max={15} onChange={setCards} digits={0} />
                  <Slider label="Piezas por contenedor" value={container} min={1} max={10} onChange={setContainer} digits={0} />
                  <p className="small muted" style={{ margin: 0 }}>
                    Límite por estación: {cards * container} piezas. Fórmula con L ≈ 90 s y α = 0,2: {recCards} tarjetas.
                  </p>
                </>
              )}
              <Slider label="Demanda: un pedido cada" value={demandMean} min={45} max={80} onChange={setDemandMean} unit="s" digits={0} />
              <Slider label="Variabilidad de la demanda (CV)" value={demandCv} min={0} max={0.8} step={0.05} onChange={setDemandCv} digits={2} />
              <Slider label="Velocidad de simulación" value={speed} min={30} max={1200} step={30} onChange={setSpeed} unit="s/s" digits={0} />
            </div>
          </Panel>
          <div className="row">
            <button className="btn" onClick={() => loop.setRunning(!loop.running)} disabled={done}>
              {loop.running ? <Pause size={16} /> : <Play size={16} />} {loop.running ? 'Pausar' : 'Correr turno'}
            </button>
            <button className="btn ghost" onClick={finish} disabled={done}>
              <FastForward size={16} /> Al final
            </button>
            <button
              className="btn ghost"
              onClick={() => {
                setSimState({ key: cfgKey, sim: new LineSim(cfg) })
                loop.setRunning(false)
                loop.refresh()
              }}
            >
              <RotateCcw size={16} /> Reiniciar
            </button>
          </div>
          {done && (
            <button className="btn signal" onClick={record}>
              Registrar resultado{mode === 'pull' ? ' y evaluar' : ''}
            </button>
          )}
          {scored !== null && <ScoreCard score={scored} detail={`Servicio ${pct(sum.serviceLevel, 0)} (meta ${SERVICE_TARGET * 100} %) · WIP ${fmt(avgWip, 1)} (meta ≤ ${WIP_TARGET})`} />}
        </div>
        <div className="stack">
          <LineView sim={sim} kanban />
          <StatusLegend />
          <div className="kpis">
            <Kpi label="Reloj" value={`${fmt(sim.t / 3600, 2)} h`} sub="de 8 h" />
            <Kpi label="WIP actual" value={sim.wip()} sub={`promedio ${fmt(avgWip, 1)}`} tone={avgWip <= WIP_TARGET ? 'good' : 'warn'} />
            <Kpi label="Lead time medio" value={`${fmt(sum.avgLead / 60, 1)} min`} />
            <Kpi label="Nivel de servicio" value={pct(sum.serviceLevel, 0)} tone={sum.serviceLevel >= SERVICE_TARGET ? 'good' : 'bad'} sub={`pedidos pendientes ${sum.backlog}`} />
            <Kpi label="Despachadas" value={sim.shipped} sub={`${fmt(sum.throughput * 3600, 1)} pzs/h`} />
          </div>
          <Panel>
            <XYChart
              title="Inventario en proceso y producto terminado durante el turno"
              series={[
                { name: 'WIP', color: 'var(--s1)', points: sim.history.map((h) => ({ x: h.t / 3600, y: h.wip })) },
                { name: 'Producto terminado', color: 'var(--s3)', points: sim.history.map((h) => ({ x: h.t / 3600, y: h.fg })) },
                { name: 'Pedidos pendientes', color: 'var(--s8)', points: sim.history.map((h) => ({ x: h.t / 3600, y: h.backlog })) },
              ]}
              xDomain={[0, 8]}
              xLabel="Hora del turno"
              yLabel="Piezas"
              height={240}
              yFormat={(v) => fmt(v, 0)}
              zeroY
            />
          </Panel>
          {results.length > 0 && (
            <Panel title="Comparación de corridas">
              <table className="table">
                <thead>
                  <tr>
                    <th>Configuración</th>
                    <th className="num">WIP medio</th>
                    <th className="num">Lead time (min)</th>
                    <th className="num">Servicio</th>
                    <th className="num">pzs/h</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r, i) => (
                    <tr key={i}>
                      <td>{r.label}</td>
                      <td className="num">{fmt(r.wip, 1)}</td>
                      <td className="num">{fmt(r.lead, 1)}</td>
                      <td className="num">{pct(r.service, 0)}</td>
                      <td className="num">{fmt(r.th, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Feedback tone="info">Con la misma demanda, el sistema push acumula inventario delante de ensamble (la restricción) y el lead time crece con él, como predice la ley de Little.</Feedback>
            </Panel>
          )}
        </div>
      </div>
    </>
  )
}
