// Motor de línea de producción: simulación por pasos de tiempo de una línea serial.
// Soporta empuje (push) y jalón (pull con tarjetas kanban), fallas MTBF/MTTR, desperdicio y demanda del cliente.
import { makeRng, sample, type Dist, type RNG } from '../../lib/random'

export interface StationCfg {
  name: string
  ct: Dist // tiempo de proceso por unidad
  mtbf?: number // tiempo medio entre fallas (mientras trabaja)
  mttr?: number
  scrap?: number // probabilidad de defecto
  servers?: number
}

export interface LineCfg {
  stations: StationCfg[]
  mode: 'push' | 'pull'
  /** Push: capacidad de buffers entre estaciones (length = n-1) y del almacén final. Pull: tarjetas kanban por lazo (length = n). */
  limits: number[]
  /** Push: intervalo de liberación de material (null = siempre hay material). */
  release?: Dist | null
  /** Intervalo entre pedidos del cliente (null = el cliente se lleva todo lo producido). */
  demand?: Dist | null
  seed?: number
}

export type StationStatus = 'working' | 'idle' | 'blocked' | 'down' | 'starved'

export interface ServerState {
  remaining: number
  job: number | null // tiempo de liberación de la pieza
  done: boolean
}

export interface StationState {
  servers: ServerState[]
  down: number
  status: StationStatus
  busyTime: number
  blockedTime: number
  starvedTime: number
  downTime: number
  produced: number
  scrapped: number
}

export interface LineSnapshot {
  t: number
  wip: number
  fg: number
  backlog: number
  shipped: number
  avgLead: number
}

export class LineSim {
  cfg: LineCfg
  rng: RNG
  t = 0
  raw: number[] = [] // cola de material liberado (push)
  buffers: number[][] // buffers[i] = salida de estación i (último = producto terminado)
  st: StationState[]
  backlog = 0
  shipped = 0
  ordered = 0
  filledOnTime = 0
  leadSum = 0
  leadN = 0
  nextRelease: number
  nextDemand: number
  history: LineSnapshot[] = []

  constructor(cfg: LineCfg) {
    this.cfg = cfg
    this.rng = makeRng(cfg.seed ?? 7)
    const n = cfg.stations.length
    this.buffers = Array.from({ length: n }, () => [])
    this.st = cfg.stations.map((s) => ({
      servers: Array.from({ length: s.servers ?? 1 }, () => ({ remaining: 0, job: null, done: false })),
      down: 0,
      status: 'idle',
      busyTime: 0,
      blockedTime: 0,
      starvedTime: 0,
      downTime: 0,
      produced: 0,
      scrapped: 0,
    }))
    this.nextRelease = cfg.release ? sample(this.rng, cfg.release) : Infinity
    this.nextDemand = cfg.demand ? sample(this.rng, cfg.demand) : Infinity
  }

  /** Capacidad de salida de la estación i */
  private outCap(i: number): number {
    const { mode, limits } = this.cfg
    if (mode === 'push') return limits[i] ?? Infinity
    // pull: tarjetas del lazo i limitan (piezas en buffer de salida + piezas en proceso en i)
    return limits[i] ?? Infinity
  }

  private inProcess(i: number) {
    return this.st[i].servers.filter((s) => s.job !== null).length
  }

  step(dt = 1) {
    const { stations, mode } = this.cfg
    const n = stations.length
    this.t += dt

    // Liberación de material (push)
    while (this.t >= this.nextRelease) {
      this.raw.push(this.nextRelease)
      this.nextRelease += sample(this.rng, this.cfg.release!)
    }

    // Estaciones de la última a la primera
    for (let i = n - 1; i >= 0; i--) {
      const cfg = stations[i]
      const s = this.st[i]
      if (s.down > 0) {
        s.down -= dt
        s.downTime += dt
        s.status = 'down'
        continue
      }
      let anyWorking = false
      let anyBlocked = false
      let anyStarved = false
      for (const sv of s.servers) {
        if (sv.job !== null && !sv.done) {
          // falla aleatoria
          if (cfg.mtbf && this.rng() < dt / cfg.mtbf) {
            s.down = Math.max(dt, -Math.log(1 - this.rng()) * (cfg.mttr ?? 5))
            s.status = 'down'
            anyWorking = false
            break
          }
          sv.remaining -= dt
          anyWorking = true
          if (sv.remaining <= 0) sv.done = true
        }
        if (sv.job !== null && sv.done) {
          const cap = this.outCap(i)
          const occupancy = mode === 'pull' ? this.buffers[i].length + this.inProcess(i) - 1 : this.buffers[i].length
          if (occupancy < cap || cap === Infinity) {
            if (cfg.scrap && this.rng() < cfg.scrap) s.scrapped++
            else {
              this.buffers[i].push(sv.job)
              s.produced++
            }
            sv.job = null
            sv.done = false
          } else {
            anyBlocked = true
          }
        }
        if (sv.job === null) {
          // tomar material
          const src = i === 0 ? (mode === 'push' && this.cfg.release ? this.raw : null) : this.buffers[i - 1]
          const authorized = mode === 'pull' ? this.buffers[i].length + this.inProcess(i) < this.outCap(i) : true
          if (!authorized) {
            anyBlocked = true
            continue
          }
          if (src === null) {
            sv.job = this.t
          } else if (src.length > 0) {
            sv.job = src.shift()!
          } else {
            anyStarved = true
            continue
          }
          sv.remaining = sample(this.rng, cfg.ct)
          sv.done = false
          anyWorking = true
        }
      }
      if (s.down > 0) continue
      if (anyWorking) {
        s.status = 'working'
        s.busyTime += dt
      } else if (anyBlocked) {
        s.status = 'blocked'
        s.blockedTime += dt
      } else if (anyStarved) {
        s.status = 'starved'
        s.starvedTime += dt
      } else s.status = 'idle'
    }

    // Demanda del cliente
    const fg = this.buffers[n - 1]
    if (this.cfg.demand) {
      while (this.t >= this.nextDemand) {
        this.ordered++
        if (fg.length > 0 && this.backlog === 0) {
          this.ship(fg.shift()!)
          this.filledOnTime++
        } else this.backlog++
        this.nextDemand += sample(this.rng, this.cfg.demand)
      }
      while (this.backlog > 0 && fg.length > 0) {
        this.backlog--
        this.ship(fg.shift()!)
      }
    } else {
      while (fg.length) this.ship(fg.shift()!)
    }
  }

  private ship(release: number) {
    this.shipped++
    this.leadSum += this.t - release
    this.leadN++
  }

  wip(): number {
    return this.raw.length + this.buffers.slice(0, -1).reduce((s, b) => s + b.length, 0) + this.st.reduce((s, x) => s + x.servers.filter((v) => v.job !== null).length, 0)
  }

  snapshot(): LineSnapshot {
    return { t: this.t, wip: this.wip(), fg: this.buffers[this.buffers.length - 1].length, backlog: this.backlog, shipped: this.shipped, avgLead: this.leadN ? this.leadSum / this.leadN : 0 }
  }

  run(until: number, dt = 1, every = 10) {
    while (this.t < until) {
      this.step(dt)
      if (Math.round(this.t / dt) % every === 0) this.history.push(this.snapshot())
    }
    return this
  }

  summary() {
    const T = this.t || 1
    return {
      throughput: this.shipped / T,
      produced: this.st[this.st.length - 1].produced,
      wip: this.wip(),
      avgLead: this.leadN ? this.leadSum / this.leadN : 0,
      serviceLevel: this.ordered ? this.filledOnTime / this.ordered : 1,
      backlog: this.backlog,
      fg: this.buffers[this.buffers.length - 1].length,
      stations: this.st.map((s, i) => ({
        name: this.cfg.stations[i].name,
        util: s.busyTime / T,
        blocked: s.blockedTime / T,
        starved: s.starvedTime / T,
        down: s.downTime / T,
        produced: s.produced,
        scrapped: s.scrapped,
      })),
    }
  }
}
