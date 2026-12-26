import { useLayoutEffect, useRef, useState } from 'react'

/** Ancho observado de un contenedor, para que los gráficos SVG se adapten */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(600)
  useLayoutEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver((e) => setW(Math.max(240, e[0].contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}
