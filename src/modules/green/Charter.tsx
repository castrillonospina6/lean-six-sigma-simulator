import { useState } from 'react'
import { Download, Printer } from 'lucide-react'
import { Feedback, Panel, ScoreCard, StatusChip, TextField, Theory } from '../../components/ui'
import { useScore } from '../../components/score'
import { useSaved } from '../../store/progress'
import { downloadText } from '../../lib/format'

interface Charter {
  title: string
  business: string
  problem: string
  goal: string
  inScope: string
  outScope: string
  primary: string
  secondary: string
  sponsor: string
  leader: string
  members: string
  dates: string[]
  benefit: string
}

const EMPTY: Charter = {
  title: '',
  business: '',
  problem: '',
  goal: '',
  inScope: '',
  outScope: '',
  primary: '',
  secondary: '',
  sponsor: '',
  leader: '',
  members: '',
  dates: ['', '', '', '', ''],
  benefit: '',
}
const PHASES = ['Definir', 'Medir', 'Analizar', 'Mejorar', 'Controlar']
const SOLUTION_WORDS = ['implementar', 'comprar', 'instalar', 'capacitar', 'cambiar', 'falta de', 'automatizar', 'contratar', 'por culpa']
const TIME_WORDS = [
  'mes',
  'semana',
  'año',
  'trimestre',
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
  '202',
  'turno',
  'día',
]

const nums = (s: string) => (s.match(/\d+([.,]\d+)?/g) ?? []).length
const hasAny = (s: string, list: string[]) => list.some((w) => s.toLowerCase().includes(w))

function charterChecks(c: Charter) {
  const datesOk = c.dates.every(Boolean) && c.dates.every((d, i) => i === 0 || d > c.dates[i - 1])
  return [
    { id: 'title', ok: c.title.trim().length >= 8, label: 'Título descriptivo', tip: 'Usa un título que diga qué y dónde (al menos 8 caracteres).' },
    {
      id: 'business',
      ok: c.business.trim().length >= 80 && hasAny(c.business, ['cliente', 'costo', 'm$', '$', 'margen', 'venta', 'estrateg']),
      label: 'Caso de negocio ligado a cliente o costo',
      tip: 'Explica por qué importa ahora: costo, cliente o estrategia (≥ 80 caracteres).',
    },
    { id: 'p-num', ok: nums(c.problem) >= 1, label: 'Problema con magnitud medible', tip: 'Incluye el valor actual de la métrica.' },
    { id: 'p-time', ok: hasAny(c.problem, TIME_WORDS), label: 'Problema con periodo de tiempo', tip: '¿Desde cuándo o en qué periodo ocurre?' },
    {
      id: 'p-sol',
      ok: c.problem.trim().length > 0 && !hasAny(c.problem, SOLUTION_WORDS),
      label: 'Problema sin causas ni soluciones',
      tip: 'No escribas “falta de…”, “implementar…”, “comprar…” en el enunciado.',
    },
    { id: 'goal', ok: nums(c.goal) >= 2 && hasAny(c.goal, TIME_WORDS), label: 'Meta SMART (línea base, objetivo y fecha)', tip: 'De X a Y para una fecha.' },
    { id: 'scope', ok: c.inScope.trim().length > 3 && c.outScope.trim().length > 3, label: 'Alcance dentro y fuera', tip: 'Declara también qué NO incluye el proyecto.' },
    { id: 'metric', ok: c.primary.trim().length > 3 && c.secondary.trim().length > 3, label: 'Métrica primaria y secundaria', tip: 'La secundaria evita mejorar una cosa empeorando otra.' },
    {
      id: 'team',
      ok: c.sponsor.trim().length > 2 && c.leader.trim().length > 2 && c.members.split(/[,\n;]/).filter((x) => x.trim()).length >= 2,
      label: 'Patrocinador, líder y al menos 2 miembros',
      tip: 'Separa los miembros con comas.',
    },
    { id: 'dates', ok: datesOk, label: 'Cronograma DMAIC en orden', tip: 'Una fecha de cierre por fase, cada una posterior a la anterior.' },
    { id: 'benefit', ok: Number(c.benefit) > 0, label: 'Beneficio estimado', tip: 'Valor anual estimado en millones de pesos.' },
  ]
}

export default function Charter() {
  const [c, setC] = useSaved<Charter>('charter:doc', EMPTY)
  const [checked, setChecked] = useState(false)
  const { submit } = useScore()
  const checks = charterChecks(c)
  const score = (checks.filter((x) => x.ok).length / checks.length) * 100
  const set = (patch: Partial<Charter>) => {
    setC({ ...c, ...patch })
    setChecked(false)
  }

  return (
    <>
      <Theory>
        <h4>Project Charter</h4>
        <p>Contrato entre el patrocinador y el equipo: qué problema se resuelve, por qué importa, hasta dónde llega el proyecto, quién participa y cuándo se entrega.</p>
        <h4>Enunciado del problema</h4>
        <p>Describe qué, dónde, cuándo y cuánto. No incluye causas supuestas ni soluciones.</p>
        <p>
          <em>Ejemplo: “El rechazo interno de la carcasa CX-200 en la línea 2 fue de 6,8 % entre enero y junio, frente a una meta de 2 %, con un costo de 410 M$ al año.”</em>
        </p>
        <h4>Meta SMART</h4>
        <p>Específica, medible, alcanzable, relevante y con plazo: “Reducir el rechazo de 6,8 % a 3,0 % al 30 de octubre.”</p>
        <h4>Datos del caso</h4>
        <p>
          Línea 2, carcasa CX-200. Rechazo ene–jun: 6,8 %. Meta corporativa: 2 %. Costo de no calidad: 410 M$/año. El cliente devolvió dos lotes. Patrocinador: gerente de planta. Proyecto de 16
          semanas.
        </p>
      </Theory>
      <div className="side-layout wide" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px' }}>
        <div className="stack">
          <Panel title="1. Identificación y negocio">
            <div className="stack">
              <TextField label="Título del proyecto" value={c.title} onChange={(v) => set({ title: v })} />
              <TextField label="Caso de negocio" multiline value={c.business} onChange={(v) => set({ business: v })} hint="¿Por qué este proyecto y por qué ahora?" />
            </div>
          </Panel>
          <Panel title="2. Problema y meta">
            <div className="stack">
              <TextField label="Enunciado del problema" multiline value={c.problem} onChange={(v) => set({ problem: v })} />
              <TextField label="Meta" multiline value={c.goal} onChange={(v) => set({ goal: v })} />
            </div>
          </Panel>
          <Panel title="3. Alcance y métricas">
            <div className="grid g2">
              <TextField label="Dentro del alcance" multiline value={c.inScope} onChange={(v) => set({ inScope: v })} />
              <TextField label="Fuera del alcance" multiline value={c.outScope} onChange={(v) => set({ outScope: v })} />
              <TextField label="Métrica primaria (Y)" value={c.primary} onChange={(v) => set({ primary: v })} />
              <TextField label="Métrica secundaria (de contrapeso)" value={c.secondary} onChange={(v) => set({ secondary: v })} />
            </div>
          </Panel>
          <Panel title="4. Equipo, cronograma y beneficio">
            <div className="grid g2">
              <TextField label="Patrocinador" value={c.sponsor} onChange={(v) => set({ sponsor: v })} />
              <TextField label="Líder (Green/Black Belt)" value={c.leader} onChange={(v) => set({ leader: v })} />
            </div>
            <div className="mt">
              <TextField label="Miembros del equipo" value={c.members} onChange={(v) => set({ members: v })} hint="Separados por comas" />
            </div>
            <div className="grid g4 mt" style={{ gridTemplateColumns: 'repeat(5, minmax(0,1fr))' }}>
              {PHASES.map((p, i) => (
                <label key={p} className="field">
                  <span>Fin de {p}</span>
                  <input type="date" value={c.dates[i]} onChange={(e) => set({ dates: c.dates.map((d, k) => (k === i ? e.target.value : d)) })} />
                </label>
              ))}
            </div>
            <div className="mt" style={{ maxWidth: 260 }}>
              <label className="field">
                <span>Beneficio anual estimado (M$)</span>
                <input type="number" value={c.benefit} onChange={(e) => set({ benefit: e.target.value })} />
              </label>
            </div>
          </Panel>
        </div>
        <div className="stack" style={{ position: 'sticky', top: 16 }}>
          <Panel title="Validación en vivo">
            <div className="stack" style={{ gap: 6 }}>
              {checks.map((x) => (
                <div key={x.id}>
                  <StatusChip ok={x.ok}>{x.label}</StatusChip>
                  {!x.ok && <div className="small muted">{x.tip}</div>}
                </div>
              ))}
            </div>
          </Panel>
          <button
            className="btn"
            onClick={() => {
              setChecked(true)
              submit(score)
            }}
          >
            Presentar charter al patrocinador
          </button>
          <div className="row">
            <button className="btn ghost sm" onClick={() => downloadText(`charter-${c.title || 'proyecto'}.json`, JSON.stringify(c, null, 2), 'application/json')}>
              <Download size={14} /> Exportar
            </button>
            <button className="btn ghost sm" onClick={() => window.print()}>
              <Printer size={14} /> Imprimir
            </button>
          </div>
          {checked && (
            <>
              <ScoreCard score={score} detail={`${checks.filter((x) => x.ok).length} de ${checks.length} criterios cumplidos`} />
              {score < 100 && <Feedback tone="warn">El patrocinador pide ajustes antes de firmar. Revisa los criterios en rojo.</Feedback>}
            </>
          )}
        </div>
      </div>
    </>
  )
}
