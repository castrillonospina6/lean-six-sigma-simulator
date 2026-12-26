import { useState } from 'react'

const TERMS: { t: string; d: string; f?: string; area: string }[] = [
  { area: 'Lean', t: 'Takt time', d: 'Ritmo al que el cliente demanda el producto.', f: 'Takt = tiempo disponible / demanda' },
  { area: 'Lean', t: 'Lead time', d: 'Tiempo total que una pieza pasa en el flujo de valor, desde materia prima hasta despacho.', f: 'LT = Σ días de inventario + Σ tiempos de ciclo' },
  { area: 'Lean', t: '% valor agregado (PCE)', d: 'Fracción del lead time en la que se transforma el producto.', f: 'PCE = Σ tiempo VA / lead time' },
  { area: 'Lean', t: 'Ley de Little', d: 'Relación entre inventario en proceso, rendimiento y tiempo de flujo.', f: 'WIP = TH × CT' },
  { area: 'Lean', t: 'Número de kanbans', d: 'Tarjetas necesarias para cubrir la demanda durante el tiempo de reposición.', f: 'N = D × L × (1 + α) / C' },
  { area: 'Lean', t: 'TIMWOODS', d: 'Los 8 desperdicios: Transporte, Inventario, Movimiento, Espera, Sobreproducción, Sobreprocesamiento, Defectos y Talento no aprovechado.' },
  { area: 'Lean', t: 'Muri / Mura', d: 'Muri es sobrecarga de personas o equipos; Mura es variabilidad o desnivel en el flujo.' },
  { area: 'Lean', t: 'SMED', d: 'Separar actividades internas (máquina parada) de externas (máquina en marcha), convertir internas en externas y racionalizar ambas.' },
  { area: 'Métodos', t: 'Tiempo normal', d: 'Tiempo observado ajustado por el desempeño del operario.', f: 'TN = TO × factor de calificación' },
  { area: 'Métodos', t: 'Tiempo estándar', d: 'Tiempo normal más tolerancias por necesidades personales, fatiga y demoras.', f: 'TE = TN × (1 + tolerancias)' },
  { area: 'Métodos', t: 'Tamaño de muestra (cronometraje)', d: 'Ciclos a cronometrar para ±5 % de precisión y 95 % de confianza.', f: 'n = (40 √(nΣx² − (Σx)²) / Σx)²' },
  { area: 'Métodos', t: 'Eficiencia de balanceo', d: 'Proporción del tiempo de las estaciones que se usa en trabajo.', f: 'E = Σ tᵢ / (N × C)' },
  { area: 'Estadística', t: 'Cp / Cpk', d: 'Capacidad potencial y real con variación de corto plazo (σ dentro).', f: 'Cp = (LSE − LIE)/6σ ; Cpk = min(LSE − μ, μ − LIE)/3σ' },
  { area: 'Estadística', t: 'Pp / Ppk', d: 'Desempeño con la variación total de largo plazo (s global).', f: 'Pp = (LSE − LIE)/6s ; Ppk = min(LSE − x̄, x̄ − LIE)/3s' },
  { area: 'Estadística', t: 'DPMO y nivel sigma', d: 'Defectos por millón de oportunidades y su equivalente en sigmas con desplazamiento de 1,5σ.', f: 'DPMO = D / (U × O) × 10⁶' },
  { area: 'Estadística', t: 'Límites X̄-R', d: 'Límites de control para promedios y rangos de subgrupos.', f: 'LC = X̿ ± A₂R̄ ; R: D₃R̄, D₄R̄' },
  { area: 'Estadística', t: 'Gráfico p', d: 'Proporción defectuosa con tamaño de muestra n.', f: 'p̄ ± 3√(p̄(1 − p̄)/n)' },
  { area: 'Estadística', t: 'Gráfico c / u', d: 'Defectos por unidad de inspección constante (c) o variable (u).', f: 'c̄ ± 3√c̄ ; ū ± 3√(ū/n)' },
  { area: 'Estadística', t: '%GRR', d: 'Variación del sistema de medición frente a la variación total. <10 % aceptable, 10–30 % marginal, >30 % inaceptable.', f: '%GRR = 100 × σ_GRR / σ_total' },
  { area: 'Estadística', t: 'Valor p', d: 'Probabilidad de observar un resultado tan extremo si H₀ fuera cierta. Si p < α se rechaza H₀.' },
  { area: 'Estadística', t: 'R² ajustado', d: 'R² penalizado por el número de predictores; sirve para comparar modelos.', f: 'R²adj = 1 − (1 − R²)(n − 1)/(n − k − 1)' },
  { area: 'Estadística', t: 'VIF', d: 'Factor de inflación de varianza; valores > 5–10 indican multicolinealidad.', f: 'VIF = 1/(1 − R²ⱼ)' },
  { area: 'Estadística', t: 'Efecto de un factor (DOE 2ᵏ)', d: 'Diferencia entre el promedio de respuesta en nivel alto y en nivel bajo.', f: 'Efecto = ȳ(+) − ȳ(−)' },
  { area: 'Calidad', t: 'NPR / RPN', d: 'Número de prioridad de riesgo en FMEA.', f: 'NPR = S × O × D' },
  { area: 'Calidad', t: 'Costo de calidad', d: 'Prevención + evaluación (conformidad) + fallas internas + fallas externas (no conformidad).' },
  { area: 'Calidad', t: 'No conformidad mayor', d: 'Ausencia o falla total de un requisito, o una que pone en duda la capacidad del sistema de lograr resultados.' },
  { area: 'Mantenimiento', t: 'OEE', d: 'Efectividad global del equipo.', f: 'OEE = Disponibilidad × Rendimiento × Calidad' },
  { area: 'Mantenimiento', t: 'MTBF / MTTR', d: 'Tiempo medio entre fallas y tiempo medio de reparación.', f: 'Disponibilidad = MTBF / (MTBF + MTTR)' },
  { area: 'Logística', t: 'EOQ', d: 'Lote económico que minimiza costo de pedir + mantener.', f: 'Q* = √(2DS/H)' },
  { area: 'Logística', t: 'Punto de reorden', d: 'Inventario al que se lanza un pedido en revisión continua.', f: 'ROP = d̄L + z σ_d √L' },
  { area: 'Logística', t: 'Efecto látigo', d: 'Amplificación de la variabilidad de los pedidos aguas arriba en la cadena.', f: 'Amplificación = Var(pedidos) / Var(demanda)' },
  { area: 'Planeación', t: 'MAD / MAPE', d: 'Error absoluto medio y error porcentual absoluto medio del pronóstico.', f: 'MAPE = (1/n) Σ |eₜ / Aₜ| × 100' },
  { area: 'Planeación', t: 'Señal de rastreo', d: 'Detecta sesgo del pronóstico; fuera de ±4 indica sesgo.', f: 'TS = Σ eₜ / MAD' },
  { area: 'Planeación', t: 'Suavización exponencial', d: 'Pronóstico ponderado exponencialmente.', f: 'Fₜ₊₁ = αAₜ + (1 − α)Fₜ' },
  { area: 'Gestión', t: 'Holgura total', d: 'Tiempo que una actividad puede retrasarse sin retrasar el proyecto.', f: 'HT = LS − ES = LF − EF' },
  { area: 'Gestión', t: 'PERT', d: 'Duración esperada y varianza con estimaciones optimista, más probable y pesimista.', f: 'tₑ = (a + 4m + b)/6 ; σ² = ((b − a)/6)²' },
  { area: 'Ergonomía', t: 'Ecuación NIOSH', d: 'Límite de peso recomendado para levantamientos.', f: 'RWL = 23 × HM × VM × DM × AM × FM × CM ; LI = carga / RWL' },
  { area: 'TOC', t: 'Throughput contable', d: 'Ventas menos costos totalmente variables.', f: 'Utilidad neta = T − OE ; ROI = (T − OE)/I' },
  { area: 'Colas', t: 'Erlang C', d: 'Probabilidad de esperar en un sistema M/M/c; base del dimensionamiento de call centers.' },
]

export default function Glosario() {
  const [q, setQ] = useState('')
  const [area, setArea] = useState('Todas')
  const areas = ['Todas', ...Array.from(new Set(TERMS.map((t) => t.area)))]
  const list = TERMS.filter((t) => (area === 'Todas' || t.area === area) && (t.t + t.d).toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="page">
      <header className="mod-head">
        <div>
          <h1>Glosario y fórmulas</h1>
          <p className="mod-lead">Las definiciones y fórmulas que usan los simuladores, en un solo lugar.</p>
        </div>
      </header>
      <div className="row mb">
        <input className="input" style={{ width: 280 }} type="search" placeholder="Buscar término…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar término" />
        <div className="seg">
          {areas.map((a) => (
            <button key={a} aria-pressed={a === area} onClick={() => setArea(a)}>
              {a}
            </button>
          ))}
        </div>
      </div>
      <div className="grid g2">
        {list.map((t) => (
          <div className="panel" key={t.t}>
            <div className="row between">
              <h3>{t.t}</h3>
              <span className="chip phase">{t.area}</span>
            </div>
            <p className="muted" style={{ marginTop: 6 }}>
              {t.d}
            </p>
            {t.f && <code className="formula">{t.f}</code>}
          </div>
        ))}
        {list.length === 0 && <p className="muted">Ningún término coincide con la búsqueda.</p>}
      </div>
    </div>
  )
}
