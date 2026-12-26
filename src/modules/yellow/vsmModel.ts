// Modelo de datos y métricas del Value Stream Map
export interface VsmProcess {
  id: string
  name: string
  ct: number // s
  co: number // min
  uptime: number // %
  ops: number
  kind?: 'push' | 'fifo' | 'super' // cómo recibe material del anterior
  kaizen?: string
}
export interface VsmData {
  demandMonth: number
  daysMonth: number
  availPerDay: number // s
  supplier: string
  customer: string
  supplierFreq: string
  customerFreq: string
  processes: VsmProcess[]
  inventory: number[] // piezas; length = processes.length + 1 (antes del primero ... después del último)
}

export const CASE: VsmData = {
  demandMonth: 18400,
  daysMonth: 20,
  availPerDay: 54000,
  supplier: 'Resinas del Pacífico',
  customer: 'Ensambladora de lavadoras',
  supplierFreq: 'Semanal',
  customerFreq: 'Diario',
  processes: [
    { id: 'p1', name: 'Inyección', ct: 42, co: 95, uptime: 85, ops: 1, kind: 'push' },
    { id: 'p2', name: 'Refilado', ct: 35, co: 0, uptime: 100, ops: 1, kind: 'push' },
    { id: 'p3', name: 'Ensamble', ct: 62, co: 10, uptime: 95, ops: 2, kind: 'push' },
    { id: 'p4', name: 'Inspección', ct: 28, co: 0, uptime: 100, ops: 1, kind: 'push' },
    { id: 'p5', name: 'Empaque', ct: 20, co: 5, uptime: 100, ops: 1, kind: 'push' },
  ],
  inventory: [4600, 2760, 1840, 920, 460, 3680],
}

export function vsmMetrics(d: VsmData) {
  const daily = d.demandMonth / d.daysMonth
  const takt = d.availPerDay / daily
  const invDays = d.inventory.map((q) => q / daily)
  const leadDays = invDays.reduce((a, b) => a + b, 0)
  const va = d.processes.reduce((s, p) => s + p.ct, 0)
  const pce = va / (leadDays * d.availPerDay + va)
  const overTakt = d.processes.filter((p) => p.ct > takt)
  return { daily, takt, invDays, leadDays, va, pce, overTakt, ops: d.processes.reduce((s, p) => s + p.ops, 0) }
}
