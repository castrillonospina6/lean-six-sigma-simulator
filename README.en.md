<div align="center">

<img src="public/icon-192.png" alt="" width="88" height="88" />

# Planta LSS

**A free, open-source simulator for learning Lean Six Sigma and Industrial Engineering by doing.**

47 tools, from 5S to response-surface DOE, each with theory, formulas and an interactive simulator with a scored challenge.

[![CI](https://github.com/castrillonospina6/lean-six-sigma-simulator/actions/workflows/ci.yml/badge.svg)](https://github.com/castrillonospina6/lean-six-sigma-simulator/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-15233f.svg)](LICENSE)
[![Live demo](https://img.shields.io/badge/demo-live-f2b705.svg)](https://castrillonospina6.github.io/lean-six-sigma-simulator/)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-2f855a.svg)](CONTRIBUTING.md)

[**Open the demo**](https://castrillonospina6.github.io/lean-six-sigma-simulator/) · [Contributing](CONTRIBUTING.md) · [Roadmap](ROADMAP.md) · [Español](README.md)

<img src="docs/screenshots/home.png" alt="Planta LSS tool map organized by belt and DMAIC phase" width="860" />

</div>

> The interface is currently in Spanish. An English translation is on the [roadmap](ROADMAP.md), and help is very welcome.

## Why

Lean Six Sigma is usually taught with slides and paper exercises. But a control chart, a line-balancing problem or a kanban loop only really clicks when you watch it behave: the process drifting out of control in real time, the line starving, the inventory exploding in the beer game.

Planta LSS runs every tool on the same case, a plastics plant making the CX-200 housing, so each decision has measurable consequences. It runs in the browser, with no install and no account.

## What's inside

| Level                           | Tools                                                                                                                                                                                                                                    |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Foundations** (5)             | Lean history (TPS), the 8 wastes, guided DMAIC, VOC and CTQ tree, SIPOC                                                                                                                                                                  |
| **White / Yellow Belt** (13)    | 5S, Ishikawa, 5 Whys, process flowchart, check sheet, time study, Therbligs, spaghetti diagram, current and future-state VSM, Kanban, Poka-Yoke, Andon                                                                                   |
| **Green Belt** (12)             | Project charter, Pareto, process capability (Cp, Cpk, Pp, Ppk), control charts (X̄-R, I-MR, p, c, u), Gage R&R, hypothesis tests (t, ANOVA, χ²), regression, basic DOE, FMEA, line balancing, SMED, control plan                          |
| **Black Belt** (7)              | Advanced DOE (fractional, response surface), multiple regression with VIF, transactional Six Sigma with Erlang C, discrete-event simulation, Theory of Constraints, change management (ADKAR), DFSS (QFD, Pugh, Monte Carlo tolerancing) |
| **Industrial Engineering** (10) | Forecasting, capacity-constrained MRP, inventory policies (EOQ, ROP), facility layout (SLP, CRAFT), ergonomics (RULA, REBA, NIOSH), beer game, project management (CPM, PERT, crashing), TPM and OEE, cost of quality, ISO 9001          |

## Run it locally

Requires [Node.js](https://nodejs.org/) 20.19 or later.

```bash
git clone https://github.com/castrillonospina6/lean-six-sigma-simulator.git
cd lean-six-sigma-simulator
npm install
npm run dev
```

`npm run check` runs type checking, lint, formatting and unit tests, the same as CI.

## Built with

React 19, TypeScript and Vite. No backend: progress is stored in the user's browser. The statistics, queueing and simulation engines are implemented in the project and tested against reference values.

## Contributing

Formula fixes, clearer explanations, translations, new tools and new simulators are all welcome. Start with the [contributing guide](CONTRIBUTING.md) and look for issues labeled [`good first issue`](https://github.com/castrillonospina6/lean-six-sigma-simulator/labels/good%20first%20issue).

## License

[MIT](LICENSE).
