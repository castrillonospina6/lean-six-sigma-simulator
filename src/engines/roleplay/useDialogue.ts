// Estado de un juego de roles: escena actual, indicadores y decisiones tomadas
import { useState, type ReactNode } from 'react'

export interface DOption {
  text: string
  next: string | null // null = fin
  effects?: Record<string, number>
  feedback?: string
  quality?: 'good' | 'ok' | 'bad'
}
export interface DScene {
  id: string
  speaker?: string
  role?: string
  title?: string
  text: ReactNode
  evidence?: ReactNode
  options: DOption[]
}
export interface Meter {
  id: string
  label: string
  start: number
  min?: number
  max?: number
  unit?: string
  goodHigh?: boolean
}

export interface DialogueResult {
  meters: Record<string, number>
  path: { scene: string; option: DOption }[]
  goodCount: number
  total: number
}

export function useDialogue(scenes: DScene[], meters: Meter[], start: string) {
  const init = () => Object.fromEntries(meters.map((m) => [m.id, m.start]))
  const [cur, setCur] = useState<string | null>(start)
  const [vals, setVals] = useState<Record<string, number>>(init)
  const [path, setPath] = useState<{ scene: string; option: DOption }[]>([])
  const [pending, setPending] = useState<DOption | null>(null)

  const scene = scenes.find((s) => s.id === cur) ?? null
  const choose = (o: DOption) => {
    if (pending) return
    setPending(o)
    setVals((v) => {
      const n = { ...v }
      for (const [k, d] of Object.entries(o.effects ?? {})) {
        const m = meters.find((x) => x.id === k)
        n[k] = Math.max(m?.min ?? -Infinity, Math.min(m?.max ?? Infinity, (n[k] ?? 0) + d))
      }
      return n
    })
    setPath((p) => [...p, { scene: cur!, option: o }])
  }
  const advance = () => {
    if (!pending) return
    setCur(pending.next)
    setPending(null)
  }
  const reset = () => {
    setCur(start)
    setVals(init())
    setPath([])
    setPending(null)
  }
  const result: DialogueResult = { meters: vals, path, goodCount: path.filter((p) => p.option.quality === 'good').length, total: path.length }
  return { scene, vals, path, pending, choose, advance, reset, finished: cur === null, result }
}
