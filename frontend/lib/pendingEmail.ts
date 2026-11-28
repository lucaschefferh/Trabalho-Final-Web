import { useSyncExternalStore } from 'react'

// Leva o e-mail do cadastro (ou do login) até a tela do código sem colocá-lo na URL, que vai para logs.
const KEY = 'pending-email'
export const setPendingEmail = (email: string) => sessionStorage.setItem(KEY, email)
export const clearPendingEmail = () => sessionStorage.removeItem(KEY)

const subscribe = () => () => {}
// null enquanto a página é renderizada no servidor; '' quando não há e-mail guardado.
export const usePendingEmail = () => useSyncExternalStore(subscribe, () => sessionStorage.getItem(KEY) ?? '', () => null)
