import { useState } from 'react'
import { Feedback, Formula, Kpi, NumField, Panel, ScoreCard, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { VsmEditor, VsmMap } from './vsm'
import { CASE, vsmMetrics, type VsmData } from './vsmModel'
import { useSaved } from '../../store/progress'
import { fmt } from '../../lib/format'

const BLANK: VsmData = {
  ...CASE,
  demandMonth: 0,
  availPerDay: 0,
  processes: [{ id: 'p1', name: 'Proceso 1', ct: 0, co: 0, uptime: 100, ops: 1, kind: 'push' }],
  inventory: [0, 0],
}

function compareMap(user: VsmData) {
  let ok = 0
  let total = 0
  const chk = (a: number, b: number) => {
    total++
    if (Math.abs(a - b) <= Math.max(0.5, Math.abs(b) * 0.02)) ok++
  }
  chk(user.demandMonth, CASE.demandMonth)
  chk(user.availPerDay, CASE.availPerDay)
  chk(user.daysMonth, CASE.daysMonth)
  CASE.processes.forEach((p, i) => {
    const u = user.processes[i]
    total++
    if (u && u.name.trim().toLowerCase().startsWith(p.name.toLowerCase().slice(0, 5))) ok++
    chk(u?.ct ?? -1, p.ct)
    chk(u?.co ?? -1, p.co)
    chk(u?.uptime ?? -1, p.uptime)
    chk(u?.ops ?? -1, p.ops)
  })
  CASE.inventory.forEach((q, i) => chk(user.inventory[i] ?? -1, q))
  if (user.processes.length !== CASE.processes.length) total += Math.abs(user.processes.length - CASE.processes.length)
  return (ok / total) * 100
}

export default function VsmActual() {
  const [tab, setTab] = useState<'datos' | 'mapa' | 'analisis' | 'libre'>('datos')
  const [map, setMap] = useSaved<VsmData>('vsm-actual:map', BLANK)
  const [free, setFree] = useSaved<VsmData>('vsm-actual:free', CASE)
  const [ans, setAns] = useState({ takt: NaN, lead: NaN, pce: NaN, bottleneck: '' })
  const [checked, setChecked] = useState(false)
  const { submit } = useScore()
  const key = vsmMetrics(CASE)
  const mapScore = compareMap(map)
  const near = (a: number, b: number, tol: number) => Number.isFinite(a) && Math.abs(a - b) <= tol
  const qScore = ((near(ans.takt, key.takt, 1) ? 1 : 0) + (near(ans.lead, key.leadDays, 0.3) ? 1 : 0) + (near(ans.pce, key.pce * 100, 0.01) ? 1 : 0) + (ans.bottleneck === 'Ensamble' ? 1 : 0)) * 25
  const total = mapScore * 0.5 + qScore * 0.5

  return (
    <>
      <Theory>
        <h4>Mapa de flujo de valor (VSM)</h4>
        <p>
          Dibuja en una página cómo fluyen el material y la información desde el proveedor hasta el cliente para una familia de productos. Muestra dónde se acumula inventario y cuánto del tiempo total
          agrega valor.
        </p>
        <Formula>Takt = tiempo disponible por día / demanda diaria</Formula>
        <Formula>Días de inventario = piezas / demanda diaria</Formula>
        <Formula>Lead time = Σ días de inventario ; % VA = Σ C/T / (lead time × tiempo disponible/día)</Formula>
        <h4>Íconos</h4>
        <ul>
          <li>Fábrica: proveedor y cliente. Camión: frecuencia de entregas.</li>
          <li>Caja de proceso con caja de datos (C/T, C/O, uptime, operarios).</li>
          <li>Triángulo “I”: inventario. Flecha rayada: empuje (push).</li>
          <li>Escalera de tiempos: días de espera arriba, segundos de valor agregado abajo.</li>
        </ul>
        <h4>Cómo usar el simulador</h4>
        <p>Lee la hoja de recolección, construye el mapa ingresando los datos (el dibujo se actualiza solo) y responde el análisis. La pestaña libre sirve para mapear tu propio proceso.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'datos', label: '1. Hoja de recolección' },
          { id: 'mapa', label: '2. Construir el mapa' },
          { id: 'analisis', label: '3. Análisis' },
          { id: 'libre', label: 'Mapa libre' },
        ]}
      />
      {tab === 'datos' && (
        <div className="grid g2">
          <Panel title="Recorrido por la planta — carcasa CX-200">
            <ul style={{ margin: 0, paddingLeft: 18 }} className="stack">
              <li>El cliente pide 18.400 carcasas al mes y recibe un despacho diario. Se trabajan 20 días al mes, dos turnos de 8 h con 30 min de descanso cada uno (54.000 s disponibles por día).</li>
              <li>Resinas del Pacífico entrega resina semanalmente. Hay resina para 4.600 piezas en bodega.</li>
              <li>Inyección: C/T 42 s, cambio de molde 95 min, uptime 85 %, 1 operario. Después hay 2.760 piezas esperando.</li>
              <li>Refilado: C/T 35 s, sin cambio, uptime 100 %, 1 operario. Después hay 1.840 piezas.</li>
              <li>Ensamble: C/T 62 s, cambio 10 min, uptime 95 %, 2 operarios. Después hay 920 piezas.</li>
              <li>Inspección: C/T 28 s, sin cambio, uptime 100 %, 1 operario. Después hay 460 piezas.</li>
              <li>Empaque: C/T 20 s, cambio 5 min, uptime 100 %, 1 operario. En producto terminado hay 3.680 piezas.</li>
              <li>Control de producción corre MRP y envía un programa semanal a cada proceso, que empuja su producción al siguiente.</li>
            </ul>
          </Panel>
          <Panel title="Qué observar">
            <p className="muted">
              Fíjate en la relación entre cada C/T y el takt, en dónde se acumula más inventario y en qué tan pequeño es el tiempo de valor agregado frente al lead time total. Esa brecha es la
              oportunidad que atacará el mapa de estado futuro.
            </p>
          </Panel>
        </div>
      )}
      {tab === 'mapa' && (
        <div className="stack">
          <VsmEditor d={map} onChange={setMap} />
          <VsmMap d={map} title="Estado actual — carcasa CX-200" />
          <p className="small muted">Exactitud de tu mapa frente a la hoja de recolección: {Math.round(mapScore)} %</p>
        </div>
      )}
      {tab === 'analisis' && (
        <div className="grid g2">
          <Panel title="Responde con base en tu mapa">
            <div className="stack">
              <NumField label="Takt time" suffix="s" value={ans.takt} onChange={(v) => setAns({ ...ans, takt: v })} />
              <NumField label="Lead time total" suffix="días" value={ans.lead} onChange={(v) => setAns({ ...ans, lead: v })} />
              <NumField label="% de valor agregado" suffix="%" value={ans.pce} onChange={(v) => setAns({ ...ans, pce: v })} hint="Con tres decimales, por ejemplo 0,022" />
              <label className="field">
                <span>¿Qué proceso no puede cumplir el takt?</span>
                <select value={ans.bottleneck} onChange={(e) => setAns({ ...ans, bottleneck: e.target.value })}>
                  <option value="">Elegir…</option>
                  {CASE.processes.map((p) => (
                    <option key={p.id}>{p.name}</option>
                  ))}
                </select>
              </label>
              <button
                className="btn"
                onClick={() => {
                  setChecked(true)
                  submit(total)
                }}
              >
                Evaluar mapa y análisis
              </button>
            </div>
          </Panel>
          <div className="stack">
            {checked && (
              <>
                <ScoreCard score={total} detail={`Mapa ${Math.round(mapScore)}/100 · análisis ${qScore}/100`} />
                <div className="kpis">
                  <Kpi label="Takt" value={`${fmt(key.takt, 1)} s`} />
                  <Kpi label="Lead time" value={`${fmt(key.leadDays, 1)} d`} />
                  <Kpi label="% VA" value={`${fmt(key.pce * 100, 3)} %`} />
                  <Kpi label="Sobre el takt" value={key.overTakt.map((p) => p.name).join(', ')} tone="bad" />
                </div>
                <Feedback tone="info">
                  La pieza pasa {fmt(key.leadDays, 1)} días en planta para recibir {key.va} segundos de trabajo. Ensamble (62 s) supera el takt de {fmt(key.takt, 1)} s: hoy se compensa con horas extra
                  e inventario.
                </Feedback>
              </>
            )}
          </div>
        </div>
      )}
      {tab === 'libre' && (
        <div className="stack">
          <VsmEditor d={free} onChange={setFree} />
          <VsmMap d={free} title="Mi mapa de flujo de valor" />
        </div>
      )}
    </>
  )
}
