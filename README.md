<div align="center">

<img src="public/og-image.png" alt="" width="88" height="88" />

# Planta LSS

**Simulador gratuito y de código abierto para aprender Lean Six Sigma e Ingeniería Industrial practicando, no solo leyendo.**

47 herramientas, desde 5S hasta DOE con superficie de respuesta, cada una con teoría, fórmulas y un simulador con reto y puntaje.

[![CI](https://github.com/castrillonospina6/lean-six-sigma-simulator/actions/workflows/ci.yml/badge.svg)](https://github.com/castrillonospina6/lean-six-sigma-simulator/actions/workflows/ci.yml)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-15233f.svg)](LICENSE)
[![Demo en vivo](https://img.shields.io/badge/demo-en%20vivo-f2b705.svg)](https://castrillonospina6.github.io/lean-six-sigma-simulator/)
[![PRs bienvenidos](https://img.shields.io/badge/PRs-bienvenidos-2f855a.svg)](CONTRIBUTING.md)

[**Abrir la demo**](https://castrillonospina6.github.io/lean-six-sigma-simulator/) · [Contribuir](CONTRIBUTING.md) · [Hoja de ruta](ROADMAP.md) · [English](README.en.md)

<img src="docs/screenshots/home.png" alt="Mapa de herramientas de Planta LSS organizado por cinturón y fase DMAIC" width="860" />

</div>

## ¿Por qué existe?

Los cursos de Lean Six Sigma suelen explicar las herramientas con diapositivas y ejercicios en papel. El problema es que un gráfico de control, un balanceo de línea o un sistema kanban se entienden de verdad cuando los ves comportarse: cuando el proceso se sale de control en tiempo real, cuando la línea se bloquea o cuando el inventario explota en el juego de la cerveza.

Planta LSS pone todas las herramientas sobre un mismo caso, **Termoplásticos Andinos y su carcasa CX-200**, para que cada decisión tenga consecuencias medibles. Funciona en el navegador, sin instalar nada y sin crear cuenta.

## Qué incluye

| Nivel                          | Herramientas                                                                                                                                                                                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Fundamentos** (5)            | Historia y filosofía Lean (TPS), 8 desperdicios, DMAIC guiado, VOC y árbol CTQ, SIPOC                                                                                                                                                                       |
| **White / Yellow Belt** (13)   | 5S, Ishikawa, 5 porqués, diagrama de flujo, hoja de verificación, estudio de tiempos, Therbligs, diagrama de espagueti, VSM actual y futuro, Kanban, Poka-Yoke, Andon                                                                                       |
| **Green Belt** (12)            | Project Charter, Pareto y priorización, capacidad (Cp, Cpk, Pp, Ppk), gráficos de control (X̄-R, I-MR, p, c, u), Gage R&R, pruebas de hipótesis (t, ANOVA, χ²), regresión, DOE básico, FMEA, balanceo de líneas, SMED, plan de control                       |
| **Black Belt** (7)             | DOE avanzado (fraccionado y superficie de respuesta), regresión múltiple con VIF, Six Sigma transaccional con Erlang C, simulación de eventos discretos, Teoría de Restricciones, gestión del cambio (ADKAR), DFSS (QFD, Pugh, tolerancias por Monte Carlo) |
| **Ingeniería Industrial** (10) | Pronósticos, MRP con capacidad, inventarios (EOQ, ROP, políticas), distribución de planta (SLP, CRAFT), ergonomía (RULA, REBA, NIOSH), juego de la cerveza, proyectos (CPM, PERT, compresión), TPM y OEE, costos de calidad, ISO 9001                       |

Además: mapa de herramientas por cinturón y fase DMAIC, seguimiento del progreso exportable a CSV y glosario de fórmulas.

<table>
  <tr>
    <td><img src="docs/screenshots/spc.png" alt="Simulador de gráficos de control X-barra R con límites y fase II" /></td>
    <td><img src="docs/screenshots/ergonomia.png" alt="Evaluación ergonómica RULA y REBA con figura humana ajustable" /></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/kanban.png" alt="Simulación de una línea de producción con kanban" /></td>
    <td><img src="docs/screenshots/capacidad.png" alt="Análisis de capacidad de proceso con histograma y Cpk" /></td>
  </tr>
</table>

## Para quién es

- **Estudiantes de ingeniería industrial** que quieren practicar antes del examen o del proyecto de grado.
- **Docentes** que buscan una dinámica de clase lista: cada módulo tiene un reto con puntaje de 0 a 100 y se aprueba con 70.
- **Profesionales en certificación** Yellow, Green o Black Belt que quieren repasar con datos y no solo con definiciones.

## Empezar en local

Necesitas [Node.js](https://nodejs.org/) 20.19 o superior.

```bash
git clone https://github.com/castrillonospina6/lean-six-sigma-simulator.git
cd lean-six-sigma-simulator
npm install
npm run dev
```

Abre la dirección que muestra la terminal (por defecto http://localhost:5173).

| Comando           | Qué hace                                                                   |
| ----------------- | -------------------------------------------------------------------------- |
| `npm run dev`     | Servidor de desarrollo con recarga en caliente                             |
| `npm run build`   | Verifica tipos y genera la versión de producción en `dist/`                |
| `npm run preview` | Sirve la versión de producción para probarla                               |
| `npm test`        | Pruebas unitarias de los motores de cálculo                                |
| `npm run check`   | Tipos, lint, formato y pruebas: lo mismo que corre la integración continua |

## Cómo está hecho

React 19, TypeScript y Vite. Sin backend: el progreso se guarda en el navegador de cada usuario. Los cálculos estadísticos, de colas y de simulación están implementados en el propio proyecto y tienen pruebas contra valores de referencia.

```
src/
├── catalog.ts        Registro de las 47 herramientas (nombre, cinturón, fase, carga diferida)
├── components/       Interfaz común: paneles, indicadores, pestañas, quiz, puntaje
├── engines/          Motores reutilizables
│   ├── line/         Línea de producción por pasos de tiempo (push, pull, fallas)
│   ├── des/          Eventos discretos y fórmulas de colas (M/M/c, Erlang C)
│   ├── diagram/      Editor de diagramas arrastrables
│   ├── roleplay/     Juego de roles con decisiones e indicadores
│   └── charts/       Gráficos SVG propios
├── lib/              Estadística, DOE, números aleatorios reproducibles
├── modules/          Un archivo por herramienta, agrupados por cinturón
├── pages/            Inicio, progreso y glosario
└── store/            Progreso del usuario (zustand con persistencia local)
```

## Contribuir

Hay mucho por hacer y cualquier ayuda cuenta: corregir una fórmula, mejorar una explicación, traducir, proponer una herramienta nueva o crear un simulador completo. Empieza por la [guía de contribución](CONTRIBUTING.md) y busca los issues marcados como [`good first issue`](https://github.com/castrillonospina6/lean-six-sigma-simulator/labels/good%20first%20issue).

Si eres docente o profesional y encuentras un error conceptual, abre un issue con la plantilla **Error conceptual**: esa revisión es tan valiosa como el código.

## Hoja de ruta

Lo próximo está en [ROADMAP.md](ROADMAP.md): importar datos propios desde CSV o Excel, proyecto integrador DMAIC, examen por cinturón, versión en inglés y más casos de otras industrias.

## Licencia

[MIT](LICENSE). Puedes usarlo en clase, modificarlo y redistribuirlo; solo conserva el aviso de licencia.

Si te sirvió, una ⭐ en el repositorio ayuda a que más estudiantes lo encuentren.
