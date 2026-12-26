import { useEffect, useMemo, useState } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { ChevronDown, ChevronRight, LayoutGrid, Menu, Trophy, BookMarked } from 'lucide-react'
import { BELTS, MODULES, moduleById } from './catalog'
import { useProgress } from './store/progress'
import Home from './pages/Home'
import ModulePage from './pages/ModulePage'
import ProgressPage from './pages/ProgressPage'
import Glosario from './pages/Glosario'

function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const progress = useProgress((s) => s.modules)
  const [q, setQ] = useState('')
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const query = q.trim().toLowerCase()
  const filtered = useMemo(() => MODULES.filter((m) => !query || m.name.toLowerCase().includes(query) || m.teaches.toLowerCase().includes(query)), [query])

  return (
    <nav className={`sidebar ${open ? 'open' : ''}`} aria-label="Navegación principal">
      <NavLink to="/" className="brand" onClick={onNavigate}>
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} width={34} height={34} alt="" />
        <div>
          <strong>Planta LSS</strong>
          <span>Simulador Lean Six Sigma e Ing. Industrial</span>
        </div>
      </NavLink>
      <input className="side-search" type="search" placeholder="Buscar herramienta…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar herramienta" />
      <NavLink to="/" end className="side-link" onClick={onNavigate}>
        <span className="row" style={{ gap: 10 }}>
          <LayoutGrid size={16} /> Mapa de herramientas
        </span>
      </NavLink>
      <NavLink to="/progreso" className="side-link" onClick={onNavigate}>
        <span className="row" style={{ gap: 10 }}>
          <Trophy size={16} /> Mi progreso
        </span>
      </NavLink>
      <NavLink to="/glosario" className="side-link" onClick={onNavigate}>
        <span className="row" style={{ gap: 10 }}>
          <BookMarked size={16} /> Glosario y fórmulas
        </span>
      </NavLink>
      {BELTS.map((b) => {
        const mods = filtered.filter((m) => m.belt === b.id)
        if (!mods.length) return null
        const isCollapsed = collapsed[b.id] && !query
        const done = mods.filter((m) => progress[m.id]?.completed).length
        return (
          <div className="side-group" key={b.id}>
            <button className="side-group-title" onClick={() => setCollapsed((c) => ({ ...c, [b.id]: !c[b.id] }))} aria-expanded={!isCollapsed}>
              {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
              <span className="belt-bar" style={{ background: b.color, boxShadow: b.edge ? `inset 0 0 0 1px ${b.edge}` : undefined }} />
              <span style={{ flex: 1 }}>{b.short}</span>
              <span style={{ fontWeight: 500, color: '#9fb0cc' }}>
                {done}/{mods.length}
              </span>
            </button>
            {!isCollapsed &&
              mods.map((m) => {
                const p = progress[m.id]
                return (
                  <NavLink key={m.id} to={`/m/${m.id}`} className="side-link" onClick={onNavigate}>
                    <span>{m.name}</span>
                    <span className={`side-dot ${p?.completed ? 'done' : p?.visited ? 'seen' : ''}`} aria-label={p?.completed ? 'aprobado' : p?.visited ? 'visitado' : 'sin iniciar'} />
                  </NavLink>
                )
              })}
          </div>
        )
      })}
    </nav>
  )
}

const APP_NAME = 'Planta LSS'

export default function App() {
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    const mod = loc.pathname.startsWith('/m/') ? moduleById(loc.pathname.slice(3)) : undefined
    const page = mod?.name ?? (loc.pathname === '/progreso' ? 'Mi progreso' : loc.pathname === '/glosario' ? 'Glosario de fórmulas' : null)
    document.title = page ? `${page} · ${APP_NAME}` : `${APP_NAME}: simulador Lean Six Sigma e Ingeniería Industrial`
  }, [loc.pathname])
  return (
    <div className="app">
      <Sidebar open={open} onNavigate={() => setOpen(false)} />
      <div className="main">
        <div className="topbar">
          <button onClick={() => setOpen(!open)} aria-label="Abrir menú">
            <Menu />
          </button>
          <strong>Planta LSS</strong>
        </div>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/progreso" element={<ProgressPage />} />
          <Route path="/glosario" element={<Glosario />} />
          <Route path="/m/:id" element={<ModulePage />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </div>
    </div>
  )
}
