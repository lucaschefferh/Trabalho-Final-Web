'use client'

import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useReturnFocus } from '@/hooks/useReturnFocus'

// Janela central para editores (item, cupom), sobre o Dialog do shadcn/ui: foco preso, Esc e clique fora fecham.
// O conteúdo rola e o rodapé fica fixo.
export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const returnFocus = useReturnFocus()
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} aria-describedby={undefined} onCloseAutoFocus={returnFocus} className={wide ? 'max-w-3xl' : 'max-w-xl'}>
        <div className="flex shrink-0 items-center justify-between border-b border-sand-3 px-6 py-4">
          <DialogTitle className="text-xl font-bold tracking-[-0.02em]">{title}</DialogTitle>
          <DialogClose className="icon-btn !h-9 !w-9" aria-label="Fechar"><X size={18} /></DialogClose>
        </div>
        <div className="flex-1 overflow-auto p-6">{children}</div>
        {footer && <div className="shrink-0 border-t border-sand-3 bg-white px-6 py-4">{footer}</div>}
      </DialogContent>
    </Dialog>
  )
}
