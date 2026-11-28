import { useState } from 'react'
import { Modal } from '@/app/_components/Modal'
import { ConfirmProvider, useConfirm } from '@/app/_providers/confirm'

export const Janela = () => {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Abrir janela</button>
      {open && <Modal title="Editar cupom" onClose={() => setOpen(false)} footer={<button>Salvar</button>}><input aria-label="Código" /></Modal>}
    </>
  )
}

function Excluir() {
  const confirm = useConfirm()
  const [answer, setAnswer] = useState('sem resposta')
  return (
    <>
      <button onClick={async () => setAnswer((await confirm({ title: 'Excluir o cupom?', confirmLabel: 'Excluir' })) ? 'confirmado' : 'desistiu')}>Pedir exclusão</button>
      <output>{answer}</output>
    </>
  )
}
export const Confirmacao = () => <ConfirmProvider><Excluir /></ConfirmProvider>
