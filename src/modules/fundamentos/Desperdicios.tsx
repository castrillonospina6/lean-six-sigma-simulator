import { useEffect, useMemo, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { Feedback, Panel, ScoreCard, Theory } from '../../components/ui'
import { useScore } from '../../components/score'

type W = 'T' | 'I' | 'M' | 'E' | 'S' | 'P' | 'D' | 'H' | 'MURI' | 'MURA'
const CATS: { id: W; label: string; hint: string }[] = [
  { id: 'T', label: 'Transporte', hint: 'Mover material sin agregar valor' },
  { id: 'I', label: 'Inventario', hint: 'Material acumulado más allá de lo necesario' },
  { id: 'M', label: 'Movimiento', hint: 'Desplazamientos innecesarios de personas' },
  { id: 'E', label: 'Espera', hint: 'Personas o material detenidos' },
  { id: 'S', label: 'Sobreproducción', hint: 'Producir más o antes de lo pedido' },
  { id: 'P', label: 'Sobreprocesamiento', hint: 'Hacer más de lo que el cliente valora' },
  { id: 'D', label: 'Defectos', hint: 'Reprocesos, desechos, correcciones' },
  { id: 'H', label: 'Talento no aprovechado', hint: 'Ideas y habilidades desperdiciadas' },
  { id: 'MURI', label: 'Muri (sobrecarga)', hint: 'Exigir más allá de la capacidad' },
  { id: 'MURA', label: 'Mura (desnivel)', hint: 'Variación e irregularidad del flujo' },
]

const EVENTS: { id: string; x: number; y: number; text: string; answer: W; why: string }[] = [
  {
    id: 'a',
    x: 150,
    y: 120,
    text: 'Se inyectan 3.000 carcasas grises aunque el pedido es de 1.500, “para aprovechar que el molde está montado”.',
    answer: 'S',
    why: 'Producir más de lo pedido es sobreproducción: el peor desperdicio porque genera todos los demás.',
  },
  {
    id: 'b',
    x: 330,
    y: 300,
    text: 'Un montacargas lleva las piezas a la bodega del fondo y dos horas después las regresa a ensamble.',
    answer: 'T',
    why: 'Mover el material ida y vuelta no lo transforma: es transporte.',
  },
  {
    id: 'c',
    x: 420,
    y: 150,
    text: 'Frente a ensamble hay 1.200 carcasas apiladas: cuatro días de cobertura.',
    answer: 'I',
    why: 'Material acumulado entre procesos esconde problemas y alarga el lead time: inventario.',
  },
  { id: 'd', x: 560, y: 210, text: 'La operaria camina 12 metros hasta el estante de tornillos en cada ciclo.', answer: 'M', why: 'El desplazamiento de la persona sin agregar valor es movimiento.' },
  { id: 'e', x: 520, y: 110, text: 'Ensamble está parado: la inyectora 3 lleva 95 minutos en cambio de molde.', answer: 'E', why: 'Personas detenidas esperando material es espera.' },
  { id: 'f', x: 250, y: 200, text: 'Se pule la cara interna de la carcasa, que el cliente nunca ve.', answer: 'P', why: 'Trabajo que el cliente no valora ni paga es sobreprocesamiento.' },
  { id: 'g', x: 700, y: 140, text: '40 piezas con rebaba se reprocesan con cuchilla antes de empacar.', answer: 'D', why: 'Reproceso por fallas de calidad es desperdicio por defectos.' },
  {
    id: 'h',
    x: 790,
    y: 300,
    text: 'Un técnico propuso cómo eliminar la rebaba hace meses; nunca lo invitaron a los eventos kaizen.',
    answer: 'H',
    why: 'No usar las ideas de la gente es talento no aprovechado (el 8.º desperdicio).',
  },
  {
    id: 'i',
    x: 630,
    y: 320,
    text: 'Por la sobrecarga de la línea, un operario levanta cajas de 25 kg por encima del hombro todo el turno.',
    answer: 'MURI',
    why: 'Exigir a personas o equipos más allá de su capacidad razonable es Muri.',
  },
  {
    id: 'j',
    x: 110,
    y: 300,
    text: 'El lunes se programan 600 piezas y el viernes 1.400: picos de horas extra y días con gente ociosa.',
    answer: 'MURA',
    why: 'La irregularidad del programa es Mura; se ataca con Heijunka (nivelación).',
  },
  {
    id: 'k',
    x: 760,
    y: 210,
    text: 'Dos inspectores revisan las mismas piezas porque hay dos formatos de inspección distintos.',
    answer: 'P',
    why: 'Inspeccionar dos veces lo mismo es procesamiento de más.',
  },
  {
    id: 'l',
    x: 850,
    y: 120,
    text: 'Los lotes terminados esperan 2 horas la firma del supervisor para poder despacharse.',
    answer: 'E',
    why: 'El material detenido esperando una aprobación es espera.',
  },
]

const APPEAR = 6 // s entre eventos
const LIFE = 16 // s visible

export default function Desperdicios() {
  const [t, setT] = useState(0)
  const [playing, setRunning] = useState(false)
  const [answers, setAnswers] = useState<Record<string, W>>({})
  const [sel, setSel] = useState<string | null>(null)
  const [last, setLast] = useState<{ ok: boolean; why: string } | null>(null)
  const { submit } = useScore()
  const end = (EVENTS.length - 1) * APPEAR + LIFE
  const finished = t >= end
  const running = playing && !finished

  useEffect(() => {
    if (!running || finished) return
    const id = setInterval(() => setT((x) => x + 0.25), 250)
    return () => clearInterval(id)
  }, [running, finished])

  const visible = EVENTS.filter((e, i) => t >= i * APPEAR && t < i * APPEAR + LIFE && !answers[e.id])
  const correct = EVENTS.filter((e) => answers[e.id] === e.answer).length
  const score = (correct / EVENTS.length) * 100

  useEffect(() => {
    if (finished) submit(score)
  }, [finished, score, submit])

  const selEv = EVENTS.find((e) => e.id === sel)
  const missed = useMemo(() => EVENTS.filter((e, i) => !answers[e.id] && t >= i * APPEAR + LIFE).length, [answers, t])

  const reset = () => {
    setT(0)
    setAnswers({})
    setSel(null)
    setLast(null)
    setRunning(false)
  }

  return (
    <>
      <Theory>
        <h4>Muda, Muri y Mura</h4>
        <p>
          <strong>Muda</strong> es toda actividad que consume recursos sin agregar valor. <strong>Muri</strong> es sobrecarga de personas o equipos. <strong>Mura</strong> es irregularidad del flujo.
          Mura provoca Muri y ambos generan Muda.
        </p>
        <h4>Los 8 desperdicios (TIMWOODS)</h4>
        <ul>
          {CATS.slice(0, 8).map((c) => (
            <li key={c.id}>
              <strong>{c.label}:</strong> {c.hint.toLowerCase()}.
            </li>
          ))}
        </ul>
        <h4>Cómo usar el simulador</h4>
        <p>
          Pulsa “Iniciar recorrido”. En la planta aparecen señales amarillas durante {LIFE} segundos. Haz clic en cada una, lee lo que ocurre y clasifica el desperdicio. Una señal que desaparece sin
          clasificar cuenta como error.
        </p>
      </Theory>

      <div className="side-layout wide" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px' }}>
        <div className="stack">
          <div className="row">
            <button className="btn" onClick={() => setRunning(!running)} disabled={finished}>
              {running ? <Pause size={16} /> : <Play size={16} />} {running ? 'Pausar' : t === 0 ? 'Iniciar recorrido' : 'Continuar'}
            </button>
            <button className="btn ghost" onClick={reset}>
              <RotateCcw size={16} /> Reiniciar
            </button>
            <span className="small muted num">
              Tiempo {Math.floor(t)} s de {end} s · clasificados {Object.keys(answers).length} · perdidos {missed}
            </span>
          </div>
          <div className="canvas" style={{ position: 'relative' }}>
            <svg viewBox="0 0 940 400" width="100%" role="img" aria-label="Planta de inyección y ensamble">
              <style>{`.belt-move{animation:beltmove 3s linear infinite}@keyframes beltmove{from{transform:translateX(0)}to{transform:translateX(60px)}}.paused .belt-move{animation-play-state:paused}.pulse{animation:pulse 1.2s ease-in-out infinite;transform-box:fill-box;transform-origin:center}@keyframes pulse{50%{transform:scale(1.25)}}`}</style>
              {[
                { x: 30, w: 230, label: 'Inyección' },
                { x: 280, w: 180, label: 'Almacén intermedio' },
                { x: 480, w: 180, label: 'Ensamble' },
                { x: 680, w: 120, label: 'Inspección' },
                { x: 820, w: 100, label: 'Despacho' },
              ].map((z) => (
                <g key={z.label}>
                  <rect x={z.x} y={30} width={z.w} height={340} fill="#fff" stroke="var(--rule)" rx={6} />
                  <text x={z.x + 10} y={52} fontSize={13} fontWeight={700}>
                    {z.label}
                  </text>
                </g>
              ))}
              {[60, 150].map((x) => (
                <g key={x}>
                  <rect x={x} y={80} width={70} height={60} fill="var(--paper-2)" stroke="var(--ink)" />
                  <text x={x + 35} y={115} textAnchor="middle" fontSize={11}>
                    Inyectora
                  </text>
                </g>
              ))}
              {Array.from({ length: 6 }).map((_, i) => (
                <rect key={i} x={300 + (i % 3) * 30} y={130 + Math.floor(i / 3) * 28} width={26} height={24} fill="#e8d9b5" stroke="#b49b62" />
              ))}
              <rect x={480} y={240} width={440} height={16} fill="var(--paper-2)" stroke="var(--ink-3)" />
              <g className={running ? '' : 'paused'}>
                <g className="belt-move">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <rect key={i} x={460 + i * 60} y={230} width={22} height={12} fill="var(--s1)" rx={2} />
                  ))}
                </g>
              </g>
              <rect x={500} y={160} width={120} height={50} fill="var(--paper-2)" stroke="var(--ink)" />
              <text x={560} y={190} textAnchor="middle" fontSize={11}>
                Mesa de ensamble
              </text>
              <circle cx={560} cy={145} r={9} fill="var(--ink)" />
              {visible.map((e) => (
                <g
                  key={e.id}
                  onClick={() => setSel(e.id)}
                  style={{ cursor: 'pointer' }}
                  role="button"
                  aria-label="Señal de posible desperdicio"
                  tabIndex={0}
                  onKeyDown={(k) => k.key === 'Enter' && setSel(e.id)}
                >
                  <circle className="pulse" cx={e.x} cy={e.y} r={17} fill="var(--signal)" stroke="var(--ink)" strokeWidth={2.5} />
                  <text x={e.x} y={e.y} dy="0.35em" textAnchor="middle" fontWeight={800} fontSize={16} pointerEvents="none">
                    !
                  </text>
                </g>
              ))}
            </svg>
          </div>
          {finished && (
            <>
              <ScoreCard score={score} detail={`${correct} de ${EVENTS.length} desperdicios bien clasificados.`} onRetry={reset} />
              <Panel title="Revisión del recorrido">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Situación</th>
                      <th>Tu respuesta</th>
                      <th>Correcta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {EVENTS.map((e) => (
                      <tr key={e.id} className={answers[e.id] === e.answer ? 'ok' : 'crit'}>
                        <td>{e.text}</td>
                        <td>{answers[e.id] ? CATS.find((c) => c.id === answers[e.id])!.label : 'No clasificado'}</td>
                        <td>{CATS.find((c) => c.id === e.answer)!.label}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
            </>
          )}
        </div>
        <div className="stack">
          <Panel title="Clasificar la señal">
            {selEv && !answers[selEv.id] ? (
              <>
                <p>{selEv.text}</p>
                <div className="grid g2" style={{ gap: 6 }}>
                  {CATS.map((c) => (
                    <button
                      key={c.id}
                      className="btn ghost sm"
                      title={c.hint}
                      onClick={() => {
                        setAnswers((a) => ({ ...a, [selEv.id]: c.id }))
                        setLast({ ok: c.id === selEv.answer, why: selEv.why })
                        setSel(null)
                      }}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="muted">Haz clic en una señal amarilla de la planta para ver qué está pasando.</p>
            )}
          </Panel>
          {last && <Feedback tone={last.ok ? 'good' : 'bad'}>{(last.ok ? 'Correcto. ' : 'No es así. ') + last.why}</Feedback>}
        </div>
      </div>
    </>
  )
}
