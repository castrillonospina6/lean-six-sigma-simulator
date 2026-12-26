import { Link } from 'react-router-dom'
import { BELTS, ENGINE_LABEL, MODULES, PHASE_LABEL, type Engine, type ToolModule } from '../catalog'
import { useProgress } from '../store/progress'

const COLS = ['D', 'M', 'A', 'I', 'C', 'X'] as const

function columnOf(m: ToolModule): (typeof COLS)[number] {
  const p = m.phases.find((x) => ['D', 'M', 'A', 'I', 'C'].includes(x))
  return (p as (typeof COLS)[number]) ?? 'X'
}

export default function Home() {
  const progress = useProgress((s) => s.modules)
  const done = MODULES.filter((m) => progress[m.id]?.completed).length
  const seen = MODULES.filter((m) => progress[m.id]?.visited).length

  return (
    <div className="page">
      <header style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 24, alignItems: 'end', marginBottom: 22 }}>
        <div>
          <h1 style={{ fontSize: '2.6rem', fontStretch: '70%', maxWidth: '20ch' }}>Mapa de herramientas Lean Six Sigma e Ingeniería Industrial</h1>
          <p className="mod-lead" style={{ fontSize: '1.02rem' }}>
            Cada herramienta se practica en un simulador, no solo se lee. Elige una celda: las filas son el nivel de cinturón y las columnas la fase DMAIC donde se usa.
          </p>
        </div>
        <div style={{ minWidth: 220 }}>
          <div className="small muted">Tu avance</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, fontStretch: '75%' }} className="num">
            {done} / {MODULES.length} <span style={{ fontSize: '1rem', fontWeight: 600 }}>aprobadas</span>
          </div>
          <div className="progress-line" style={{ marginTop: 6 }}>
            <span style={{ width: `${(done / MODULES.length) * 100}%` }} />
          </div>
          <div className="small muted" style={{ marginTop: 4 }}>
            {seen} visitadas · aprobado con 70 puntos o más
          </div>
        </div>
      </header>

      <div className="panel scroll-x" style={{ padding: '6px 10px 2px' }}>
        <table className="map-table">
          <thead>
            <tr>
              <th>Nivel</th>
              {COLS.map((c) => (
                <th key={c}>{c === 'X' ? 'Transversal / área' : `${PHASE_LABEL[c]}`}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {BELTS.map((b) => {
              const mods = MODULES.filter((m) => m.belt === b.id)
              return (
                <tr key={b.id}>
                  <td>
                    <div className="map-belt">
                      <span className="belt-bar" style={{ background: b.color, boxShadow: b.edge ? `inset 0 0 0 1px ${b.edge}` : undefined }} />
                      <div>
                        <strong>{b.short}</strong>
                        <small>{b.blurb}</small>
                      </div>
                    </div>
                  </td>
                  {COLS.map((c) => (
                    <td key={c}>
                      {mods
                        .filter((m) => columnOf(m) === c)
                        .map((m) => {
                          const p = progress[m.id]
                          return (
                            <Link key={m.id} to={`/m/${m.id}`} className="tool-tile">
                              <span className={`side-dot ${p?.completed ? 'done' : p?.visited ? 'seen' : ''}`} aria-hidden />
                              <span>
                                {m.name}
                                {c === 'X' && m.phases[0] !== 'Todas' && <span className="muted"> ({m.phases[0]})</span>}
                              </span>
                            </Link>
                          )
                        })}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="grid g2 mt">
        <section className="panel">
          <h3 style={{ marginBottom: 8 }}>El caso de la planta</h3>
          <p className="muted">
            La mayoría de simuladores usan la misma empresa ficticia, <strong style={{ color: 'var(--ink)' }}>Termoplásticos Andinos</strong>: inyecta y ensambla carcasas plásticas para
            electrodomésticos en tres turnos. Sus problemas son los de cualquier planta: rechazos por rebaba y espesor de pared, cambios de molde de 95 minutos, inventario acumulado entre procesos y
            reclamos de clientes por entregas tarde.
          </p>
          <p className="muted" style={{ marginBottom: 0 }}>
            Las herramientas de servicios usan el centro de contacto de la misma empresa. Así ves cómo una herramienta alimenta a la siguiente: el Pareto define el foco, el Ishikawa propone causas, el
            DOE las confirma y el plan de control las sostiene.
          </p>
        </section>
        <section className="panel">
          <h3 style={{ marginBottom: 8 }}>Cuatro motores de simulación</h3>
          <ul className="list-plain stack" style={{ gap: 8 }}>
            {(['linea', 'diagrama', 'datos', 'roles'] as Engine[]).map((e) => (
              <li key={e}>
                <strong>{ENGINE_LABEL[e]}</strong>
                <div className="small muted">
                  {MODULES.filter((m) => m.engine === e)
                    .map((m) => m.name.split(' (')[0])
                    .join(', ')}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
