import { useState } from 'react'
import { Play } from 'lucide-react'
import { Feedback, Kpi, Panel, ScoreCard, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { fmtFixed } from '../../lib/format'

const THERBLIGS = [
  { id: 'TV', name: 'Alcanzar (transporte vacío)', eff: true },
  { id: 'T', name: 'Tomar', eff: true },
  { id: 'TC', name: 'Mover (transporte cargado)', eff: true },
  { id: 'SL', name: 'Soltar', eff: true },
  { id: 'E', name: 'Ensamblar', eff: true },
  { id: 'DE', name: 'Desensamblar', eff: true },
  { id: 'U', name: 'Usar', eff: true },
  { id: 'PP', name: 'Precolocar', eff: true },
  { id: 'B', name: 'Buscar', eff: false },
  { id: 'SE', name: 'Seleccionar', eff: false },
  { id: 'P', name: 'Colocar en posición', eff: false },
  { id: 'I', name: 'Inspeccionar', eff: false },
  { id: 'PL', name: 'Planear', eff: false },
  { id: 'SO', name: 'Sostener', eff: false },
  { id: 'DI', name: 'Demora inevitable', eff: false },
  { id: 'DEV', name: 'Demora evitable', eff: false },
  { id: 'D', name: 'Descansar', eff: false },
] as const

type Hand = 'MI' | 'MD' | 'Ambas'
const CLIPS: { id: number; hand: Hand; text: string; t: number; ans: string; hx: number; hy: number }[] = [
  { id: 1, hand: 'MD', text: 'Recorre con la vista la caja donde los insertos están mezclados con otros tipos', t: 1.2, ans: 'B', hx: 120, hy: 70 },
  { id: 2, hand: 'MD', text: 'Elige un inserto del tipo correcto entre varios parecidos', t: 0.8, ans: 'SE', hx: 120, hy: 80 },
  { id: 3, hand: 'MD', text: 'Cierra los dedos sobre el inserto', t: 0.4, ans: 'T', hx: 120, hy: 90 },
  { id: 4, hand: 'MI', text: 'Mantiene la carcasa en el aire mientras la derecha trabaja', t: 3.0, ans: 'SO', hx: 330, hy: 150 },
  { id: 5, hand: 'MD', text: 'Lleva el inserto hasta la carcasa', t: 0.6, ans: 'TC', hx: 340, hy: 120 },
  { id: 6, hand: 'MD', text: 'Gira y alinea el inserto con la ranura', t: 1.0, ans: 'P', hx: 345, hy: 130 },
  { id: 7, hand: 'MD', text: 'Empuja el inserto hasta que entra a presión', t: 0.7, ans: 'E', hx: 345, hy: 140 },
  { id: 8, hand: 'MD', text: 'Abre los dedos y deja el inserto', t: 0.2, ans: 'SL', hx: 350, hy: 130 },
  { id: 9, hand: 'MD', text: 'Mueve la mano vacía hacia el contenedor de tapas', t: 0.5, ans: 'TV', hx: 560, hy: 80 },
  { id: 10, hand: 'MD', text: 'Toma una tapa', t: 0.4, ans: 'T', hx: 560, hy: 90 },
  { id: 11, hand: 'MD', text: 'Coloca la tapa y la presiona hasta el clic', t: 0.8, ans: 'E', hx: 345, hy: 135 },
  { id: 12, hand: 'MD', text: 'Mira el clip de cierre para confirmar que quedó trabado', t: 0.9, ans: 'I', hx: 345, hy: 120 },
  { id: 13, hand: 'Ambas', text: 'Espera a que el compañero libere la prensa compartida', t: 2.0, ans: 'DEV', hx: 470, hy: 200 },
  { id: 14, hand: 'MD', text: 'Se detiene a pensar el siguiente paso; la instrucción está en otra mesa', t: 1.0, ans: 'PL', hx: 300, hy: 60 },
  { id: 15, hand: 'MI', text: 'Lleva el conector terminado a la bandeja', t: 0.6, ans: 'TC', hx: 620, hy: 190 },
]

const IMPROVE = [
  { id: 'g', text: 'Recipiente exclusivo para insertos con alimentación por gravedad', removes: [1, 2], reduce: {}, good: true },
  { id: 'f', text: 'Dispositivo de sujeción (fixture) para la carcasa', removes: [4], reduce: {}, good: true },
  { id: 'c', text: 'Chaflán en la ranura para que el inserto entre guiado', removes: [], reduce: { 6: 0.7 }, good: true },
  { id: 'p', text: 'Clip con clic audible y sensor de cierre (poka-yoke)', removes: [12], reduce: {}, good: true },
  { id: 'pr', text: 'Prensa dedicada en la estación', removes: [13], reduce: {}, good: true },
  { id: 'v', text: 'Instrucción visual en el punto de uso', removes: [14], reduce: {}, good: true },
  { id: 'r', text: 'Pedir a la operaria que trabaje más rápido', removes: [], reduce: {}, good: false },
  { id: 'i', text: 'Agregar un inspector al final de la línea', removes: [], reduce: {}, good: false },
  { id: 'b', text: 'Alejar la bandeja 1 m para ganar espacio', removes: [], reduce: { 15: -0.8 }, good: false },
] as const

const thName = (id: string) => THERBLIGS.find((x) => x.id === id)?.name ?? '—'
const isEff = (id: string) => THERBLIGS.find((x) => x.id === id)?.eff ?? false

function Simo({ clips, title }: { clips: { hand: Hand; t: number; ans: string; text: string }[]; title: string }) {
  const total = clips.reduce((s, c) => s + c.t, 0)
  const scale = 30
  const tops = clips.map((_, i) => clips.slice(0, i).reduce((s, c) => s + c.t * scale, 0))
  return (
    <div>
      <div className="chart-title">
        {title}: {fmtFixed(total, 1)} s
      </div>
      <svg width="100%" viewBox={`0 0 360 ${total * scale + 30}`} role="img" aria-label={`Diagrama bimanual ${title}`}>
        <text x={90} y={12} textAnchor="middle" fontSize={11} fontWeight={700}>
          Mano izquierda
        </text>
        <text x={270} y={12} textAnchor="middle" fontSize={11} fontWeight={700}>
          Mano derecha
        </text>
        {clips.map((c, i) => {
          const h = c.t * scale
          const yy = 20 + tops[i]
          const fill = isEff(c.ans) ? 'var(--s3)' : 'var(--s8)'
          return (
            <g key={i}>
              {(c.hand === 'MI' || c.hand === 'Ambas') && <rect x={20} y={yy} width={140} height={Math.max(1, h - 1)} fill={fill} opacity={0.85} rx={2} />}
              {(c.hand === 'MD' || c.hand === 'Ambas') && <rect x={200} y={yy} width={140} height={Math.max(1, h - 1)} fill={fill} opacity={0.85} rx={2} />}
              {h > 12 && (
                <text x={c.hand === 'MI' ? 90 : 270} y={yy + h / 2} dy="0.32em" textAnchor="middle" fontSize={10} fill="#fff" fontWeight={650}>
                  {thName(c.ans).split(' (')[0]}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export default function Therbligs() {
  const [tab, setTab] = useState<'clasificar' | 'mejorar'>('clasificar')
  const [cur, setCur] = useState(0)
  const [ans, setAns] = useState<Record<number, string>>({})
  const [imp, setImp] = useState<Record<string, boolean>>({})
  const [checked, setChecked] = useState(false)
  const { submit } = useScore()
  const clip = CLIPS[cur]
  const classScore = (CLIPS.filter((c) => ans[c.id] === c.ans).length / CLIPS.length) * 100
  const impScore = (IMPROVE.filter((i) => !!imp[i.id] === i.good).length / IMPROVE.length) * 100
  const total = classScore * 0.6 + impScore * 0.4

  const after = CLIPS.filter((c) => !IMPROVE.some((i) => imp[i.id] && (i.removes as readonly number[]).includes(c.id))).map((c) => {
    let t = c.t
    IMPROVE.forEach((i) => {
      const r = (i.reduce as Record<number, number>)[c.id]
      if (imp[i.id] && r !== undefined) t = t * (1 - r)
    })
    return { ...c, t, hand: c.id === 15 && imp.f ? ('MI' as Hand) : c.hand }
  })
  const before = CLIPS.reduce((s, c) => s + c.t, 0)
  const afterT = after.reduce((s, c) => s + c.t, 0)
  const ineffBefore = CLIPS.filter((c) => !isEff(c.ans)).reduce((s, c) => s + c.t, 0)

  return (
    <>
      <Theory>
        <h4>Therbligs (Gilbreth)</h4>
        <p>Los 17 micromovimientos básicos de una tarea manual. Los eficientes hacen avanzar el trabajo; los ineficientes deben eliminarse o reducirse.</p>
        <ul>
          <li>
            <strong>Eficientes:</strong>{' '}
            {THERBLIGS.filter((t) => t.eff)
              .map((t) => t.name)
              .join(', ')}
            .
          </li>
          <li>
            <strong>Ineficientes:</strong>{' '}
            {THERBLIGS.filter((t) => !t.eff)
              .map((t) => t.name)
              .join(', ')}
            .
          </li>
        </ul>
        <h4>Principios de economía de movimientos</h4>
        <ul>
          <li>Ubicaciones fijas eliminan buscar y seleccionar.</li>
          <li>Un dispositivo de sujeción libera la mano que sostiene.</li>
          <li>Guías y chaflanes reducen el posicionamiento.</li>
          <li>Ambas manos deben empezar y terminar a la vez.</li>
        </ul>
        <h4>Cómo usar el simulador</h4>
        <p>Recorre los clips de la tarea, clasifica cada micromovimiento y luego elige las mejoras. El diagrama bimanual muestra el antes y el después.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'clasificar', label: '1. Clasificar micromovimientos' },
          { id: 'mejorar', label: '2. Proponer mejoras' },
        ]}
      />
      {tab === 'clasificar' && (
        <div className="side-layout wide" style={{ gridTemplateColumns: 'minmax(0,1fr) 380px' }}>
          <div className="stack">
            <div className="canvas">
              <svg viewBox="0 0 700 260" width="100%" role="img" aria-label={`Clip ${clip.id}: ${clip.text}`}>
                <rect x={40} y={170} width={620} height={16} fill="#e8d9b5" stroke="#b49b62" />
                <rect x={80} y={70} width={90} height={60} fill="var(--paper-2)" stroke="var(--ink)" />
                <text x={125} y={150} textAnchor="middle" fontSize={11}>
                  Insertos mezclados
                </text>
                <rect x={520} y={70} width={90} height={60} fill="var(--paper-2)" stroke="var(--ink)" />
                <text x={565} y={150} textAnchor="middle" fontSize={11}>
                  Tapas
                </text>
                <rect x={300} y={130} width={80} height={36} rx={5} fill="#c9ced8" stroke="var(--ink)" />
                <rect x={580} y={176} width={90} height={30} fill="var(--paper-2)" stroke="var(--ink)" />
                <text x={625} y={225} textAnchor="middle" fontSize={11}>
                  Bandeja
                </text>
                <rect x={430} y={190} width={80} height={50} fill="#cfd6e4" stroke="var(--ink)" />
                <text x={470} y={252} textAnchor="middle" fontSize={11}>
                  Prensa compartida
                </text>
                <g style={{ transition: `transform ${clip.t * 0.6}s ease-in-out`, transform: `translate(${clip.hx}px, ${clip.hy}px)` }}>
                  <circle r={14} fill="#f0c9a8" stroke="var(--ink)" strokeWidth={1.5} />
                  <text dy="0.32em" textAnchor="middle" fontSize={9} fontWeight={700}>
                    D
                  </text>
                </g>
                <g
                  style={{
                    transition: `transform ${clip.t * 0.6}s ease-in-out`,
                    transform: `translate(${clip.hand === 'MI' || clip.hand === 'Ambas' ? clip.hx - 30 : 310}px, ${clip.hand === 'MI' || clip.hand === 'Ambas' ? clip.hy + 10 : 165}px)`,
                  }}
                >
                  <circle r={14} fill="#f0c9a8" stroke="var(--ink)" strokeWidth={1.5} />
                  <text dy="0.32em" textAnchor="middle" fontSize={9} fontWeight={700}>
                    I
                  </text>
                </g>
              </svg>
            </div>
            <div className="row">
              <button className="btn ghost" disabled={cur === 0} onClick={() => setCur(cur - 1)}>
                Clip anterior
              </button>
              <button className="btn" disabled={cur === CLIPS.length - 1} onClick={() => setCur(cur + 1)}>
                <Play size={15} /> Siguiente clip
              </button>
              <span className="small muted">
                Clip {cur + 1} de {CLIPS.length} · {clip.hand === 'MI' ? 'mano izquierda' : clip.hand === 'MD' ? 'mano derecha' : 'ambas manos'} · {fmtFixed(clip.t, 1)} s
              </span>
            </div>
            <Panel title={`Clip ${clip.id}`}>
              <p>{clip.text}</p>
              <div className="grid g3" style={{ gap: 6 }}>
                {THERBLIGS.map((th) => (
                  <button key={th.id} className={`btn sm ${ans[clip.id] === th.id ? 'on' : 'ghost'}`} onClick={() => setAns({ ...ans, [clip.id]: th.id })}>
                    {th.name}
                  </button>
                ))}
              </div>
            </Panel>
          </div>
          <Panel title="Registro de micromovimientos">
            <table className="table">
              <tbody>
                {CLIPS.map((c, i) => (
                  <tr key={c.id} className={checked ? (ans[c.id] === c.ans ? 'ok' : 'crit') : i === cur ? 'hl' : ''} onClick={() => setCur(i)} style={{ cursor: 'pointer' }}>
                    <td className="num">{c.id}</td>
                    <td>{c.hand}</td>
                    <td>{ans[c.id] ? thName(ans[c.id]) : <span className="muted">sin clasificar</span>}</td>
                    {checked && <td className="small">{thName(c.ans)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="btn mt" disabled={Object.keys(ans).length < CLIPS.length} onClick={() => setChecked(true)}>
              Revisar clasificación
            </button>
            {checked && <p className="small mt">Clasificación: {Math.round(classScore)} / 100. Pasa a la pestaña de mejoras.</p>}
          </Panel>
        </div>
      )}
      {tab === 'mejorar' && (
        <div className="grid g2">
          <div className="stack">
            <Panel title="Elige las mejoras a implementar">
              <div className="stack" style={{ gap: 6 }}>
                {IMPROVE.map((i) => (
                  <label key={i.id} className="row" style={{ gap: 8 }}>
                    <input type="checkbox" checked={!!imp[i.id]} onChange={(e) => setImp({ ...imp, [i.id]: e.target.checked })} />
                    {i.text}
                  </label>
                ))}
              </div>
            </Panel>
            <div className="kpis">
              <Kpi label="Ciclo actual" value={`${fmtFixed(before, 1)} s`} sub={`${fmtFixed((ineffBefore / before) * 100, 0)} % en therbligs ineficientes`} />
              <Kpi label="Ciclo propuesto" value={`${fmtFixed(afterT, 1)} s`} tone={afterT < before * 0.7 ? 'good' : 'warn'} sub={`−${fmtFixed((1 - afterT / before) * 100, 0)} %`} />
            </div>
            <button
              className="btn"
              onClick={() => {
                setChecked(true)
                submit(total)
              }}
            >
              Evaluar propuesta
            </button>
            {checked && (
              <>
                <ScoreCard score={total} detail={`Clasificación ${Math.round(classScore)} · mejoras ${Math.round(impScore)}`} />
                <Feedback tone="info">Las mejoras válidas atacan therbligs ineficientes con cambios en el método, no pidiendo más velocidad. Alejar la bandeja aumenta el transporte cargado.</Feedback>
              </>
            )}
          </div>
          <Panel title="Diagrama bimanual (simograma)">
            <div className="grid g2">
              <Simo clips={CLIPS} title="Actual" />
              <Simo clips={after} title="Propuesto" />
            </div>
            <div className="row small">
              <span className="row" style={{ gap: 5 }}>
                <i style={{ width: 12, height: 12, background: 'var(--s3)', display: 'inline-block', borderRadius: 2 }} />
                Eficiente
              </span>
              <span className="row" style={{ gap: 5 }}>
                <i style={{ width: 12, height: 12, background: 'var(--s8)', display: 'inline-block', borderRadius: 2 }} />
                Ineficiente
              </span>
            </div>
          </Panel>
        </div>
      )}
    </>
  )
}
