// Motor de juego de roles y decisiones: grafo de escenas con opciones que modifican indicadores.
import type { Meter, useDialogue } from './useDialogue'
import { RotateCcw } from 'lucide-react'
import { Feedback } from '../../components/ui'

export function MeterBar({ m, value }: { m: Meter; value: number }) {
  const lo = m.min ?? 0
  const hi = m.max ?? 100
  const frac = (value - lo) / (hi - lo)
  const good = m.goodHigh === false ? frac < 0.4 : frac > 0.6
  const bad = m.goodHigh === false ? frac > 0.7 : frac < 0.3
  return (
    <div>
      <div className="row between small">
        <span style={{ fontWeight: 600 }}>{m.label}</span>
        <span className="num">
          {Math.round(value)}
          {m.unit ?? ''}
        </span>
      </div>
      <div className="progress-line">
        <span style={{ width: `${Math.max(0, Math.min(1, frac)) * 100}%`, background: good ? 'var(--good)' : bad ? 'var(--bad)' : 'var(--warn)' }} />
      </div>
    </div>
  )
}

export function DialogueView({ d, meters, onFinish, finishLabel = 'Ver resultado' }: { d: ReturnType<typeof useDialogue>; meters: Meter[]; onFinish?: () => void; finishLabel?: string }) {
  const { scene, pending, choose, advance, vals } = d
  return (
    <div className="side-layout" style={{ gridTemplateColumns: 'minmax(0,1fr) 260px' }}>
      <div className="stack">
        {scene && (
          <div className="panel">
            {scene.title && <h3 style={{ marginBottom: 10 }}>{scene.title}</h3>}
            <div className="speech">
              {scene.speaker && (
                <div className="who">
                  {scene.speaker}
                  {scene.role && (
                    <span className="muted" style={{ fontWeight: 500 }}>
                      {' '}
                      — {scene.role}
                    </span>
                  )}
                </div>
              )}
              <div>{scene.text}</div>
            </div>
            {scene.evidence && <div className="mt">{scene.evidence}</div>}
            <div className="option-list mt">
              {scene.options.map((o, i) => {
                const picked = pending === o
                const cls = pending ? (picked ? (o.quality === 'bad' ? 'picked-bad' : o.quality === 'good' ? 'picked-good' : '') : '') : ''
                return (
                  <button key={i} className={`option ${cls}`} disabled={!!pending} onClick={() => choose(o)} style={pending && !picked ? { opacity: 0.55 } : undefined}>
                    {o.text}
                  </button>
                )
              })}
            </div>
            {pending && (
              <div className="stack mt">
                {pending.feedback && <Feedback tone={pending.quality === 'good' ? 'good' : pending.quality === 'bad' ? 'bad' : 'warn'}>{pending.feedback}</Feedback>}
                <div>
                  <button
                    className="btn"
                    onClick={() => {
                      if (pending.next === null) onFinish?.()
                      advance()
                    }}
                  >
                    {pending.next === null ? finishLabel : 'Continuar'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      <aside className="panel stack">
        <h4>Indicadores</h4>
        {meters.map((m) => (
          <MeterBar key={m.id} m={m} value={vals[m.id]} />
        ))}
        <div className="small muted">Decisiones tomadas: {d.path.length}</div>
        <button className="btn ghost sm" onClick={d.reset}>
          <RotateCcw size={14} /> Reiniciar caso
        </button>
      </aside>
    </div>
  )
}
