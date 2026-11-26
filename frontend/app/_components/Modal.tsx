'use client'

import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'

// Janela central para editores (item, cupom). Fecha com Esc ou clicando fora; o conteúdo rola e o rodapé fica fixo.
export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center sm:p-6" onClick={onClose}>
      <div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()} className={`flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-white sm:rounded-[28px] ${wide ? 'max-w-3xl' : 'max-w-xl'}`}>
        <div className="flex shrink-0 items-center justify-between border-b border-sand-3 px-6 py-4">
          <h2 className="!mb-0 text-xl">{title}</h2>
          <button className="icon-btn !h-9 !w-9" aria-label="Fechar" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="flex-1 overflow-auto p-6">{children}</div>
        {footer && <div className="shrink-0 border-t border-sand-3 bg-white px-6 py-4">{footer}</div>}
      </div>
    </div>
  )
}
