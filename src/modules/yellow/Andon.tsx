import { useMemo, useState } from 'react'
import { Pause, Play, RotateCcw, AlertOctagon, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { Feedback, Kpi, Panel, ScoreCard, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { useSimLoop } from '../../engines/line/useSimLoop'
import { BarChart } from '../../engines/charts/Charts'
import { makeRng, pick, randomSeed } from '../../lib/random'
import { fmt } from '../../lib/format'

const STATIONS = ['Inyección 1', 'Inyección 2', 'Refilado', 'Ensamble A', 'Ensamble B', 'Empaque']
const RATE = 1 // piezas por minuto por estación (línea balanceada)
const SHIFT_MIN = 240
type Resp = 'calidad' | 'logistica' | 'mant' | 'seguridad' | 'lider'
const RESPONDERS: { id: Resp; label: string }[] = [
  { id: 'lider', label: 'Ir yo (líder de equipo)' },
  { id: 'calidad', label: 'Llamar a Calidad' },
  { id: 'logistica', label: 'Llamar a Logística' },
  { id: 'mant', label: 'Llamar a Mantenimiento' },
  { id: 'seguridad', label: 'Detener y llamar a Seguridad' },
]
const EVENT_TYPES: { kind: Resp; level: 'red' | 'yellow'; msgs: string[] }[] = [
  { kind: 'mant', level: 'red', msgs: ['La máquina se detuvo con alarma de presión hidráulica.', 'El robot extractor no responde.', 'Se rompió la banda transportadora.'] },
  { kind: 'calidad', level: 'yellow', msgs: ['Las piezas salen con rebaba en la línea de partición.', 'El color se ve distinto al patrón.', 'El calibrador marca espesor en el límite superior.'] },
  { kind: 'logistica', level: 'yellow', msgs: ['Quedan 10 minutos de tornillos M4.', 'No llegó el contenedor de cajas vacías.', 'Falta resina en la tolva para 15 minutos.'] },
  { kind: 'seguridad', level: 'red', msgs: ['Hay aceite en el piso del pasillo junto a la estación.', 'La guarda de la prensa está abierta.'] },
  { kind: 'lider', level: 'yellow', msgs: ['El operario nuevo no recuerda la secuencia de ensamble.', 'Necesito relevo para ir al baño.'] },
]

interface Ev {
  id: number
  station: number
  kind: Resp
  level: 'red' | 'yellow'
  msg: string
  start: number
  respondedAt?: number
  resolveAt?: number
  attempts: number
  correct?: boolean
  wrongUntil?: number
}

const freshState = () => ({ t: 0, events: [] as Ev[], produced: STATIONS.map(() => 0), hourly: [0, 0, 0, 0], downtime: STATIONS.map(() => 0) })

type AndonState = ReturnType<typeof freshState>

/** Avanza la línea `steps` décimas de minuto. Devuelve true al terminar el turno. */
function advance(s: AndonState, schedule: Omit<Ev, 'attempts'>[], steps: number) {
  for (let k = 0; k < steps && s.t < SHIFT_MIN; k++) {
    s.t += 0.1
    // nuevos eventos
    schedule.forEach((e) => {
      if (e.start <= s.t && !s.events.find((x) => x.id === e.id)) {
        if (!s.events.some((x) => x.station === e.station && !x.resolveAt)) s.events.push({ ...e, attempts: 0 })
      }
    })
    // escalamiento: amarillo sin atender 15 min pasa a rojo
    s.events.forEach((e) => {
      if (!e.respondedAt && e.level === 'yellow' && s.t - e.start > 15) e.level = 'red'
    })
    // producción
    STATIONS.forEach((_, i) => {
      const open = s.events.find((e) => e.station === i && !(e.resolveAt && e.resolveAt <= s.t))
      const factor = open ? (open.level === 'red' ? 0 : 0.5) : 1
      if (factor < 1) s.downtime[i] += 0.1 * (1 - factor)
      s.produced[i] += RATE * 0.1 * factor
    })
    const lineOut = Math.min(...s.produced)
    const h = Math.min(3, Math.floor(s.t / 60))
    s.hourly[h] = lineOut - s.hourly.slice(0, h).reduce((a, b) => a + b, 0)
  }
  return s.t >= SHIFT_MIN
}

export default function Andon() {
  const [seed, setSeed] = useState(randomSeed)
  const schedule = useMemo(() => {
    const rng = makeRng(seed)
    const out: Omit<Ev, 'attempts'>[] = []
    let t = 6
    let id = 1
    while (t < SHIFT_MIN - 15) {
      const ty = pick(rng, EVENT_TYPES)
      out.push({ id: id++, station: Math.floor(rng() * STATIONS.length), kind: ty.kind, level: ty.level, msg: pick(rng, ty.msgs), start: t })
      t += 10 + rng() * 18
    }
    return out
  }, [seed])
  const [s, setS] = useState(freshState)
  const [sel, setSel] = useState<number | null>(null)
  const [last, setLast] = useState<{ ok: boolean; text: string } | null>(null)
  const { submit } = useScore()
  const [submitted, setSubmitted] = useState(false)

  const loop = useSimLoop((steps) => advance(s, schedule, steps), 10)

  const finished = s.t >= SHIFT_MIN
  const active = (i: number) => s.events.find((e) => e.station === i && !(e.resolveAt && e.resolveAt <= s.t))
  const selEv = sel !== null ? active(sel) : undefined
  const handled = s.events.filter((e) => e.respondedAt !== undefined)
  const correctFirst = handled.filter((e) => e.correct && e.attempts === 1).length
  const respTimes = handled.map((e) => e.respondedAt! - e.start)
  const avgResp = respTimes.length ? respTimes.reduce((a, b) => a + b, 0) / respTimes.length : NaN
  const plan = RATE * SHIFT_MIN
  const actual = Math.min(...s.produced)
  const attainment = actual / plan
  const totalEvents = s.events.length
  const score = totalEvents ? (correctFirst / totalEvents) * 40 + Math.min(1, attainment / 0.9) * 30 + (Number.isFinite(avgResp) ? Math.max(0, Math.min(1, (15 - avgResp) / 12)) * 30 : 0) : 0

  if (finished && !submitted && totalEvents) {
    queueMicrotask(() => {
      setSubmitted(true)
      submit(score)
    })
  }

  const respond = (r: Resp) => {
    if (!selEv || selEv.resolveAt) return
    selEv.attempts++
    if (r === selEv.kind) {
      selEv.respondedAt = selEv.respondedAt ?? s.t
      selEv.correct = selEv.attempts === 1
      selEv.resolveAt = s.t + 4 + Math.random() * 6
      setLast({ ok: true, text: `Correcto: ${RESPONDERS.find((x) => x.id === r)!.label.toLowerCase()} atiende ${STATIONS[selEv.station]}.` })
    } else {
      selEv.respondedAt = selEv.respondedAt ?? s.t
      setLast({ ok: false, text: `Quien llegó no puede resolver “${selEv.msg}”. Se perdieron minutos; elige otro responsable.` })
    }
    loop.refresh()
  }

  const reset = () => {
    setS(freshState())
    setSeed(randomSeed())
    setSel(null)
    setLast(null)
    setSubmitted(false)
    loop.setRunning(false)
  }

  return (
    <>
      <Theory>
        <h4>Gestión visual y Andon</h4>
        <p>Andon es la señal (luz, sonido, tablero) con la que un operario avisa una anomalía. El objetivo es que el problema sea visible al instante y que la respuesta sea rápida y la correcta.</p>
        <ul>
          <li>
            <strong>Verde:</strong> operación normal.
          </li>
          <li>
            <strong>Amarillo:</strong> se necesita ayuda; la estación sigue a menor ritmo.
          </li>
          <li>
            <strong>Rojo:</strong> estación detenida (falla o riesgo de seguridad).
          </li>
        </ul>
        <h4>Tablero hora a hora</h4>
        <p>Compara el plan contra lo real cada hora y registra la causa de las brechas. Junto al Andon, convierte los problemas en acciones del día.</p>
        <h4>Cómo usar el simulador</h4>
        <p>
          Eres el líder de equipo durante un turno de 4 horas (1 segundo = 1 minuto). Haz clic en las estaciones que se encienden, lee el mensaje y envía al responsable correcto. Un amarillo
          desatendido 15 minutos se vuelve rojo.
        </p>
      </Theory>
      <div className="row mb">
        <button className="btn" onClick={() => loop.setRunning(!loop.running)} disabled={finished}>
          {loop.running ? <Pause size={16} /> : <Play size={16} />} {loop.running ? 'Pausar' : s.t === 0 ? 'Iniciar turno' : 'Continuar'}
        </button>
        <button className="btn ghost" onClick={reset}>
          <RotateCcw size={16} /> Nuevo turno
        </button>
        <span className="small muted num">
          Reloj {String(6 + Math.floor(s.t / 60)).padStart(2, '0')}:{String(Math.floor(s.t % 60)).padStart(2, '0')} · minuto {Math.floor(s.t)} de {SHIFT_MIN}
        </span>
      </div>
      <div className="side-layout wide" style={{ gridTemplateColumns: 'minmax(0,1fr) 360px' }}>
        <div className="stack">
          <div className="grid g3">
            {STATIONS.map((name, i) => {
              const ev = active(i)
              const color = ev ? (ev.resolveAt ? 'var(--action-soft)' : ev.level === 'red' ? 'var(--bad)' : 'var(--warn)') : 'var(--good)'
              const Icon = ev ? (ev.level === 'red' && !ev.resolveAt ? AlertOctagon : AlertTriangle) : CheckCircle2
              return (
                <button
                  key={name}
                  onClick={() => setSel(i)}
                  className="panel"
                  style={{ textAlign: 'left', cursor: 'pointer', borderWidth: sel === i ? 3 : 1, borderColor: sel === i ? 'var(--ink)' : 'var(--rule)', padding: 0, overflow: 'hidden' }}
                >
                  <div style={{ height: 14, background: color }} />
                  <div style={{ padding: '10px 14px' }}>
                    <div className="row between">
                      <strong>{name}</strong>
                      <Icon size={18} color={ev && !ev.resolveAt ? (ev.level === 'red' ? 'var(--bad)' : 'var(--warn-ink)') : 'var(--good-ink)'} />
                    </div>
                    <div className="small">{ev ? (ev.resolveAt ? 'En atención' : ev.level === 'red' ? 'Detenida' : 'Ayuda solicitada') : 'Normal'}</div>
                    <div className="small muted num">
                      {Math.floor(s.produced[i])} piezas · parada {fmt(s.downtime[i], 0)} min
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
          <Panel title="Tablero hora a hora (salida de la línea)">
            <BarChart
              categories={['06–07', '07–08', '08–09', '09–10']}
              series={[
                { name: 'Plan', color: 'var(--s7)', values: [60, 60, 60, 60] },
                { name: 'Real', color: 'var(--s1)', values: s.hourly.map((x) => Math.max(0, x)) },
              ]}
              height={220}
              yFormat={(v) => fmt(v, 0)}
            />
          </Panel>
        </div>
        <div className="stack">
          <Panel title={sel !== null ? STATIONS[sel] : 'Selecciona una estación'}>
            {selEv && !selEv.resolveAt ? (
              <>
                <div className="speech">
                  <div className="who">Operario</div>“{selEv.msg}”
                </div>
                <div className="option-list mt">
                  {RESPONDERS.map((r) => (
                    <button key={r.id} className="option" onClick={() => respond(r.id)} disabled={!loop.running}>
                      {r.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="muted">{sel === null ? 'Haz clic en una estación encendida.' : selEv?.resolveAt ? 'El responsable ya está atendiendo.' : 'Esta estación opera normal.'}</p>
            )}
          </Panel>
          {last && <Feedback tone={last.ok ? 'good' : 'bad'}>{last.text}</Feedback>}
          <div className="kpis" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <Kpi label="Cumplimiento del plan" value={`${fmt(attainment * 100 * (SHIFT_MIN / Math.max(1, s.t)), 0)} %`} sub="ritmo actual" />
            <Kpi label="Respuesta media" value={Number.isFinite(avgResp) ? `${fmt(avgResp, 1)} min` : '—'} tone={avgResp <= 3 ? 'good' : avgResp <= 8 ? 'warn' : 'bad'} />
            <Kpi label="Llamados" value={totalEvents} sub={`${correctFirst} bien atendidos al primer intento`} />
            <Kpi
              label="Parada total"
              value={`${fmt(
                s.downtime.reduce((a, b) => a + b, 0),
                0,
              )} min`}
            />
          </div>
          {finished && <ScoreCard score={score} detail={`Aciertos ${correctFirst}/${totalEvents} · cumplimiento ${fmt(attainment * 100, 0)} % · respuesta ${fmt(avgResp, 1)} min`} onRetry={reset} />}
        </div>
      </div>
    </>
  )
}
