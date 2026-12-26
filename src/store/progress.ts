import { useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface ModuleProgress {
  visited: boolean
  best: number // 0-100
  last: number
  attempts: number
  completed: boolean
  lastAt: string
}

interface ProgressState {
  modules: Record<string, ModuleProgress>
  user: string
  visit: (id: string) => void
  record: (id: string, score: number) => void
  setUser: (name: string) => void
  reset: () => void
}

const empty: ModuleProgress = { visited: false, best: 0, last: 0, attempts: 0, completed: false, lastAt: '' }

export const PASS_SCORE = 70

export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      modules: {},
      user: '',
      visit: (id) => set((s) => (s.modules[id]?.visited ? s : { modules: { ...s.modules, [id]: { ...(s.modules[id] ?? empty), visited: true } } })),
      record: (id, score) =>
        set((s) => {
          const prev = s.modules[id] ?? empty
          const sc = Math.round(Math.max(0, Math.min(100, score)))
          return {
            modules: {
              ...s.modules,
              [id]: {
                visited: true,
                best: Math.max(prev.best, sc),
                last: sc,
                attempts: prev.attempts + 1,
                completed: prev.completed || sc >= PASS_SCORE,
                lastAt: new Date().toISOString(),
              },
            },
          }
        }),
      setUser: (user) => set({ user }),
      reset: () => set({ modules: {} }),
    }),
    { name: 'lss-progress-v1' },
  ),
)

/** Estado de trabajo por módulo guardado en el navegador */
export function useSaved<T>(key: string, initial: T | (() => T)): [T, (v: T | ((prev: T) => T)) => void, () => void] {
  const storageKey = `lss-work:${key}`
  const init = useRef(initial)
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) return JSON.parse(raw) as T
    } catch {
      /* dato corrupto: se usa el inicial */
    }
    return typeof initial === 'function' ? (initial as () => T)() : initial
  })
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(value))
    } catch {
      /* almacenamiento lleno */
    }
  }, [storageKey, value])
  const reset = () => {
    const i = init.current
    setValue(typeof i === 'function' ? (i as () => T)() : i)
  }
  return [value, setValue, reset]
}
