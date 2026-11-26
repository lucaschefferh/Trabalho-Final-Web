import { useEffect, useRef } from 'react'
import { getAccessToken } from '@/lib/api'

// EventSource não aceita header Authorization, então o access token (curto, 15 min)
// vai na query string. O EventSource reconecta sozinho se a conexão cair (PRD §7).
export function useEventStream(path: string | null, onEvent: (type: string, data: unknown) => void) {
  const handler = useRef(onEvent)
  useEffect(() => { handler.current = onEvent })

  useEffect(() => {
    if (!path) return
    const sep = path.includes('?') ? '&' : '?'
    // `cid` identifica esta conexão: o servidor ignora; o mock de dev usa para parar de escrever num stream já fechado.
    const cid = crypto.randomUUID()
    const es = new EventSource(`/api${path}${sep}access_token=${encodeURIComponent(getAccessToken() ?? '')}&cid=${cid}`)
    const types = ['order.status', 'order.new', 'order.ready']
    const listeners = types.map((t) => {
      const l = (e: MessageEvent) => handler.current(t, JSON.parse(e.data))
      es.addEventListener(t, l as EventListener)
      return [t, l] as const
    })
    return () => {
      listeners.forEach(([t, l]) => es.removeEventListener(t, l as EventListener))
      es.close()
      window.dispatchEvent(new CustomEvent('sse:closed', { detail: cid }))
    }
  }, [path])
}
