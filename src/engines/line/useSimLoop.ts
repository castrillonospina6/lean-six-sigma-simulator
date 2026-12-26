import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

/**
 * Bucle de animación genérico: llama a `tick(steps)` en cada cuadro mientras corre.
 * `speed` = pasos de simulación por segundo real.
 */
export function useSimLoop(tick: (steps: number) => boolean | void, speed: number) {
  const [running, setRunning] = useState(false)
  const [, force] = useState(0)
  const tickRef = useRef(tick)
  useLayoutEffect(() => {
    tickRef.current = tick
  })
  const acc = useRef(0)

  useEffect(() => {
    if (!running) return
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dtReal = Math.min(0.1, (now - last) / 1000)
      last = now
      acc.current += dtReal * speed
      const steps = Math.floor(acc.current)
      if (steps > 0) {
        acc.current -= steps
        const stop = tickRef.current(steps)
        force((x) => x + 1)
        if (stop === true) {
          setRunning(false)
          return
        }
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [running, speed])

  const refresh = useCallback(() => force((x) => x + 1), [])
  return { running, setRunning, refresh }
}
