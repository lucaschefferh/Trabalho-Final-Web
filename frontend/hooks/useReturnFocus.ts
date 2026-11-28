import { useState, type SyntheticEvent } from 'react'

// Nossas janelas abrem por estado (sem o <Trigger> do Radix), então guardamos quem estava
// focado ao abrir para devolver o foco ao fechar.
export function useReturnFocus() {
  const [previous] = useState(() => (typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null)))
  return (event: Event | SyntheticEvent) => {
    event.preventDefault()
    if (previous?.isConnected) previous.focus()
  }
}
