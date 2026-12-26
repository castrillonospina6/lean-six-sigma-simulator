// Contexto del módulo activo y registro de puntajes
import { createContext, useCallback, useContext } from 'react'
import { useProgress } from '../store/progress'

export const ModuleCtx = createContext<string>('')

export function useScore() {
  const id = useContext(ModuleCtx)
  const record = useProgress((s) => s.record)
  const best = useProgress((s) => s.modules[id]?.best ?? 0)
  const submit = useCallback((score: number) => record(id, score), [record, id])
  return { submit, best }
}
