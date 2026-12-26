import { useMemo, useState } from 'react'
import { Shuffle } from 'lucide-react'
import { Formula, Panel, Quiz, ScoreCard, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { OrderList } from '../../components/OrderList'
import { makeRng, randomSeed, shuffle } from '../../lib/random'

const EVENTS = [
  { id: 'e1', year: 1799, title: 'Piezas intercambiables', who: 'Eli Whitney', text: 'Fabricación de mosquetes con piezas estandarizadas: base de la producción en serie.' },
  { id: 'e2', year: 1911, title: 'Administración científica', who: 'Frederick W. Taylor', text: 'Estudio de tiempos, métodos estándar y separación entre planear y ejecutar.' },
  { id: 'e3', year: 1913, title: 'Línea de ensamble móvil', who: 'Henry Ford', text: 'El Modelo T baja de 12 a 1,5 horas de ensamble. Flujo continuo, pero sin variedad.' },
  { id: 'e4', year: 1924, title: 'Gráfico de control', who: 'Walter Shewhart', text: 'En Bell Labs separa variación por causas comunes y especiales: nace el control estadístico.' },
  { id: 'e5', year: 1926, title: 'Telar automático tipo G', who: 'Sakichi Toyoda', text: 'El telar se detiene solo al romperse un hilo: origen de Jidoka (automatización con toque humano).' },
  { id: 'e6', year: 1950, title: 'Deming en Japón', who: 'W. Edwards Deming', text: 'Enseña control estadístico y el ciclo PDCA a la industria japonesa.' },
  { id: 'e7', year: 1953, title: 'Kanban en Toyota', who: 'Taiichi Ohno', text: 'Se introduce el sistema de supermercado y tarjetas kanban en el taller de maquinado.' },
  { id: 'e8', year: 1969, title: 'SMED', who: 'Shigeo Shingo', text: 'Un cambio de troquel de 4 horas baja a 3 minutos separando actividades internas y externas.' },
  { id: 'e9', year: 1978, title: 'Libro del Sistema de Producción Toyota', who: 'Taiichi Ohno', text: 'Ohno publica la descripción del TPS: JIT y Jidoka como pilares.' },
  { id: 'e10', year: 1986, title: 'Six Sigma en Motorola', who: 'Bill Smith', text: 'Meta de 3,4 defectos por millón de oportunidades y método de mejora basado en datos.' },
  { id: 'e11', year: 1990, title: '“La máquina que cambió el mundo”', who: 'Womack, Jones y Roos (MIT)', text: 'El estudio del IMVP populariza el término “Lean production”.' },
  { id: 'e12', year: 1995, title: 'Six Sigma en GE', who: 'Jack Welch', text: 'GE despliega Six Sigma en toda la corporación y lo liga a la compensación de líderes.' },
  { id: 'e13', year: 1996, title: '“Lean Thinking”', who: 'Womack y Jones', text: 'Formulan los 5 principios: valor, flujo de valor, flujo, pull y perfección.' },
  { id: 'e14', year: 2002, title: 'Lean Six Sigma', who: 'Michael George', text: 'Se integra la velocidad de Lean con la reducción de variación de Six Sigma.' },
  { id: 'e15', year: 2011, title: 'Industria 4.0', who: 'Feria de Hannover', text: 'Digitalización, sensores e IoT se suman a la mejora continua en planta.' },
]

const QUIZ = [
  {
    q: '¿Cuáles son los dos pilares de la “casa” del TPS?',
    options: ['Kaizen y 5S', 'Just-in-Time y Jidoka', 'Six Sigma y DMAIC', 'Heijunka y Kanban'],
    answer: 1,
    why: 'JIT (producir lo que se necesita, cuando se necesita) y Jidoka (detenerse ante una anomalía) sostienen el techo de calidad, costo y entrega.',
  },
  {
    q: 'Según “Lean Thinking”, ¿cuál es el primer principio?',
    options: ['Crear flujo', 'Establecer pull', 'Definir el valor desde la perspectiva del cliente', 'Buscar la perfección'],
    answer: 2,
    why: 'Todo parte de lo que el cliente está dispuesto a pagar; lo demás es desperdicio.',
  },
  {
    q: 'Un proceso “Six Sigma” de largo plazo produce aproximadamente…',
    options: ['3,4 DPMO', '66.807 DPMO', '0 defectos', '1 % de defectos'],
    answer: 0,
    why: 'Con el desplazamiento de 1,5σ, 6σ equivale a 3,4 defectos por millón de oportunidades.',
  },
  {
    q: '¿Qué aporta Jidoka?',
    options: ['Producir en lotes grandes', 'Detener el proceso ante una anomalía para no pasar defectos', 'Reducir el inventario de seguridad', 'Medir tiempos estándar'],
    answer: 1,
    why: 'La máquina o el operario se detiene ante el problema; así el defecto se hace visible y se corrige en su origen.',
  },
  {
    q: '¿En qué se diferencia el foco de Lean y el de Six Sigma?',
    options: [
      'Lean reduce variación; Six Sigma reduce desperdicio',
      'Lean reduce desperdicio y tiempo de flujo; Six Sigma reduce variación y defectos',
      'Son exactamente lo mismo',
      'Lean solo aplica a servicios',
    ],
    answer: 1,
    why: 'Lean ataca el flujo y el desperdicio; Six Sigma, la variación con datos. Lean Six Sigma combina ambos.',
  },
]

function TpsHouse() {
  return (
    <svg viewBox="0 0 520 330" width="100%" style={{ maxWidth: 560 }} role="img" aria-label="Casa del Sistema de Producción Toyota">
      <path d="M260,10 L500,95 L20,95 Z" fill="var(--ink)" />
      <text x={260} y={58} textAnchor="middle" fill="#fff" fontWeight={700} fontSize={14}>
        Mejor calidad · menor costo · menor lead time
      </text>
      <text x={260} y={78} textAnchor="middle" fill="#c8d3e6" fontSize={12}>
        Seguridad y moral del personal
      </text>
      <rect x={40} y={100} width={120} height={150} fill="#fff" stroke="var(--ink)" strokeWidth={1.5} />
      <text x={100} y={124} textAnchor="middle" fontWeight={750} fontSize={14}>
        Just-in-Time
      </text>
      {['Takt time', 'Flujo continuo', 'Sistema pull', 'Cambio rápido'].map((t, i) => (
        <text key={t} x={100} y={150 + i * 22} textAnchor="middle" fontSize={12} fill="var(--ink-2)">
          {t}
        </text>
      ))}
      <rect x={360} y={100} width={120} height={150} fill="#fff" stroke="var(--ink)" strokeWidth={1.5} />
      <text x={420} y={124} textAnchor="middle" fontWeight={750} fontSize={14}>
        Jidoka
      </text>
      {['Paro ante anomalía', 'Andon', 'Poka-yoke', 'Separar hombre-máquina'].map((t, i) => (
        <text key={t} x={420} y={150 + i * 22} textAnchor="middle" fontSize={12} fill="var(--ink-2)">
          {t}
        </text>
      ))}
      <rect x={170} y={100} width={180} height={150} fill="var(--paper)" stroke="var(--rule)" />
      <text x={260} y={150} textAnchor="middle" fontWeight={700} fontSize={13}>
        Personas y trabajo en equipo
      </text>
      <text x={260} y={172} textAnchor="middle" fontSize={12} fill="var(--ink-2)">
        Mejora continua (kaizen)
      </text>
      <text x={260} y={192} textAnchor="middle" fontSize={12} fill="var(--ink-2)">
        Reducción de desperdicio
      </text>
      <rect x={20} y={256} width={480} height={30} fill="var(--signal)" stroke="var(--ink)" strokeWidth={1.5} />
      <text x={260} y={276} textAnchor="middle" fontWeight={700} fontSize={13}>
        Heijunka (nivelación) · trabajo estandarizado · kaizen
      </text>
      <rect x={20} y={290} width={480} height={30} fill="#fff" stroke="var(--ink)" strokeWidth={1.5} />
      <text x={260} y={310} textAnchor="middle" fontWeight={700} fontSize={13}>
        Estabilidad: 5S, TPM, gestión visual
      </text>
    </svg>
  )
}

export default function HistoriaLean() {
  const [tab, setTab] = useState<'linea' | 'casa' | 'reto'>('linea')
  const [sel, setSel] = useState(EVENTS[2].id)
  const [seed, setSeed] = useState(randomSeed)
  const challenge = useMemo(() => shuffle(makeRng(seed), EVENTS).slice(0, 8), [seed])
  const [order, setOrder] = useState(challenge)
  const [checked, setChecked] = useState(false)
  const { submit } = useScore()
  const sorted = [...order].sort((a, b) => a.year - b.year)
  // puntaje por pares concordantes (tau de Kendall normalizado)
  let conc = 0
  let pairs = 0
  for (let i = 0; i < order.length; i++)
    for (let j = i + 1; j < order.length; j++) {
      pairs++
      if (order[i].year <= order[j].year) conc++
    }
  const score = (conc / pairs) * 100
  const ev = EVENTS.find((e) => e.id === sel)!

  return (
    <>
      <Theory>
        <h4>Por qué importa la historia</h4>
        <p>
          Lean y Six Sigma no son modas: resuelven problemas que la producción en masa dejó abiertos (variedad, inventario, defectos). Entender su origen ayuda a aplicar los principios y no solo las
          herramientas.
        </p>
        <h4>Los 5 principios Lean (Womack y Jones)</h4>
        <ul>
          <li>Valor definido por el cliente</li>
          <li>Mapear el flujo de valor</li>
          <li>Crear flujo continuo</li>
          <li>Producir con sistema pull</li>
          <li>Buscar la perfección</li>
        </ul>
        <h4>Six Sigma en una línea</h4>
        <Formula>6σ de corto plazo − 1,5σ de desplazamiento = 4,5σ de largo plazo ≈ 3,4 DPMO</Formula>
        <h4>Cómo usar este módulo</h4>
        <p>Explora la línea de tiempo, revisa la casa TPS y luego ordena los hitos en el reto. El puntaje mide cuántos pares quedaron en el orden correcto.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'linea', label: 'Línea de tiempo' },
          { id: 'casa', label: 'Casa TPS y cuestionario' },
          { id: 'reto', label: 'Reto: ordena los hitos' },
        ]}
      />
      {tab === 'linea' && (
        <div className="stack">
          <div className="canvas scroll-x" style={{ padding: '18px 12px' }}>
            <div style={{ display: 'flex', gap: 0, minWidth: 1100, position: 'relative' }}>
              <div style={{ position: 'absolute', left: 0, right: 0, top: 34, height: 3, background: 'var(--ink)' }} />
              {EVENTS.map((e) => (
                <button
                  key={e.id}
                  onClick={() => setSel(e.id)}
                  style={{ flex: 1, background: 'none', border: 0, cursor: 'pointer', padding: '0 2px', textAlign: 'center' }}
                  aria-pressed={sel === e.id}
                >
                  <div className="num" style={{ fontWeight: 750, fontSize: 13 }}>
                    {e.year}
                  </div>
                  <div style={{ width: 16, height: 16, borderRadius: 8, margin: '4px auto 6px', background: sel === e.id ? 'var(--signal)' : '#fff', border: '3px solid var(--ink)' }} />
                  <div style={{ fontSize: 11.5, lineHeight: 1.2, color: sel === e.id ? 'var(--ink)' : 'var(--ink-2)', fontWeight: sel === e.id ? 700 : 500 }}>{e.title}</div>
                </button>
              ))}
            </div>
          </div>
          <Panel title={`${ev.year} — ${ev.title}`}>
            <p>
              <strong>{ev.who}.</strong> {ev.text}
            </p>
          </Panel>
        </div>
      )}
      {tab === 'casa' && (
        <div className="grid g2">
          <Panel title="La casa del Sistema de Producción Toyota">
            <TpsHouse />
          </Panel>
          <Quiz questions={QUIZ} onDone={submit} />
        </div>
      )}
      {tab === 'reto' && (
        <div className="grid g2">
          <Panel
            title="Ordena del más antiguo al más reciente"
            actions={
              <button
                className="btn ghost sm"
                onClick={() => {
                  const s = randomSeed()
                  setSeed(s)
                  setOrder(shuffle(makeRng(s), EVENTS).slice(0, 8))
                  setChecked(false)
                }}
              >
                <Shuffle size={14} /> Otros hitos
              </button>
            }
          >
            <OrderList
              items={order}
              onChange={(o) => {
                setOrder(o)
                setChecked(false)
              }}
              render={(e) => (
                <>
                  <strong>{e.title}</strong> <span className="muted">— {e.who}</span>
                  {checked && <span className="num"> ({e.year})</span>}
                </>
              )}
              status={checked ? (e, i) => (sorted[i].id === e.id ? 'right' : 'wrong') : undefined}
            />
            <div className="row mt">
              <button
                className="btn"
                onClick={() => {
                  setChecked(true)
                  submit(score)
                }}
              >
                Revisar orden
              </button>
            </div>
          </Panel>
          <div>{checked && <ScoreCard score={score} detail={`${conc} de ${pairs} pares de hitos en el orden correcto. En verde, los hitos en su posición exacta.`} />}</div>
        </div>
      )}
    </>
  )
}
