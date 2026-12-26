// Motor de simulación de eventos discretos (DES): red de colas con servidores múltiples,
// llegadas aleatorias, ruteo probabilístico, capacidad de cola y abandono.
import { makeRng, sample, type Dist, type RNG } from '../../lib/random'

export interface DesStation {
  id: string
  name: string
  servers: number
  service: Dist
  queueCap?: number // capacidad de cola (Infinity por defecto)
  patience?: number // tiempo medio de paciencia (abandono exponencial)
  routes: { to: string; p: number }[] // 'exit' = sale del sistema
}
export interface DesArrival {
  to: string
  inter: Dist
  /** Multiplicador de tasa por bloque de tiempo (perfil de demanda) */
  profile?: { until: number; factor: number }[]
}
export interface DesModel {
  stations: DesStation[]
  arrivals: DesArrival[]
  horizon: number
  warmup?: number
  seed?: number
}

interface Ev {
  t: number
  kind: 'arr' | 'done' | 'abandon'
  st: string
  ent: number
  src?: number
  server?: number
}

class Heap {
  a: Ev[] = []
  push(e: Ev) {
    const a = this.a
    a.push(e)
    let i = a.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (a[p].t <= a[i].t) break
      ;[a[p], a[i]] = [a[i], a[p]]
      i = p
    }
  }
  pop(): Ev | undefined {
    const a = this.a
    if (!a.length) return undefined
    const top = a[0]
    const last = a.pop()!
    if (a.length) {
      a[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if (l < a.length && a[l].t < a[m].t) m = l
        if (r < a.length && a[r].t < a[m].t) m = r
        if (m === i) break
        ;[a[m], a[i]] = [a[i], a[m]]
        i = m
      }
    }
    return top
  }
}

export interface StationStats {
  id: string
  name: string
  util: number
  avgQueue: number
  maxQueue: number
  avgWait: number
  waitP90: number
  served: number
  balked: number
  abandoned: number
}
export interface DesResult {
  stations: StationStats[]
  throughput: number
  avgSystemTime: number
  systemTimes: number[]
  waits: Record<string, number[]>
  series: { t: number; q: Record<string, number> }[]
  completed: number
  arrived: number
}

export function runDes(model: DesModel, seedOverride?: number): DesResult {
  const rng: RNG = makeRng(seedOverride ?? model.seed ?? 11)
  const warm = model.warmup ?? 0
  const H = model.horizon
  const heap = new Heap()
  const S = new Map(model.stations.map((s) => [s.id, s]))
  type Ent = { id: number; born: number; arrivedAt: number; waiting: boolean; gone: boolean }
  const ents: Ent[] = []
  const state = new Map(
    model.stations.map((s) => [
      s.id,
      {
        queue: [] as number[],
        busy: Array(s.servers).fill(false) as boolean[],
        busyArea: 0,
        qArea: 0,
        lastT: 0,
        maxQ: 0,
        served: 0,
        balked: 0,
        abandoned: 0,
        waits: [] as number[],
      },
    ]),
  )
  const systemTimes: number[] = []
  const series: DesResult['series'] = []
  let arrived = 0
  let completed = 0
  let t = 0
  const nextSeriesStep = H / 120
  let nextSeries = 0

  const rateFactor = (a: DesArrival, time: number) => {
    if (!a.profile) return 1
    for (const p of a.profile) if (time < p.until) return p.factor
    return a.profile[a.profile.length - 1].factor
  }
  const scheduleArrival = (idx: number, from: number) => {
    const a = model.arrivals[idx]
    const f = Math.max(0.01, rateFactor(a, from))
    heap.push({ t: from + sample(rng, a.inter) / f, kind: 'arr', st: a.to, ent: -1, src: idx })
  }
  model.arrivals.forEach((_, i) => scheduleArrival(i, 0))

  const advance = (to: number) => {
    for (const [id, s] of state) {
      const from = Math.max(s.lastT, warm)
      if (to > from) {
        s.busyArea += (s.busy.filter(Boolean).length / S.get(id)!.servers) * (to - from)
        s.qArea += s.queue.length * (to - from)
      }
      s.lastT = to
    }
    while (nextSeries <= to && nextSeries <= H) {
      const q: Record<string, number> = {}
      for (const [id, s] of state) q[id] = s.queue.length + s.busy.filter(Boolean).length
      series.push({ t: nextSeries, q })
      nextSeries += nextSeriesStep
    }
  }

  const route = (stId: string): string => {
    const st = S.get(stId)!
    if (!st.routes.length) return 'exit'
    let u = rng()
    for (const r of st.routes) {
      u -= r.p
      if (u <= 0) return r.to
    }
    return st.routes[st.routes.length - 1].to
  }

  const startService = (stId: string, entId: number, server: number, now: number) => {
    const st = S.get(stId)!
    const s = state.get(stId)!
    s.busy[server] = true
    const e = ents[entId]
    e.waiting = false
    if (now >= warm) s.waits.push(now - e.arrivedAt)
    heap.push({ t: now + sample(rng, st.service), kind: 'done', st: stId, ent: entId, server })
  }

  const arriveAt = (stId: string, entId: number, now: number) => {
    if (stId === 'exit') {
      const e = ents[entId]
      e.gone = true
      if (now >= warm) {
        completed++
        systemTimes.push(now - e.born)
      }
      return
    }
    const st = S.get(stId)!
    const s = state.get(stId)!
    const e = ents[entId]
    e.arrivedAt = now
    const free = s.busy.findIndex((b) => !b)
    if (free >= 0) {
      startService(stId, entId, free, now)
      return
    }
    if (s.queue.length >= (st.queueCap ?? Infinity)) {
      if (now >= warm) s.balked++
      e.gone = true
      return
    }
    e.waiting = true
    s.queue.push(entId)
    s.maxQ = Math.max(s.maxQ, s.queue.length)
    if (st.patience) heap.push({ t: now + sample(rng, { kind: 'exp', mean: st.patience }), kind: 'abandon', st: stId, ent: entId })
  }

  let guard = 0
  while (guard++ < 2_000_000) {
    const ev = heap.pop()
    if (!ev || ev.t > H) break
    advance(ev.t)
    t = ev.t
    if (ev.kind === 'arr') {
      const id = ents.length
      ents.push({ id, born: t, arrivedAt: t, waiting: false, gone: false })
      if (t >= warm) arrived++
      arriveAt(ev.st, id, t)
      scheduleArrival(ev.src!, t)
    } else if (ev.kind === 'done') {
      const s = state.get(ev.st)!
      s.busy[ev.server!] = false
      if (t >= warm) s.served++
      // siguiente de la cola
      while (s.queue.length) {
        const nxt = s.queue.shift()!
        if (ents[nxt].gone || !ents[nxt].waiting) continue
        startService(ev.st, nxt, ev.server!, t)
        break
      }
      arriveAt(route(ev.st), ev.ent, t)
    } else if (ev.kind === 'abandon') {
      const e = ents[ev.ent]
      if (e.waiting && !e.gone) {
        const s = state.get(ev.st)!
        const qi = s.queue.indexOf(ev.ent)
        if (qi >= 0) s.queue.splice(qi, 1)
        e.gone = true
        e.waiting = false
        if (t >= warm) s.abandoned++
      }
    }
  }
  advance(H)
  const span = Math.max(1e-9, H - warm)
  const stations: StationStats[] = model.stations.map((st) => {
    const s = state.get(st.id)!
    const w = [...s.waits].sort((a, b) => a - b)
    return {
      id: st.id,
      name: st.name,
      util: s.busyArea / span,
      avgQueue: s.qArea / span,
      maxQueue: s.maxQ,
      avgWait: w.length ? w.reduce((a, b) => a + b, 0) / w.length : 0,
      waitP90: w.length ? w[Math.floor(w.length * 0.9)] : 0,
      served: s.served,
      balked: s.balked,
      abandoned: s.abandoned,
    }
  })
  return {
    stations,
    throughput: completed / span,
    avgSystemTime: systemTimes.length ? systemTimes.reduce((a, b) => a + b, 0) / systemTimes.length : 0,
    systemTimes,
    waits: Object.fromEntries(model.stations.map((s) => [s.id, state.get(s.id)!.waits])),
    series,
    completed,
    arrived,
  }
}

/** Probabilidad de espera en M/M/c (Erlang C) */
export function erlangC(lambda: number, mu: number, c: number): number {
  const a = lambda / mu
  const rho = a / c
  if (rho >= 1) return 1
  let sumTerm = 0
  let term = 1
  for (let k = 0; k < c; k++) {
    if (k > 0) term *= a / k
    sumTerm += term
  }
  const last = (term * a) / c / (1 - rho)
  return last / (sumTerm + last)
}

/** Métricas teóricas M/M/c */
export function mmc(lambda: number, mu: number, c: number) {
  const rho = lambda / (c * mu)
  if (rho >= 1) return { rho, pw: 1, wq: Infinity, lq: Infinity, w: Infinity, l: Infinity }
  const pw = erlangC(lambda, mu, c)
  const wq = pw / (c * mu - lambda)
  return { rho, pw, wq, lq: lambda * wq, w: wq + 1 / mu, l: lambda * (wq + 1 / mu) }
}
