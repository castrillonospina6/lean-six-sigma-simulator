// Núcleo de cálculo MRP: explosión de la lista de materiales, registros por artículo, dimensionamiento de lotes y carga de capacidad.
export const WEEKS = 8

export type Rule = 'L4L' | 'FOQ' | 'EOQ' | 'POQ'
export interface Item {
  id: string
  name: string
  unit: string
  level: number
  lt: number
  onHand: number
  ss: number
  sr: number[] // recepciones programadas por semana (índice 0 = semana 1)
  S: number // costo por pedido o preparación
  H: number // costo de mantener por unidad y semana
  parents: { id: string; qty: number }[]
  press?: { perUnit: number; setup: number }
}
export interface Plan {
  rule: Rule
  q: number // FOQ
  p: number // POQ periodos
}
export interface Record_ {
  gross: number[]
  sr: number[]
  proj: number[]
  net: number[]
  receipt: number[]
  release: number[]
  pastDue: number
  orders: number
  holding: number
  ordering: number
  eoq: number
}

export const MPS = [120, 150, 0, 200, 180, 0, 220, 160]
export const PRESS_CAP = 10.5

export const ITEMS: Item[] = [
  { id: 'A', name: 'Ensamble CX-200', unit: 'u', level: 0, lt: 1, onHand: 130, ss: 0, sr: [0, 0, 0, 0, 0, 0, 0, 0], S: 0, H: 0, parents: [] },
  {
    id: 'B',
    name: 'Carcasa superior',
    unit: 'u',
    level: 1,
    lt: 1,
    onHand: 150,
    ss: 0,
    sr: [0, 0, 0, 0, 0, 0, 0, 0],
    S: 180,
    H: 0.4,
    parents: [{ id: 'A', qty: 1 }],
    press: { perUnit: 0.012, setup: 1.2 },
  },
  {
    id: 'C',
    name: 'Carcasa inferior',
    unit: 'u',
    level: 1,
    lt: 1,
    onHand: 100,
    ss: 0,
    sr: [100, 0, 0, 0, 0, 0, 0, 0],
    S: 180,
    H: 0.45,
    parents: [{ id: 'A', qty: 1 }],
    press: { perUnit: 0.014, setup: 1.2 },
  },
  { id: 'D', name: 'Empaque de silicona', unit: 'u', level: 1, lt: 2, onHand: 300, ss: 20, sr: [0, 0, 0, 0, 0, 0, 0, 0], S: 60, H: 0.1, parents: [{ id: 'A', qty: 1 }] },
  { id: 'E', name: 'Tornillo M3', unit: 'u', level: 1, lt: 3, onHand: 2000, ss: 0, sr: [0, 1000, 0, 0, 0, 0, 0, 0], S: 40, H: 0.002, parents: [{ id: 'A', qty: 4 }] },
  {
    id: 'F',
    name: 'Resina ABS',
    unit: 'kg',
    level: 2,
    lt: 2,
    onHand: 60,
    ss: 10,
    sr: [50, 0, 0, 0, 0, 0, 0, 0],
    S: 90,
    H: 0.05,
    parents: [
      { id: 'B', qty: 0.12 },
      { id: 'C', qty: 0.15 },
    ],
  },
]

export function record(item: Item, gross: number[], plan: Plan): Record_ {
  const n = WEEKS
  const proj: number[] = []
  const net = Array(n).fill(0)
  const receipt = Array(n).fill(0)
  const release = Array(n).fill(0)
  let pastDue = 0
  const avgD = gross.reduce((a, b) => a + b, 0) / n
  const eoq = item.H > 0 ? Math.max(1, Math.round(Math.sqrt((2 * avgD * item.S) / item.H))) : Math.ceil(avgD)
  let p = item.onHand
  for (let t = 0; t < n; t++) {
    let avail = p + item.sr[t] - gross[t]
    if (avail < item.ss - 1e-9) {
      const need = item.ss - avail
      net[t] = need
      let qty = need
      if (plan.rule === 'FOQ') qty = Math.ceil(need / Math.max(1, plan.q)) * Math.max(1, plan.q)
      else if (plan.rule === 'EOQ') qty = Math.ceil(need / eoq) * eoq
      else if (plan.rule === 'POQ') {
        for (let k = t + 1; k < Math.min(n, t + Math.max(1, plan.p)); k++) qty += gross[k] - item.sr[k]
        qty = Math.max(need, qty)
      }
      qty = item.unit === 'kg' ? Math.ceil(qty * 10) / 10 : Math.ceil(qty)
      receipt[t] = qty
      avail += qty
      const r = t - item.lt
      if (r < 0) pastDue += qty
      else release[r] += qty
    }
    proj.push(avail)
    p = avail
  }
  const orders = receipt.filter((x) => x > 0).length
  return { gross, sr: item.sr, proj, net, receipt, release, pastDue, orders, holding: item.H * proj.reduce((s, v) => s + Math.max(0, v), 0), ordering: item.S * orders, eoq }
}

export function runMrp(plans: Record<string, Plan>) {
  const recs: Record<string, Record_> = {}
  const order = [...ITEMS].sort((a, b) => a.level - b.level)
  for (const it of order) {
    const gross = it.level === 0 ? MPS : Array.from({ length: WEEKS }, (_, t) => it.parents.reduce((s, pa) => s + (recs[pa.id]?.release[t] ?? 0) * pa.qty, 0))
    recs[it.id] = record(it, gross, it.id === 'A' ? { rule: 'L4L', q: 0, p: 1 } : plans[it.id])
  }
  const load = Array.from({ length: WEEKS }, (_, t) =>
    ITEMS.filter((i) => i.press).reduce((s, i) => s + (recs[i.id].release[t] > 0 ? i.press!.setup + i.press!.perUnit * recs[i.id].release[t] : 0), 0),
  )
  const cost = ITEMS.reduce((s, i) => s + recs[i.id].holding + recs[i.id].ordering, 0)
  const pastDue = ITEMS.reduce((s, i) => s + recs[i.id].pastDue, 0)
  const over = load.filter((l) => l > PRESS_CAP + 1e-9).length
  return { recs, load, cost, pastDue, over }
}

export const PLAN_OPTIONS: Plan[] = [
  { rule: 'L4L', q: 0, p: 1 },
  { rule: 'EOQ', q: 0, p: 1 },
  { rule: 'POQ', q: 0, p: 2 },
  { rule: 'POQ', q: 0, p: 3 },
  { rule: 'POQ', q: 0, p: 4 },
]
export function bestPlan() {
  const ids = ITEMS.filter((i) => i.level > 0).map((i) => i.id)
  let best = { cost: Infinity, plans: {} as Record<string, Plan> }
  const rec = (k: number, cur: Record<string, Plan>) => {
    if (k === ids.length) {
      const r = runMrp(cur)
      if (r.pastDue === 0 && r.over === 0 && r.cost < best.cost) best = { cost: r.cost, plans: { ...cur } }
      return
    }
    for (const o of PLAN_OPTIONS) rec(k + 1, { ...cur, [ids[k]]: o })
  }
  rec(0, {})
  return best
}
