import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

export type BeltId = 'base' | 'yellow' | 'green' | 'black' | 'ie'
export type Phase = 'D' | 'M' | 'A' | 'I' | 'C' | 'Todas' | 'Planeación' | 'Logística' | 'Planta' | 'Ergonomía' | 'Gestión' | 'Mantenimiento' | 'Calidad' | 'Sistemas'
export type Engine = 'linea' | 'diagrama' | 'datos' | 'roles' | 'contenido'

export interface Belt {
  id: BeltId
  name: string
  short: string
  color: string
  edge?: string
  blurb: string
}

export const BELTS: Belt[] = [
  { id: 'base', name: 'Fundamentos transversales', short: 'Fundamentos', color: 'var(--belt-white)', edge: 'var(--belt-white-edge)', blurb: 'Todos los niveles' },
  { id: 'yellow', name: 'White / Yellow Belt', short: 'Yellow Belt', color: 'var(--belt-yellow)', blurb: 'Herramientas de campo' },
  { id: 'green', name: 'Green Belt', short: 'Green Belt', color: 'var(--belt-green)', blurb: 'Análisis estadístico y mejora' },
  { id: 'black', name: 'Black Belt', short: 'Black Belt', color: 'var(--belt-black)', blurb: 'Estadística avanzada y liderazgo' },
  { id: 'ie', name: 'Ingeniería Industrial', short: 'Ing. Industrial', color: 'var(--belt-ie)', blurb: 'Complementarias a LSS' },
]

export const PHASE_LABEL: Record<string, string> = {
  D: 'Definir',
  M: 'Medir',
  A: 'Analizar',
  I: 'Mejorar',
  C: 'Controlar',
}

export const ENGINE_LABEL: Record<Engine, string> = {
  linea: 'Motor de línea de producción',
  diagrama: 'Motor de editor de diagramas',
  datos: 'Motor de datos y estadística',
  roles: 'Motor de juego de roles y decisiones',
  contenido: 'Contenido interactivo',
}

export interface ToolModule {
  id: string
  name: string
  belt: BeltId
  phases: Phase[]
  teaches: string
  engine: Engine
  component: LazyExoticComponent<ComponentType>
}

type Loader = () => Promise<{ default: ComponentType }>
const m = (id: string, name: string, belt: BeltId, phases: Phase[], engine: Engine, teaches: string, loader: Loader): ToolModule => ({
  id,
  name,
  belt,
  phases,
  engine,
  teaches,
  component: lazy(loader),
})

export const MODULES: ToolModule[] = [
  // 0. Fundamentos
  m('historia-lean', 'Historia y filosofía Lean (TPS)', 'base', ['Todas'], 'contenido', 'Contexto y pensamiento Lean', () => import('./modules/fundamentos/HistoriaLean')),
  m('desperdicios', 'Los 8 desperdicios (Muda, Muri, Mura)', 'base', ['Todas'], 'linea', 'Identificar desperdicio en un proceso', () => import('./modules/fundamentos/Desperdicios')),
  m('dmaic', 'DMAIC — proyecto guiado', 'base', ['Todas'], 'roles', 'Estructura de un proyecto de mejora', () => import('./modules/fundamentos/Dmaic')),
  m('voc-ctq', 'Voz del Cliente (VOC) y árbol CTQ', 'base', ['D'], 'diagrama', 'Traducir necesidades del cliente en requisitos medibles', () => import('./modules/fundamentos/VocCtq')),
  m('sipoc', 'SIPOC', 'base', ['D'], 'diagrama', 'Mapear un proceso a alto nivel', () => import('./modules/fundamentos/Sipoc')),

  // 1. Yellow
  m('5s', '5S', 'yellow', ['I', 'C'], 'diagrama', 'Organización del puesto de trabajo', () => import('./modules/yellow/CincoS')),
  m('ishikawa', 'Diagrama de Ishikawa', 'yellow', ['A'], 'diagrama', 'Buscar causas raíz por categorías (6M)', () => import('./modules/yellow/Ishikawa')),
  m('5-porques', '5 Porqués', 'yellow', ['A'], 'roles', 'Análisis de causa raíz simple', () => import('./modules/yellow/CincoPorques')),
  m('flujograma', 'Diagrama de flujo de proceso', 'yellow', ['D', 'M'], 'diagrama', 'Documentar un proceso paso a paso', () => import('./modules/yellow/Flujograma')),
  m('hoja-verificacion', 'Hoja de verificación', 'yellow', ['M'], 'linea', 'Recolección estructurada de datos', () => import('./modules/yellow/HojaVerificacion')),
  m('estudio-tiempos', 'Estudio de tiempos (cronometraje)', 'yellow', ['M'], 'linea', 'Tiempo observado, normal y estándar', () => import('./modules/yellow/EstudioTiempos')),
  m('therbligs', 'Estudio de movimientos (Therbligs)', 'yellow', ['M', 'I'], 'linea', 'Optimizar micro-movimientos de una tarea manual', () => import('./modules/yellow/Therbligs')),
  m('espagueti', 'Diagrama de espagueti', 'yellow', ['A'], 'diagrama', 'Visualizar recorridos y desplazamientos innecesarios', () => import('./modules/yellow/Espagueti')),
  m('vsm-actual', 'VSM — estado actual', 'yellow', ['M', 'A'], 'diagrama', 'Mapear flujo de material e información', () => import('./modules/yellow/VsmActual')),
  m('vsm-futuro', 'VSM — estado futuro', 'yellow', ['I'], 'diagrama', 'Rediseñar el flujo eliminando desperdicio', () => import('./modules/yellow/VsmFuturo')),
  m('kanban', 'Kanban / sistema pull', 'yellow', ['I', 'C'], 'linea', 'Producción jalada vs. empujada', () => import('./modules/yellow/Kanban')),
  m('poka-yoke', 'Poka-Yoke', 'yellow', ['I'], 'linea', 'Prevención de errores en el proceso', () => import('./modules/yellow/PokaYoke')),
  m('andon', 'Gestión visual (Andon, tableros)', 'yellow', ['C'], 'linea', 'Comunicación visual del estado del proceso', () => import('./modules/yellow/Andon')),

  // 2. Green
  m('charter', 'Project Charter', 'green', ['D'], 'roles', 'Definir alcance, objetivo y equipo', () => import('./modules/green/Charter')),
  m('pareto', 'Pareto y matriz de priorización', 'green', ['D', 'A'], 'datos', 'Enfocar esfuerzos en el 80/20', () => import('./modules/green/Pareto')),
  m('capacidad', 'Capacidad de proceso (Cp, Cpk, Pp, Ppk)', 'green', ['M', 'A'], 'datos', 'Evaluar si un proceso cumple especificaciones', () => import('./modules/green/Capacidad')),
  m('spc', 'Gráficos de control (X̄-R, I-MR, p, c, u)', 'green', ['M', 'C'], 'datos', 'Monitorear la variación en el tiempo', () => import('./modules/green/Spc')),
  m('gage-rr', 'MSA / Gage R&R', 'green', ['M'], 'datos', 'Confiabilidad del sistema de medición', () => import('./modules/green/GageRR')),
  m('hipotesis', 'Pruebas de hipótesis (t, ANOVA, χ²)', 'green', ['A'], 'datos', 'Comparar procesos y grupos estadísticamente', () => import('./modules/green/Hipotesis')),
  m('regresion', 'Correlación y regresión', 'green', ['A'], 'datos', 'Relación entre variables de entrada y salida', () => import('./modules/green/Regresion')),
  m('doe-basico', 'Diseño de experimentos (DOE) básico', 'green', ['I'], 'datos', 'Probar combinaciones de factores eficientemente', () => import('./modules/green/DoeBasico')),
  m('fmea', 'FMEA (AMEF)', 'green', ['A', 'I'], 'diagrama', 'Priorizar riesgos: severidad × ocurrencia × detección', () => import('./modules/green/Fmea')),
  m('balanceo', 'Balanceo de líneas', 'green', ['I'], 'linea', 'Distribuir la carga entre estaciones frente al takt', () => import('./modules/green/Balanceo')),
  m('smed', 'SMED (cambio rápido)', 'green', ['I'], 'linea', 'Reducir tiempos de alistamiento', () => import('./modules/green/Smed')),
  m('plan-control', 'Plan de control', 'green', ['C'], 'diagrama', 'Sostener la mejora en el tiempo', () => import('./modules/green/PlanControl')),

  // 3. Black
  m(
    'doe-avanzado',
    'DOE avanzado (factorial, fraccionado, superficie de respuesta)',
    'black',
    ['I'],
    'datos',
    'Optimización multivariable con presupuesto de corridas',
    () => import('./modules/black/DoeAvanzado'),
  ),
  m('regresion-multiple', 'Regresión múltiple y modelos predictivos', 'black', ['A'], 'datos', 'Construir y validar modelos de procesos complejos', () => import('./modules/black/RegresionMultiple')),
  m('transaccional', 'Six Sigma transaccional (servicios)', 'black', ['Todas'], 'datos', 'DMAIC aplicado a un call center', () => import('./modules/black/Transaccional')),
  m('des', 'Simulación de eventos discretos (DES)', 'black', ['I'], 'linea', 'Gemelo digital: colas, recursos y tiempos aleatorios', () => import('./modules/black/Des')),
  m('toc', 'Teoría de restricciones (TOC)', 'black', ['A', 'I'], 'linea', 'Identificar y explotar el cuello de botella', () => import('./modules/black/Toc')),
  m('gestion-cambio', 'Gestión del cambio y liderazgo', 'black', ['C'], 'roles', 'Sostenibilidad organizacional de la mejora', () => import('./modules/black/GestionCambio')),
  m('dfss', 'DFSS / DMADV', 'black', ['Todas'], 'roles', 'Diseñar productos y procesos con calidad desde el origen', () => import('./modules/black/Dfss')),

  // 4. Ingeniería Industrial
  m('pronosticos', 'Pronóstico de demanda', 'ie', ['Planeación'], 'datos', 'Predecir la demanda y medir el error', () => import('./modules/ie/Pronosticos')),
  m('mrp', 'MRP / MRP II', 'ie', ['Planeación'], 'datos', 'Planificar materiales y capacidad', () => import('./modules/ie/Mrp')),
  m('inventarios', 'Gestión de inventarios (EOQ, ROP, SS)', 'ie', ['Logística'], 'datos', 'Optimizar niveles de inventario', () => import('./modules/ie/Inventarios')),
  m('layout', 'Distribución de planta (layout, SLP)', 'ie', ['Planta'], 'diagrama', 'Optimizar la distribución física', () => import('./modules/ie/Layout')),
  m('ergonomia', 'Ergonomía (RULA, REBA, NIOSH)', 'ie', ['Ergonomía'], 'diagrama', 'Evaluar riesgo postural y de levantamiento', () => import('./modules/ie/Ergonomia')),
  m('beer-game', 'Cadena de suministro: juego de la cerveza', 'ie', ['Logística'], 'roles', 'Efecto látigo (bullwhip)', () => import('./modules/ie/BeerGame')),
  m('proyectos', 'Gestión de proyectos (Gantt, CPM/PERT)', 'ie', ['Gestión'], 'diagrama', 'Ruta crítica, holguras y riesgo de plazo', () => import('./modules/ie/Proyectos')),
  m('tpm', 'TPM y OEE', 'ie', ['Mantenimiento'], 'linea', 'Disponibilidad, rendimiento y calidad', () => import('./modules/ie/Tpm')),
  m('coq', 'Costos de calidad (COQ)', 'ie', ['Calidad'], 'datos', 'Prevención, evaluación y fallas', () => import('./modules/ie/Coq')),
  m('iso9001', 'ISO 9001 y auditorías', 'ie', ['Sistemas'], 'roles', 'Clasificar hallazgos de auditoría', () => import('./modules/ie/Iso9001')),
]

export const moduleById = (id: string) => MODULES.find((x) => x.id === id)
export const beltById = (id: BeltId) => BELTS.find((b) => b.id === id)!
