'use client'

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'

interface ConfirmOptions { title: string; description?: string; confirmLabel: string }
type Confirm = (options: ConfirmOptions) => Promise<boolean>
type Pending = ConfirmOptions & { resolve: (ok: boolean) => void; focus: HTMLElement | null }

const ConfirmContext = createContext<Confirm | null>(null)

// Substitui o window.confirm() por um AlertDialog do shadcn/ui: `if (await confirm({...})) ...`.
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null)
  const confirm = useCallback<Confirm>(
    (options) => new Promise((resolve) => setPending({ ...options, resolve, focus: document.activeElement as HTMLElement | null })),
    [],
  )
  // A primeira resposta vale: "confirmar" também dispara o fechamento logo em seguida.
  const answer = (ok: boolean) => { pending?.resolve(ok); setPending(null) }

  return (
    <ConfirmContext value={confirm}>
      {children}
      {pending && (
        <AlertDialog open onOpenChange={(open) => !open && answer(false)}>
          <AlertDialogContent {...(!pending.description && { 'aria-describedby': undefined })}
            onCloseAutoFocus={(e) => { e.preventDefault(); if (pending.focus?.isConnected) pending.focus.focus() }}>
            <AlertDialogHeader>
              <AlertDialogTitle>{pending.title}</AlertDialogTitle>
              {pending.description && <AlertDialogDescription>{pending.description}</AlertDialogDescription>}
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel variant="soft">Voltar</AlertDialogCancel>
              <AlertDialogAction onClick={() => answer(true)}>{pending.confirmLabel}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </ConfirmContext>
  )
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm fora do ConfirmProvider')
  return ctx
}
