import { useState, useEffect } from 'react'
export function usePref<T>(key: string, initial: T) {
  const [v, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem('lume.' + key) ?? 'null') ?? initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem('lume.' + key, JSON.stringify(v))
    } catch {}
  }, [key, v])
  return [v, set] as const
}
