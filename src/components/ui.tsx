import { useId, useState, type ReactNode } from 'react'
import { AlertTriangle, BookOpen, CheckCircle2, Info, XCircle } from 'lucide-react'
import { PASS_SCORE } from '../store/progress'
import { fmt } from '../lib/format'

// ---------- Teoría ----------
export function Theory({ children, open = false }: { children: ReactNode; open?: boolean }) {
  return (
    <details className="theory" open={open}>
      <summary>
        <BookOpen size={17} /> Concepto, fórmulas y cómo usar el simulador
      </summary>
      <div className="theory-body">{children}</div>
    </details>
  )
}

export const Formula = ({ children }: { children: ReactNode }) => <code className="formula">{children}</code>

// ---------- Panel ----------
export function Panel({ title, actions, children, className = '', icon }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; icon?: ReactNode }) {
  return (
    <section className={`panel ${className}`}>
      {(title || actions) && (
        <div className="panel-title">
          {title ? (
            <h3>
              {icon}
              {title}
            </h3>
          ) : (
            <span />
          )}
          {actions && <div className="row">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

// ---------- KPI ----------
export function Kpi({ label, value, sub, tone }: { label: ReactNode; value: ReactNode; sub?: ReactNode; tone?: 'good' | 'warn' | 'bad' }) {
  return (
    <div className={`kpi ${tone ?? ''}`}>
      <div className="k-label">{label}</div>
      <div className="k-value num">{value}</div>
      {sub && <div className="k-sub">{sub}</div>}
    </div>
  )
}

// ---------- Controles ----------
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  unit = '',
  digits = 2,
  disabled,
}: {
  label: ReactNode
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  unit?: string
  digits?: number
  disabled?: boolean
}) {
  const id = useId()
  return (
    <label className="slider" htmlFor={id}>
      <span>{label}</span>
      <output htmlFor={id}>
        {fmt(value, digits)}
        {unit && ` ${unit}`}
      </output>
      <input id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

export function NumField({
  label,
  value,
  onChange,
  step = 'any',
  min,
  max,
  hint,
  suffix,
  width,
}: {
  label: ReactNode
  value: number
  onChange: (v: number) => void
  step?: number | 'any'
  min?: number
  max?: number
  hint?: ReactNode
  suffix?: string
  width?: number
}) {
  return (
    <label className="field" style={width ? { width } : undefined}>
      <span>
        {label}
        {suffix && <span className="hint"> ({suffix})</span>}
      </span>
      <input type="number" value={Number.isFinite(value) ? value : ''} step={step} min={min} max={max} onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))} />
      {hint && <span className="hint">{hint}</span>}
    </label>
  )
}

export function TextField({
  label,
  value,
  onChange,
  multiline,
  hint,
  placeholder,
}: {
  label: ReactNode
  value: string
  onChange: (v: string) => void
  multiline?: boolean
  hint?: ReactNode
  placeholder?: string
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {multiline ? (
        <textarea value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
      {hint && <span className="hint">{hint}</span>}
    </label>
  )
}

export function Select<T extends string>({ label, value, options, onChange }: { label: ReactNode; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label?: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Tabs<T extends string>({ value, tabs, onChange }: { value: T; tabs: { id: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" type="button" aria-selected={t.id === value} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  )
}

// ---------- Retroalimentación ----------
export function Feedback({ tone, children }: { tone: 'good' | 'warn' | 'bad' | 'info'; children: ReactNode }) {
  const Icon = tone === 'good' ? CheckCircle2 : tone === 'bad' ? XCircle : tone === 'warn' ? AlertTriangle : Info
  return (
    <div className={`feedback ${tone}`} role={tone === 'bad' ? 'alert' : 'status'}>
      <Icon size={18} aria-hidden />
      <div>{children}</div>
    </div>
  )
}

export function StatusChip({ ok, warn, children }: { ok: boolean; warn?: boolean; children: ReactNode }) {
  const tone = ok ? 'good' : warn ? 'warn' : 'bad'
  const Icon = ok ? CheckCircle2 : warn ? AlertTriangle : XCircle
  return (
    <span className={`chip ${tone}`}>
      <Icon size={13} aria-hidden />
      {children}
    </span>
  )
}

export function ScoreCard({ score, detail, onRetry }: { score: number; detail?: ReactNode; onRetry?: () => void }) {
  const passed = score >= PASS_SCORE
  return (
    <div className="score-card" role="status">
      <div>
        <div className="big num">{Math.round(score)}</div>
        <div className="small" style={{ color: '#b9c6de' }}>
          de 100
        </div>
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>{passed ? 'Reto aprobado' : `Necesitas ${PASS_SCORE} para aprobar`}</div>
        <div className="meter">
          <span style={{ width: `${Math.max(0, Math.min(100, score))}%` }} />
        </div>
        {detail && (
          <div className="small" style={{ marginTop: 8, color: '#d5def0' }}>
            {detail}
          </div>
        )}
      </div>
      {onRetry && (
        <button className="btn signal" onClick={onRetry}>
          Reintentar
        </button>
      )}
    </div>
  )
}

// ---------- Pregunta de selección ----------
export interface QuizQ {
  q: ReactNode
  options: string[]
  answer: number
  why: ReactNode
}

export function Quiz({ questions, onDone }: { questions: QuizQ[]; onDone?: (score: number) => void }) {
  const [picked, setPicked] = useState<(number | null)[]>(() => questions.map(() => null))
  const answered = picked.filter((p) => p !== null).length
  const correct = picked.filter((p, i) => p === questions[i].answer).length
  const done = answered === questions.length
  return (
    <div className="stack">
      {questions.map((qq, i) => (
        <div key={i} className="panel">
          <div style={{ fontWeight: 650, marginBottom: 8 }}>
            {i + 1}. {qq.q}
          </div>
          <div className="option-list">
            {qq.options.map((o, j) => {
              const p = picked[i]
              const cls = p === null ? '' : j === qq.answer ? 'picked-good' : p === j ? 'picked-bad' : ''
              return (
                <button
                  key={j}
                  className={`option ${cls}`}
                  disabled={p !== null}
                  onClick={() => {
                    const next = [...picked]
                    next[i] = j
                    setPicked(next)
                    if (next.every((x) => x !== null)) onDone?.((next.filter((x, k) => x === questions[k].answer).length / questions.length) * 100)
                  }}
                >
                  {o}
                </button>
              )
            })}
          </div>
          {picked[i] !== null && (
            <div className="mt">
              <Feedback tone={picked[i] === qq.answer ? 'good' : 'bad'}>{qq.why}</Feedback>
            </div>
          )}
        </div>
      ))}
      {done && <ScoreCard score={(correct / questions.length) * 100} detail={`${correct} de ${questions.length} correctas`} onRetry={() => setPicked(questions.map(() => null))} />}
    </div>
  )
}

export function Legend({ items }: { items: { label: string; color: string; dash?: boolean }[] }) {
  return (
    <div className="chart-legend">
      {items.map((it) => (
        <span key={it.label}>
          <i style={{ background: it.dash ? `repeating-linear-gradient(90deg, ${it.color} 0 3px, transparent 3px 5px)` : it.color, height: it.dash ? 3 : 10, verticalAlign: it.dash ? 3 : -1 }} />
          {it.label}
        </span>
      ))}
    </div>
  )
}
