import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import type { ApiError, LoginResponse, User } from './types'

// Instância única (aula "Consumo de APIs"): baseURL, timeout e interceptors definidos uma vez.
export const http = axios.create({ baseURL: '/api', withCredentials: true, timeout: 15_000 })

// Access token só em memória (PRD RF1); o refresh vai em cookie httpOnly.
let accessToken: string | null = null
let sessionUserId: string | null = null
export const setSession = (s: LoginResponse | null) => { accessToken = s?.accessToken ?? null; sessionUserId = s?.user.id ?? null }
export const getAccessToken = () => accessToken

export class HttpError extends Error {
  status: number
  body: ApiError
  constructor(status: number, body: ApiError) {
    super(Array.isArray(body.message) ? body.message.join('; ') : body.message)
    this.status = status
    this.body = body
  }
}

// Quem precisa saber que a sessão mudou (o AuthProvider).
let sessionListener: (user: User | null) => void = () => {}
export const onSessionChange = (fn: (user: User | null) => void) => {
  sessionListener = fn
  return () => { sessionListener = () => {} }
}

// O refresh token vale uma única vez: nunca há duas renovações em paralelo,
// nem nesta aba (promessa compartilhada) nem entre abas (Web Locks).
let renewing: Promise<LoginResponse> | null = null
const requestRenewal = async (): Promise<LoginResponse> => {
  const send = () => http.post<LoginResponse>('/auth/refresh').then((r) => r.data)
  return navigator.locks ? await navigator.locks.request('auth-refresh', send) : send()
}
export const renewSession = () =>
  (renewing ??= requestRenewal()
    .then((s) => { setSession(s); sessionListener(s.user); return s })
    .catch((e: unknown) => {
      if (e instanceof HttpError && e.status === 401) { setSession(null); sessionListener(null) }
      throw e
    })
    .finally(() => { renewing = null }))

http.interceptors.request.use((cfg) => {
  if (accessToken) cfg.headers.Authorization = `Bearer ${accessToken}`
  return cfg
})

type Retriable = InternalAxiosRequestConfig & { retried?: boolean }

// 4xx/5xx já caem no catch no Axios; aqui padronizamos tudo em HttpError (formato de erro do Nest).
// 401 com sessão aberta = access token vencido: renova e repete a requisição uma vez.
http.interceptors.response.use(
  (res) => res,
  async (e: AxiosError<ApiError>) => {
    const cfg = e.config as Retriable | undefined
    if (e.response?.status === 401 && cfg && !cfg.retried && sessionUserId && !cfg.url?.startsWith('/auth/')) {
      cfg.retried = true
      const before = sessionUserId
      const renewed = await renewSession().catch(() => null)
      // Se outra conta entrou neste navegador, não repetir a ação em nome dela.
      if (renewed && renewed.user.id === before) return http(cfg)
    }
    if (e.response) {
      const body = e.response.data?.message ? e.response.data : { statusCode: e.response.status, message: e.message, error: e.response.statusText }
      throw new HttpError(e.response.status, body)
    }
    throw new HttpError(0, { statusCode: 0, message: 'Sem conexão com o servidor.', error: 'Network' })
  },
)
