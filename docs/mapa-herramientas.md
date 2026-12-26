# Mapa de herramientas: Lean Six Sigma e Ingeniería Industrial

Documento de diseño original del simulador.

Este mapa organiza las herramientas por **nivel de cinturón** y **fase DMAIC**, e incluye para cada una **la mecánica de simulación que permite practicarla** para poder practicarse de forma virtual (no solo leerse en un curso).

---

## 0. Fundamentos transversales (todos los niveles)

| Herramienta                                      | Qué enseña                                              | Tipo de simulación necesaria                                                                                 |
| ------------------------------------------------ | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Historia y filosofía Lean (Toyota, TPS)          | Contexto y pensamiento Lean                             | Contenido narrativo / línea de tiempo interactiva                                                            |
| Los 8 desperdicios (Muda, Muri, Mura)            | Identificar desperdicio en un proceso                   | Video/animación de línea de producción donde el usuario debe "clickear" y clasificar el desperdicio que ve   |
| DMAIC (Definir-Medir-Analizar-Mejorar-Controlar) | Estructura de proyecto de mejora                        | Simulador de "proyecto guiado": el usuario avanza por fases con un caso real, tomando decisiones en cada una |
| Voz del Cliente (VOC) / CTQ                      | Traducir necesidades del cliente en requisitos medibles | Ejercicio interactivo: leer quejas/encuestas simuladas y construir un árbol CTQ                              |
| SIPOC                                            | Mapear un proceso a alto nivel                          | Editor tipo diagrama arrastrar-soltar (proveedor-entrada-proceso-salida-cliente)                             |

---

## 1. Nivel White / Yellow Belt — Fundamentos y herramientas de campo

| Herramienta                                                 | Fase DMAIC      | Qué enseña                                           | Tipo de simulación necesaria                                                                                                                                     |
| ----------------------------------------------------------- | --------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5S (Clasificar, Ordenar, Limpiar, Estandarizar, Disciplina) | Mejorar/Control | Organización del puesto de trabajo                   | Juego visual: escritorio/estación de trabajo desordenada que el usuario debe reorganizar arrastrando objetos, con puntaje                                        |
| Diagrama de Ishikawa (Causa-Efecto / espina de pescado)     | Analizar        | Buscar causas raíz                                   | Editor interactivo de diagrama con banco de "pistas" (datos del caso) que el usuario debe ubicar en la categoría correcta                                        |
| 5 Porqués                                                   | Analizar        | Root cause analysis simple                           | Chat/diálogo guiado tipo árbol de decisión con un caso narrado                                                                                                   |
| Diagrama de flujo de proceso                                | Definir/Medir   | Documentar un proceso paso a paso                    | Editor de flowchart tipo drag-and-drop con validación automática                                                                                                 |
| Hoja de verificación (Check sheet)                          | Medir           | Recolección estructurada de datos                    | Simulación de "planta en vivo" (video o animación) donde el usuario debe registrar eventos en tiempo real                                                        |
| Estudio de tiempos (cronometraje)                           | Medir           | Medir tiempos de ciclo reales                        | **Cronómetro virtual sobre video/animación de una tarea repetitiva**, con vueltas, cálculo de tiempo normal y tiempo estándar (incluye tolerancias)              |
| Estudio de movimientos (Therbligs)                          | Medir/Mejorar   | Optimizar micro-movimientos de una tarea manual      | Video de una tarea manual descompuesto en clips; el usuario clasifica cada movimiento y propone eliminación de pasos innecesarios                                |
| Diagrama de espagueti                                       | Analizar        | Visualizar recorridos y desplazamientos innecesarios | Plano 2D interactivo donde el usuario traza la ruta observada y luego rediseña el layout                                                                         |
| Value Stream Mapping (VSM) — estado actual                  | Medir/Analizar  | Mapear flujo de material e información               | Editor VSM con íconos estándar, arrastrar procesos, ingresar tiempos de ciclo/espera y que calcule automáticamente lead time y % valor agregado                  |
| VSM — estado futuro                                         | Mejorar         | Rediseñar el flujo eliminando desperdicio            | Mismo editor, en modo "reto": el usuario debe reducir el lead time total moviendo/eliminando pasos                                                               |
| Kanban / sistema pull                                       | Mejorar/Control | Producción jalada vs empujada                        | Simulador de línea con tarjetas kanban configurables (tamaño de lote, número de tarjetas) mostrando el efecto en inventario y tiempo de respuesta en tiempo real |
| Poka-Yoke (a prueba de errores)                             | Mejorar         | Prevención de errores en el proceso                  | Escenario de "encuentra el punto de falla" en una estación simulada y diseña un mecanismo a prueba de error                                                      |
| Gestión visual (Andon, tableros)                            | Control         | Comunicación visual del estado del proceso           | Dashboard simulado en vivo donde el usuario reacciona a alertas Andon                                                                                            |

---

## 2. Nivel Green Belt — Análisis estadístico y mejora de procesos

| Herramienta                                        | Fase DMAIC       | Qué enseña                                           | Tipo de simulación necesaria                                                                                                                |
| -------------------------------------------------- | ---------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Project Charter                                    | Definir          | Definir alcance, objetivo, equipo                    | Formulario guiado con validación (plantilla interactiva basada en un caso)                                                                  |
| Matriz de priorización / Pareto                    | Definir/Analizar | Enfocar esfuerzos en el 80/20                        | Generador de gráfico de Pareto a partir de datos del caso; el usuario decide dónde enfocar el proyecto                                      |
| Capacidad de proceso (Cp, Cpk, Pp, Ppk)            | Medir/Analizar   | Evaluar si un proceso cumple especificaciones        | Simulador que genera datos con distinta variación/centrado; el usuario calcula e interpreta los índices, y ve el histograma cambiar en vivo |
| Gráficos de control (SPC): X-bar/R, p, c, u        | Medir/Control    | Monitorear variación de un proceso en el tiempo      | Feed de datos "en vivo" (simulado) donde el usuario detecta causas especiales de variación conforme aparecen puntos fuera de control        |
| MSA (Análisis del Sistema de Medición) / Gage R&R  | Medir            | Confiabilidad del instrumento de medición            | Simulación de múltiples operarios midiendo la misma pieza varias veces, con variabilidad configurable, para calcular R&R                    |
| Pruebas de hipótesis (t-test, ANOVA, chi-cuadrado) | Analizar         | Comparar procesos/grupos estadísticamente            | Generador de datasets sintéticos de dos o más "líneas/turnos"; el usuario elige la prueba correcta e interpreta el p-valor                  |
| Correlación y regresión                            | Analizar         | Relación entre variables de entrada y salida         | Scatter plot interactivo con datos del caso; el usuario ajusta variables X para predecir Y                                                  |
| Diseño de Experimentos (DOE) básico                | Mejorar          | Probar combinaciones de factores eficientemente      | Simulador de "planta de pruebas": el usuario elige niveles de 2-3 factores, corre la simulación y ve el resultado (rendimiento, defectos)   |
| FMEA (Análisis de Modo y Efecto de Falla)          | Analizar/Mejorar | Priorizar riesgos por severidad×ocurrencia×detección | Editor de matriz FMEA con un caso preexistente donde el usuario completa y prioriza                                                         |
| Balanceo de líneas                                 | Mejorar          | Distribuir carga de trabajo entre estaciones         | Simulador de línea con estaciones configurables; el usuario redistribuye tareas y ve el efecto en el cuello de botella y takt time          |
| SMED (cambio rápido de referencia)                 | Mejorar          | Reducir tiempos de setup/cambio de producto          | Simulación de video de un cambio de molde/herramienta; el usuario reclasifica actividades en internas/externas y rediseña la secuencia      |
| Plan de control                                    | Control          | Sostener la mejora en el tiempo                      | Formulario/plantilla interactiva ligada a las variables críticas identificadas en el caso                                                   |

---

## 3. Nivel Black Belt — Estadística avanzada y liderazgo de proyectos complejos

| Herramienta                                                             | Fase DMAIC       | Qué enseña                                                    | Tipo de simulación necesaria                                                                                                                                                |
| ----------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DOE avanzado (factorial completo, fraccionado, superficie de respuesta) | Mejorar          | Optimización multivariable                                    | Simulador de "planta virtual" con múltiples factores continuos e interacción entre ellos; el usuario optimiza una función de respuesta con presupuesto limitado de corridas |
| Regresión múltiple y modelos predictivos                                | Analizar         | Modelar procesos complejos                                    | Dataset grande simulado; el usuario construye y valida un modelo, compara R² ajustado                                                                                       |
| Six Sigma para transaccional/servicios                                  | Todas            | Aplicar DMAIC fuera de manufactura                            | Caso simulado de un proceso de servicio (ej. call center, banco) con las mismas herramientas aplicadas a datos de tiempo de espera/errores                                  |
| Simulación de eventos discretos (DES)                                   | Mejorar          | Modelar sistemas complejos antes de implementar cambios       | Motor de simulación tipo "gemelo digital" simplificado (colas, recursos, tiempos aleatorios) donde el usuario prueba escenarios sin tocar la planta real                    |
| Teoría de restricciones (TOC)                                           | Analizar/Mejorar | Identificar y explotar el cuello de botella del sistema       | Simulador de línea con múltiples estaciones de capacidad variable; el usuario aplica los 5 pasos de TOC y ve el throughput del sistema                                      |
| Gestión del cambio / liderazgo de proyectos LSS                         | Control          | Sostenibilidad organizacional de la mejora                    | Simulación de "stakeholders" con diálogos de resistencia al cambio que el usuario debe gestionar                                                                            |
| Diseño para Six Sigma (DFSS) / DMADV                                    | Todas            | Diseñar procesos/productos nuevos con calidad desde el origen | Caso guiado de diseño de un nuevo producto/servicio con checkpoints de validación                                                                                           |

---

## 4. Herramientas generales de Ingeniería Industrial (complementarias a LSS)

| Herramienta                                                                       | Área                     | Qué enseña                                                 | Tipo de simulación necesaria                                                                                               |
| --------------------------------------------------------------------------------- | ------------------------ | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Pronóstico de demanda (promedio móvil, suavización exponencial, series de tiempo) | Planeación               | Predecir demanda futura                                    | Dataset histórico simulado; el usuario elige el método y compara error de pronóstico (MAD, MAPE)                           |
| MRP / MRP II                                                                      | Planeación de producción | Planificar materiales y capacidad                          | Simulador tipo hoja de cálculo dinámica: el usuario ingresa demanda y ve explosión de materiales, órdenes sugeridas        |
| Gestión de inventarios (EOQ, punto de reorden, stock de seguridad)                | Logística                | Optimizar niveles de inventario                            | Simulador con demanda variable donde el usuario ajusta política de inventario y ve costos totales, quiebres de stock       |
| Diseño y distribución de planta (layout, SLP)                                     | Ingeniería de planta     | Optimizar distribución física                              | Editor de layout tipo drag-and-drop con cálculo automático de distancias recorridas y costo de manejo de materiales        |
| Ergonomía (evaluación RULA/REBA, NIOSH)                                           | Seguridad/Ergonomía      | Evaluar riesgo postural y de carga                         | Modelo humano 3D/2D interactivo donde el usuario ajusta postura y calcula el score de riesgo                               |
| Cadena de suministro / efecto látigo (bullwhip)                                   | Logística                | Entender amplificación de variabilidad en la cadena        | Adaptación del "Beer Game": el usuario juega un rol (retail, mayorista, fábrica) y toma decisiones de pedido cada "semana" |
| Gestión de proyectos (Gantt, CPM/PERT, ruta crítica)                              | Gestión                  | Planificar y controlar proyectos                           | Editor de red de actividades donde el usuario calcula holguras y ruta crítica, y ve el efecto de retrasos simulados        |
| Mantenimiento Productivo Total (TPM)                                              | Mantenimiento            | OEE (disponibilidad, rendimiento, calidad)                 | Simulador de máquina con fallas aleatorias configurables; el usuario aplica mantenimiento preventivo y ve el OEE mejorar   |
| Costos de calidad (COQ)                                                           | Calidad                  | Costos de prevención, evaluación, fallas internas/externas | Caso financiero simulado donde el usuario reclasifica costos y ve el impacto de invertir en prevención                     |
| Normas ISO 9001 / auditorías de calidad                                           | Sistemas de gestión      | Cumplimiento y mejora continua                             | Simulación de auditoría con "hallazgos" que el usuario debe clasificar como no conformidad mayor/menor                     |

---

## Motores de simulación reutilizables

Las herramientas se agrupan por el tipo de mecánica que necesitan, no una por una. De ahí salen los motores del código (rutas relativas a `src/`):

- **Motor de línea de producción** (`engines/line`): estudio de tiempos, balanceo de líneas, kanban, SMED, TOC, TPM y OEE.
- **Motor de editor de diagramas** (`engines/diagram`): VSM, SIPOC, diagrama de flujo, layout, Ishikawa y FMEA.
- **Motor de datos y estadística** (`lib/stats`, `lib/doe`, `engines/charts`): SPC, capacidad de proceso, pruebas de hipótesis, DOE y regresión.
- **Motor de juego de roles y decisiones** (`engines/roleplay`): DMAIC guiado, gestión del cambio y auditorías.
- **Motor de eventos discretos** (`engines/des`): colas, Six Sigma transaccional y redes de procesos.
