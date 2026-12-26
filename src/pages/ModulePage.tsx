import { Suspense, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { ENGINE_LABEL, MODULES, PHASE_LABEL, beltById, moduleById } from '../catalog'
import { ModuleCtx } from '../components/score'
import { useProgress } from '../store/progress'
import { ErrorBoundary } from '../components/ErrorBoundary'

export default function ModulePage() {
  const { id = '' } = useParams()
  const mod = moduleById(id)
  const visit = useProgress((s) => s.visit)
  const prog = useProgress((s) => s.modules[id])
  useEffect(() => {
    if (mod) visit(mod.id)
  }, [mod, visit])

  if (!mod) {
    return (
      <div className="page">
        <h1>No encontramos esa herramienta</h1>
        <p>
          Vuelve al <Link to="/">mapa de herramientas</Link> y elige una.
        </p>
      </div>
    )
  }
  const belt = beltById(mod.belt)
  const idx = MODULES.indexOf(mod)
  const prev = MODULES[idx - 1]
  const next = MODULES[idx + 1]
  const Comp = mod.component

  return (
    <div className="page" style={{ ['--belt-color' as string]: belt.id === 'base' ? 'var(--belt-white-edge)' : belt.color }}>
      <header className="mod-head">
        <div>
          <div className="mod-meta">
            <span className="chip">
              <span className="belt-bar" style={{ width: 14, height: 6, background: belt.color, boxShadow: belt.edge ? `inset 0 0 0 1px ${belt.edge}` : undefined }} />
              {belt.short}
            </span>
            {mod.phases.map((p) => (
              <span key={p} className="chip phase">
                {PHASE_LABEL[p] ?? p}
              </span>
            ))}
            <span className="chip phase">{ENGINE_LABEL[mod.engine]}</span>
          </div>
          <h1>{mod.name}</h1>
          <p className="mod-lead">{mod.teaches}</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="small muted">Mejor puntaje</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, fontStretch: '75%' }} className="num">
            {prog?.attempts ? prog.best : '—'}
          </div>
          {prog?.completed && <span className="chip good">Aprobado</span>}
        </div>
      </header>
      <ModuleCtx.Provider value={mod.id}>
        <ErrorBoundary key={mod.id} scope={mod.id}>
          <Suspense fallback={<div className="panel">Cargando simulador…</div>}>
            <Comp />
          </Suspense>
        </ErrorBoundary>
      </ModuleCtx.Provider>
      <nav className="row between mt" style={{ borderTop: '1px solid var(--rule)', paddingTop: 16, marginTop: 32 }} aria-label="Herramientas vecinas">
        {prev ? (
          <Link to={`/m/${prev.id}`} className="btn ghost">
            <ArrowLeft size={16} /> {prev.name}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link to={`/m/${next.id}`} className="btn ghost">
            {next.name} <ArrowRight size={16} />
          </Link>
        )}
      </nav>
    </div>
  )
}
