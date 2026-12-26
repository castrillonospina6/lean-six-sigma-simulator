import { Link } from 'react-router-dom'
import { Download, Printer, RotateCcw } from 'lucide-react'
import { BELTS, MODULES } from '../catalog'
import { PASS_SCORE, useProgress } from '../store/progress'
import { BarChart } from '../engines/charts/Charts'
import { downloadText, toCSV } from '../lib/format'

export default function ProgressPage() {
  const { modules, user, setUser, reset } = useProgress()
  const rows = BELTS.map((b) => {
    const mods = MODULES.filter((m) => m.belt === b.id)
    const done = mods.filter((m) => modules[m.id]?.completed).length
    const avg = mods.reduce((s, m) => s + (modules[m.id]?.best ?? 0), 0) / mods.length
    return { b, mods, done, avg }
  })
  const total = MODULES.filter((m) => modules[m.id]?.completed).length

  const exportCsv = () => {
    const data: (string | number)[][] = [['Nivel', 'Herramienta', 'Mejor puntaje', 'Último', 'Intentos', 'Aprobado', 'Última fecha']]
    MODULES.forEach((m) => {
      const p = modules[m.id]
      data.push([
        BELTS.find((b) => b.id === m.belt)!.short,
        m.name,
        p?.best ?? 0,
        p?.last ?? 0,
        p?.attempts ?? 0,
        p?.completed ? 'Sí' : 'No',
        p?.lastAt ? new Date(p.lastAt).toLocaleString('es-CO') : '',
      ])
    })
    downloadText(`progreso-lss-${user || 'estudiante'}.csv`, '\ufeff' + toCSV(data), 'text/csv')
  }

  return (
    <div className="page">
      <header className="mod-head">
        <div>
          <h1>Mi progreso</h1>
          <p className="mod-lead">Una herramienta queda aprobada cuando su reto llega a {PASS_SCORE} puntos. Se guarda tu mejor puntaje en este navegador.</p>
        </div>
        <div className="row">
          <label className="field">
            <span>Nombre para el reporte</span>
            <input value={user} onChange={(e) => setUser(e.target.value)} placeholder="Tu nombre" />
          </label>
        </div>
      </header>

      <div className="kpis mb">
        {rows.map(({ b, mods, done }) => (
          <div className="kpi" key={b.id} style={{ borderTop: `6px solid ${b.color}` }}>
            <div className="k-label">{b.short}</div>
            <div className="k-value">
              {done}/{mods.length}
            </div>
            <div className="k-sub">{done === mods.length ? 'Nivel completo' : `${mods.length - done} por aprobar`}</div>
          </div>
        ))}
        <div className="kpi">
          <div className="k-label">Total</div>
          <div className="k-value">
            {total}/{MODULES.length}
          </div>
          <div className="k-sub">herramientas aprobadas</div>
        </div>
      </div>

      <section className="panel mb">
        <BarChart
          title="Puntaje promedio por nivel (mejor intento por herramienta)"
          categories={rows.map((r) => r.b.short)}
          series={[{ name: 'Puntaje promedio', color: 'var(--s1)', values: rows.map((r) => r.avg) }]}
          refs={[{ axis: 'y', value: PASS_SCORE, label: 'Aprobación' }]}
          yMax={100}
          height={240}
        />
      </section>

      <section className="panel">
        <div className="panel-title">
          <h3>Detalle por herramienta</h3>
          <div className="row">
            <button className="btn ghost sm" onClick={exportCsv}>
              <Download size={15} /> Exportar CSV
            </button>
            <button className="btn ghost sm" onClick={() => window.print()}>
              <Printer size={15} /> Imprimir
            </button>
            <button
              className="btn danger sm"
              onClick={() => {
                if (confirm('¿Borrar todo el progreso guardado? Esta acción no se puede deshacer.')) reset()
              }}
            >
              <RotateCcw size={15} /> Borrar progreso
            </button>
          </div>
        </div>
        <div className="scroll-x">
          <table className="table">
            <thead>
              <tr>
                <th>Nivel</th>
                <th>Herramienta</th>
                <th className="num">Mejor</th>
                <th className="num">Último</th>
                <th className="num">Intentos</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {MODULES.map((m) => {
                const p = modules[m.id]
                return (
                  <tr key={m.id}>
                    <td>{BELTS.find((b) => b.id === m.belt)!.short}</td>
                    <td>
                      <Link to={`/m/${m.id}`}>{m.name}</Link>
                    </td>
                    <td className="num">{p?.attempts ? p.best : '—'}</td>
                    <td className="num">{p?.attempts ? p.last : '—'}</td>
                    <td className="num">{p?.attempts ?? 0}</td>
                    <td>{p?.completed ? <span className="chip good">Aprobado</span> : p?.visited ? <span className="chip warn">En curso</span> : <span className="chip">Sin iniciar</span>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
