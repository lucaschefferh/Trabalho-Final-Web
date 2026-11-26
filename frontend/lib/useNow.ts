import { useEffect, useState } from 'react'

// Relógio que re-renderiza a cada `ms` (padrão 30 s): faz o "há 3 min" das filas andar sozinho.
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t) }, [ms])
  return now
}

export function minutesSince(iso: string, now: number) {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000))
}
export function timeAgo(iso: string, now: number) {
  const m = minutesSince(iso, now)
  if (m < 1) return 'agora'
  return m < 60 ? `há ${m} min` : `há ${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`
}
