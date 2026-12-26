import { useState } from 'react'
import { Send } from 'lucide-react'
import { Feedback, Formula, Kpi, Panel, ScoreCard, Seg, Slider, Tabs, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { fmt, fmtFixed } from '../../lib/format'
import { niosh, reba, rula, type Lift, type Posture } from './ergoCore'

const BASE_POSTURE: Posture = {
  trunk: 35,
  neck: 25,
  upperArm: 70,
  lowerArm: 50,
  wrist: 20,
  knee: 0,
  shoulderRaised: false,
  armAbducted: false,
  armSupported: false,
  acrossMidline: false,
  wristDeviated: false,
  wristTwistEnd: false,
  neckTwisted: false,
  trunkTwisted: true,
  legsBalanced: true,
  load: 0.3,
  repetitive: true,
  shock: false,
  coupling: 1,
}

const rad = (d: number) => (d * Math.PI) / 180
/** Figura humana de perfil (cm). Ángulos según RULA/REBA. */
function Figure({ p, table, box }: { p: Posture; table?: number; box?: { h: number; x: number } }) {
  const S = 1.6
  const ground = 200
  const X = (x: number) => 80 + x * S
  const Y = (y: number) => ground * S + 10 - y * S
  const kneeRad = rad(p.knee)
  const thigh = 45
  const shin = 48
  const kneeX = Math.sin(kneeRad) * thigh * 0.5
  const hipH = shin * Math.cos(kneeRad * 0.5) + thigh * Math.cos(kneeRad * 0.5)
  const hip = { x: 0, y: hipH }
  const knee = { x: kneeX, y: shin * Math.cos(kneeRad * 0.5) }
  const foot = { x: 0, y: 0 }
  const t = rad(p.trunk)
  const sh = { x: hip.x + 47 * Math.sin(t), y: hip.y + 47 * Math.cos(t) }
  const nk = rad(p.trunk + p.neck)
  const headC = { x: sh.x + 18 * Math.sin(nk), y: sh.y + 18 * Math.cos(nk) }
  const phi = rad(p.upperArm - p.trunk)
  const el = { x: sh.x + 30 * Math.sin(phi), y: sh.y - 30 * Math.cos(phi) }
  const phi2 = phi + rad(p.lowerArm)
  const wr = { x: el.x + 26 * Math.sin(phi2), y: el.y - 26 * Math.cos(phi2) }
  const phi3 = phi2 + rad(p.wrist)
  const hand = { x: wr.x + 9 * Math.sin(phi3), y: wr.y - 9 * Math.cos(phi3) }
  const seg = (a: { x: number; y: number }, b: { x: number; y: number }, w = 7) => <line x1={X(a.x)} y1={Y(a.y)} x2={X(b.x)} y2={Y(b.y)} stroke="var(--ink)" strokeWidth={w} strokeLinecap="round" />
  return (
    <svg viewBox={`0 0 ${X(120)} ${Y(-6)}`} width="100%" style={{ maxWidth: 360 }} role="img" aria-label="Postura del operario">
      <line x1={0} x2={X(120)} y1={Y(0)} y2={Y(0)} stroke="var(--ink-3)" strokeWidth={2} />
      {table !== undefined && (
        <g>
          <rect x={X(28)} y={Y(table)} width={80 * S} height={5} fill="var(--belt-ie)" />
          <line x1={X(100)} x2={X(100)} y1={Y(table)} y2={Y(0)} stroke="var(--belt-ie)" strokeWidth={4} />
          <text x={X(104)} y={Y(table) - 6} fontSize={11} textAnchor="end">
            {fmt(table, 0)} cm
          </text>
        </g>
      )}
      {box && <rect x={X(box.x)} y={Y(box.h + 25)} width={30 * S} height={25 * S} fill="var(--signal-soft)" stroke="var(--ink)" />}
      {seg(foot, knee, 9)}
      {seg(knee, hip, 10)}
      {seg(hip, sh, 12)}
      {seg(sh, el)}
      {seg(el, wr, 6)}
      {seg(wr, hand, 5)}
      <circle cx={X(headC.x)} cy={Y(headC.y)} r={11 * S} fill="var(--sheet)" stroke="var(--ink)" strokeWidth={3} />
      <circle cx={X(sh.x)} cy={Y(sh.y)} r={5} fill="var(--signal)" />
      <circle cx={X(el.x)} cy={Y(el.y)} r={4} fill="var(--signal)" />
    </svg>
  )
}

function PostureForm({ p, set }: { p: Posture; set: (p: Posture) => void }) {
  const chk = (k: keyof Posture, label: string) => (
    <label className="row small" style={{ gap: 6 }}>
      <input type="checkbox" checked={p[k] as boolean} onChange={(e) => set({ ...p, [k]: e.target.checked })} /> {label}
    </label>
  )
  return (
    <div className="stack">
      <Slider label="Flexión del tronco" value={p.trunk} min={-30} max={90} unit="°" digits={0} onChange={(v) => set({ ...p, trunk: v })} />
      <Slider label="Flexión del cuello" value={p.neck} min={-20} max={60} unit="°" digits={0} onChange={(v) => set({ ...p, neck: v })} />
      <Slider label="Flexión del brazo" value={p.upperArm} min={-40} max={150} unit="°" digits={0} onChange={(v) => set({ ...p, upperArm: v })} />
      <Slider label="Flexión del antebrazo" value={p.lowerArm} min={0} max={150} unit="°" digits={0} onChange={(v) => set({ ...p, lowerArm: v })} />
      <Slider label="Flexión/extensión de muñeca" value={p.wrist} min={-45} max={45} unit="°" digits={0} onChange={(v) => set({ ...p, wrist: v })} />
      <Slider label="Flexión de rodillas" value={p.knee} min={0} max={90} unit="°" digits={0} onChange={(v) => set({ ...p, knee: v })} />
      <Slider label="Carga o fuerza" value={p.load} min={0} max={20} step={0.1} unit=" kg" digits={1} onChange={(v) => set({ ...p, load: v })} />
      <div className="grid g2" style={{ gap: 4 }}>
        {chk('shoulderRaised', 'Hombro elevado')}
        {chk('armAbducted', 'Brazo separado del cuerpo')}
        {chk('armSupported', 'Brazo apoyado')}
        {chk('acrossMidline', 'Antebrazo cruza la línea media')}
        {chk('wristDeviated', 'Muñeca desviada')}
        {chk('wristTwistEnd', 'Muñeca girada al extremo')}
        {chk('neckTwisted', 'Cuello girado o inclinado')}
        {chk('trunkTwisted', 'Tronco girado o inclinado')}
        {chk('legsBalanced', 'Piernas apoyadas y equilibradas')}
        {chk('repetitive', 'Repetitiva o estática > 1 min')}
        {chk('shock', 'Fuerza brusca o de impacto')}
      </div>
      <label className="field">
        <span>Agarre (REBA)</span>
        <select className="input" value={p.coupling} onChange={(e) => set({ ...p, coupling: Number(e.target.value) as Posture['coupling'] })}>
          <option value={0}>Bueno</option>
          <option value={1}>Regular</option>
          <option value={2}>Malo</option>
          <option value={3}>Inaceptable</option>
        </select>
      </label>
    </div>
  )
}

function Scores({ p }: { p: Posture }) {
  const r = rula(p)
  const e = reba(p)
  return (
    <div className="stack">
      <div className="kpis">
        <Kpi label="RULA (1–7)" value={r.score} tone={r.tone} sub={r.level} />
        <Kpi label="REBA (1–15)" value={e.score} tone={e.tone} sub={e.level} />
      </div>
      <Panel title="Desglose">
        <table className="table small">
          <tbody>
            <tr>
              <td>RULA grupo A</td>
              <td>
                brazo {r.parts.brazo} · antebrazo {r.parts.antebrazo} · muñeca {r.parts.muñeca} · giro {r.parts.giro} → tabla A {r.a} → C = {r.C}
              </td>
            </tr>
            <tr>
              <td>RULA grupo B</td>
              <td>
                cuello {r.parts.cuello} · tronco {r.parts.tronco} · piernas {r.parts.piernas} → tabla B {r.b} → D = {r.D}
              </td>
            </tr>
            <tr>
              <td>REBA grupo A</td>
              <td>
                tronco {e.parts.tronco} · cuello {e.parts.cuello} · piernas {e.parts.piernas} → A = {e.A}
              </td>
            </tr>
            <tr>
              <td>REBA grupo B</td>
              <td>
                brazo {e.parts.brazo} · antebrazo {e.parts.antebrazo} · muñeca {e.parts.muñeca} → B = {e.B}
              </td>
            </tr>
          </tbody>
        </table>
      </Panel>
    </div>
  )
}

function NioshForm({ l, set }: { l: Lift; set: (l: Lift) => void }) {
  const n = niosh(l)
  return (
    <div className="side-layout">
      <Panel title="Tarea de levantamiento">
        <Slider label="Peso de la carga L" value={l.L} min={1} max={30} step={0.5} unit=" kg" digits={1} onChange={(v) => set({ ...l, L: v })} />
        <Slider label="Distancia horizontal H" value={l.H} min={25} max={63} unit=" cm" digits={0} onChange={(v) => set({ ...l, H: v })} />
        <Slider label="Altura de origen V" value={l.V} min={0} max={175} unit=" cm" digits={0} onChange={(v) => set({ ...l, V: v })} />
        <Slider label="Desplazamiento vertical D" value={l.D} min={25} max={175} unit=" cm" digits={0} onChange={(v) => set({ ...l, D: v })} />
        <Slider label="Ángulo de asimetría A" value={l.A} min={0} max={135} unit="°" digits={0} onChange={(v) => set({ ...l, A: v })} />
        <Slider label="Frecuencia F" value={l.F} min={0.2} max={10} step={0.1} unit=" /min" digits={1} onChange={(v) => set({ ...l, F: v })} />
        <div className="small mt">Duración de la jornada con esta tarea:</div>
        <Seg
          value={l.dur}
          onChange={(v) => set({ ...l, dur: v })}
          options={[
            { value: 1, label: '≤ 1 h' },
            { value: 2, label: '1–2 h' },
            { value: 8, label: '2–8 h' },
          ]}
        />
        <div className="small mt">Agarre:</div>
        <Seg
          value={l.coupling}
          onChange={(v) => set({ ...l, coupling: v })}
          options={[
            { value: 'good', label: 'Bueno' },
            { value: 'fair', label: 'Regular' },
            { value: 'poor', label: 'Malo' },
          ]}
        />
      </Panel>
      <div className="stack">
        <div className="kpis">
          <Kpi label="Límite de peso recomendado" value={`${fmtFixed(n.RWL, 1)} kg`} />
          <Kpi
            label="Índice de levantamiento"
            value={Number.isFinite(n.LI) ? fmtFixed(n.LI, 2) : '∞'}
            tone={n.LI <= 1 ? 'good' : n.LI <= 3 ? 'warn' : 'bad'}
            sub={n.LI <= 1 ? 'aceptable para casi todos' : n.LI <= 3 ? 'riesgo creciente' : 'inaceptable'}
          />
        </div>
        <Panel title="Multiplicadores">
          <table className="table">
            <tbody>
              {(
                [
                  ['HM horizontal', n.HM],
                  ['VM vertical', n.VM],
                  ['DM desplazamiento', n.DM],
                  ['AM asimetría', n.AM],
                  ['FM frecuencia', n.FM],
                  ['CM agarre', n.CM],
                ] as const
              ).map(([k, v]) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td className="num">{fmtFixed(v, 3)}</td>
                  <td style={{ width: '45%' }}>
                    <div className="progress-line">
                      <span style={{ width: `${v * 100}%`, background: v < 0.7 ? 'var(--bad)' : v < 0.9 ? 'var(--warn)' : 'var(--good)' }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Formula>RWL = 23 kg × HM × VM × DM × AM × FM × CM · LI = L / RWL</Formula>
          <p className="small muted">El multiplicador más bajo señala qué condición del puesto conviene rediseñar primero.</p>
        </Panel>
      </div>
    </div>
  )
}

/* ---------- Reto: rediseño del puesto de desmoldeo y empaque ---------- */
interface Design {
  workH: number
  reach: number
  tilt: boolean
  turntable: boolean
  perBox: number
  boxH: number
  mat: boolean
}
const PIECES_H = 360
function postureFrom(d: Design): Posture {
  const trunk = Math.max(0, Math.min(70, (92 - d.workH) * 1.2))
  const neck = Math.max(-10, Math.min(45, 32 - (d.workH - 70) * 0.7))
  const upperArm = Math.max(0, Math.min(120, (d.reach - 25) * 1.8 + (d.workH > 108 ? 20 : 0)))
  const lowerArm = Math.max(30, Math.min(130, 100 - (d.reach - 30) * 1.5))
  return {
    ...BASE_POSTURE,
    trunk: Math.round(trunk),
    neck: Math.round(neck),
    upperArm: Math.round(upperArm),
    lowerArm: Math.round(lowerArm),
    wrist: d.tilt ? 5 : 22,
    shoulderRaised: d.workH > 112,
    armAbducted: d.workH > 112,
    trunkTwisted: !d.turntable,
    neckTwisted: !d.turntable,
    load: 0.3,
    repetitive: true,
    coupling: 1,
  }
}
function liftFrom(d: Design): Lift {
  return {
    L: 0.8 + d.perBox * 0.25,
    H: d.turntable ? 35 : 48,
    V: d.boxH + 15,
    D: Math.max(25, Math.abs(110 - (d.boxH + 15))),
    A: d.turntable ? 0 : 60,
    F: PIECES_H / d.perBox / 60,
    dur: 8,
    coupling: 'fair',
  }
}
const COSTS = { table: 1.8, tilt: 0.6, turntable: 2.4, lift: 3.5, mat: 0.3 }
const designCost = (d: Design) => (d.workH !== 70 ? COSTS.table : 0) + (d.tilt ? COSTS.tilt : 0) + (d.turntable ? COSTS.turntable : 0) + (d.boxH > 0 ? COSTS.lift : 0) + (d.mat ? COSTS.mat : 0)

function Reto() {
  const [d, setD] = useState<Design>({ workH: 70, reach: 60, tilt: false, turntable: false, perBox: 24, boxH: 0, mat: false })
  const [done, setDone] = useState<number | null>(null)
  const { submit } = useScore()
  const p = postureFrom(d)
  const r = rula(p)
  const e = reba(p)
  const l = liftFrom(d)
  const n = niosh(l)
  const deliver = () => {
    const sR = r.score <= 3 ? 35 : r.score <= 4 ? 20 : r.score <= 5 ? 10 : 0
    const sE = e.score <= 3 ? 35 : e.score <= 4 ? 25 : e.score <= 7 ? 10 : 0
    const sN = n.LI <= 1 ? 30 : n.LI <= 1.5 ? 15 : 0
    const s = sR + sE + sN - Math.max(0, designCost(d) - 6) * 3
    const fin = Math.max(0, Math.min(100, s))
    setDone(fin)
    submit(fin)
  }
  const upd = (x: Partial<Design>) => {
    setD({ ...d, ...x })
    setDone(null)
  }
  return (
    <div className="stack">
      <Feedback tone="info">
        Puesto de desmoldeo y empaque de la inyectora 2: la operaria retira 360 piezas por hora de una banda a 70 cm, las acomoda y deposita cajas llenas en una tarima en el piso. Hay quejas de dolor
        lumbar y de hombro. Rediseña el puesto con un presupuesto de 6 millones de pesos.
      </Feedback>
      <div className="side-layout">
        <Panel title="Rediseño">
          <Slider label="Altura de la superficie de trabajo" value={d.workH} min={60} max={120} unit=" cm" digits={0} onChange={(v) => upd({ workH: v })} />
          <Slider label="Distancia de alcance a las piezas" value={d.reach} min={25} max={70} unit=" cm" digits={0} onChange={(v) => upd({ reach: v })} />
          <Slider label="Piezas por caja" value={d.perBox} min={6} max={48} step={6} digits={0} onChange={(v) => upd({ perBox: v })} />
          <Slider label="Altura de la caja al recogerla" value={d.boxH} min={0} max={90} step={5} unit=" cm" digits={0} onChange={(v) => upd({ boxH: v })} />
          <label className="row small" style={{ gap: 6 }}>
            <input type="checkbox" checked={d.tilt} onChange={(e) => upd({ tilt: e.target.checked })} /> Plantilla inclinada 15° (muñeca neutra) · {COSTS.tilt} M$
          </label>
          <label className="row small" style={{ gap: 6 }}>
            <input type="checkbox" checked={d.turntable} onChange={(e) => upd({ turntable: e.target.checked })} /> Mesa giratoria al frente (sin girar el tronco) · {COSTS.turntable} M$
          </label>
          <label className="row small" style={{ gap: 6 }}>
            <input type="checkbox" checked={d.mat} onChange={(e) => upd({ mat: e.target.checked })} /> Tapete antifatiga · {COSTS.mat} M$
          </label>
          <p className="small muted">
            Mesa regulable {COSTS.table} M$ si cambias la altura · elevador de tarimas {COSTS.lift} M$ si la caja no está en el piso.
          </p>
          <div className="kpis mt">
            <Kpi label="Inversión" value={`${fmt(designCost(d), 1)} M$`} tone={designCost(d) <= 6 ? 'good' : 'bad'} />
            <Kpi label="Peso de la caja" value={`${fmt(l.L, 1)} kg`} />
            <Kpi label="Cajas por minuto" value={fmt(l.F, 2)} />
          </div>
        </Panel>
        <div className="stack">
          <div className="grid g2">
            <Panel>
              <Figure p={p} table={d.workH} box={{ h: d.boxH, x: 82 }} />
            </Panel>
            <div className="stack">
              <div className="kpis">
                <Kpi label="RULA" value={r.score} tone={r.tone} sub={r.level} />
                <Kpi label="REBA" value={e.score} tone={e.tone} sub={e.level} />
                <Kpi label="NIOSH LI" value={fmtFixed(n.LI, 2)} tone={n.LI <= 1 ? 'good' : n.LI <= 3 ? 'warn' : 'bad'} sub={`RWL ${fmtFixed(n.RWL, 1)} kg`} />
              </div>
              <p className="small">
                Postura resultante: tronco {p.trunk}°, cuello {p.neck}°, brazo {p.upperArm}°, antebrazo {p.lowerArm}°, muñeca {p.wrist}°{p.trunkTwisted ? ', con giro de tronco' : ''}.
              </p>
              <button className="btn" onClick={deliver}>
                <Send size={16} /> Entregar rediseño
              </button>
            </div>
          </div>
          {done !== null && (
            <ScoreCard
              score={done}
              detail={`RULA ${r.score} · REBA ${e.score} · LI ${fmtFixed(n.LI, 2)} · inversión ${fmt(designCost(d), 1)} M$${designCost(d) > 6 ? ' (excede el presupuesto)' : ''}`}
            />
          )}
          {done !== null && done < 70 && (
            <Feedback tone="info">Para trabajo de precisión ligera la superficie va unos 5–10 cm bajo el codo (≈ 95–100 cm). Acerca las piezas, evita giros y no dejes la caja en el piso.</Feedback>
          )}
        </div>
      </div>
    </div>
  )
}

export default function Ergonomia() {
  const [tab, setTab] = useState<'postura' | 'niosh' | 'reto'>('postura')
  const [p, setP] = useState<Posture>(BASE_POSTURE)
  const [l, setL] = useState<Lift>({ L: 6.8, H: 48, V: 15, D: 95, A: 60, F: 0.25, dur: 8, coupling: 'fair' })
  return (
    <>
      <Theory>
        <h4>Evaluación ergonómica</h4>
        <ul>
          <li>
            <strong>RULA</strong> evalúa miembros superiores, cuello y tronco en tareas sedentarias o de manipulación ligera. Resultado de 1 a 7.
          </li>
          <li>
            <strong>REBA</strong> evalúa todo el cuerpo, incluidas piernas y agarre, en posturas cambiantes. Resultado de 1 a 15.
          </li>
          <li>
            <strong>NIOSH</strong> calcula el límite de peso recomendado para un levantamiento a dos manos y el índice de levantamiento.
          </li>
        </ul>
        <p>Los métodos no reemplazan la observación: sirven para priorizar y para comparar el antes y el después de un rediseño.</p>
        <p>Jerarquía de controles: eliminar el riesgo, rediseñar el puesto (controles de ingeniería), cambiar la organización del trabajo y, por último, el equipo de protección.</p>
      </Theory>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'postura', label: 'Evaluar una postura' },
          { id: 'niosh', label: 'Ecuación NIOSH' },
          { id: 'reto', label: 'Reto: rediseñar el puesto' },
        ]}
      />
      {tab === 'postura' && (
        <div className="side-layout">
          <Panel title="Postura observada">
            <PostureForm p={p} set={setP} />
          </Panel>
          <div className="stack">
            <Panel>
              <Figure p={p} />
            </Panel>
            <Scores p={p} />
          </div>
        </div>
      )}
      {tab === 'niosh' && <NioshForm l={l} set={setL} />}
      {tab === 'reto' && <Reto />}
    </>
  )
}
