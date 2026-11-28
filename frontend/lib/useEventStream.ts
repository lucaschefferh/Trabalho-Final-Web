import { useEffect, useRef } from 'react'
import { getAccessToken, renewSession } from '@/lib/api'

const TYPES = ['order.status', 'order.new', 'order.ready']

// EventSource não aceita header Authorization, então o access token (curto, 15 min)
// vai na query string. Queda de rede: o navegador reconecta sozinho. Recusa do servidor
// (token vencido): renovamos a sessão e abrimos outra conexão (PRD §7).
export function useEventStream(path: string | null, onEvent: (type: string, data: unknown) => void) {
  const handler = useRef(onEvent)
  useEffect(() => { handler.current = onEvent })

  useEffect(() => {
    if (!path) return
    let stopped = false
    let connected = false
    let timer: number | undefined
    let close = () => {}

    const open = () => {
      const sep = path.includes('?') ? '&' : '?'
      // `cid` identifica esta conexão: o servidor ignora; o mock de dev usa para parar de escrever num stream já fechado.
      const cid = crypto.randomUUID()
      const es = new EventSource(`/api${path}${sep}access_token=${encodeURIComponent(getAccessToken() ?? '')}&cid=${cid}`)
      for (const t of TYPES) es.addEventListener(t, (e) => handler.current(t, JSON.parse((e as MessageEvent).data)))
      es.onopen = () => {
        if (connected) handler.current('reconnect', null) // eventos podem ter se perdido: atualizar a tela
        connected = true
      }
      es.onerror = () => {
        if (es.readyState !== EventSource.CLOSED || stopped) return
        close()
        timer = window.setTimeout(() => {
          renewSession().catch(() => undefined).finally(() => { if (!stopped) open() })
        }, 3000)
      }
      close = () => {
        es.close()
        window.dispatchEvent(new CustomEvent('sse:closed', { detail: cid }))
      }
    }

    open()
    return () => { stopped = true; window.clearTimeout(timer); close() }
  }, [path])
}
