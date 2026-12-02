import { useEffect, useRef } from 'react'
import type { FieldValues, UseFormWatch } from 'react-hook-form'

interface FailedCall { isError: boolean; reset: () => void }

// O erro do servidor ("Senha atual incorreta.") descreve o que foi enviado: quando a pessoa
// edita um campo, ele deixa de valer. Os erros do Zod já fazem isso sozinhos; este hook faz o mesmo
// com os das mutations. `appliesTo` limita a quais campos reagir (padrão: todos).
// Só reage a digitação (`type: 'change'`): reset() e setValue() do próprio formulário não apagam nada,
// e mutations que deram certo ficam como estão (ex.: "Senha redefinida").
export function useClearErrorOnEdit<T extends FieldValues>(
  watch: UseFormWatch<T>,
  calls: FailedCall[],
  appliesTo?: (field?: string) => boolean,
) {
  const latest = useRef({ calls, appliesTo })
  useEffect(() => { latest.current = { calls, appliesTo } })
  useEffect(() => {
    const { unsubscribe } = watch((_, { name, type }) => {
      const { calls, appliesTo } = latest.current
      if (type !== 'change' || (appliesTo && !appliesTo(name))) return
      for (const c of calls) if (c.isError) c.reset()
    })
    return unsubscribe
  }, [watch])
}
