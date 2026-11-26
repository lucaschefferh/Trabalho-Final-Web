import axios, { AxiosError } from 'axios'
import type { ApiError } from './types'

// Instância única (aula "Consumo de APIs"): baseURL, timeout e interceptors definidos uma vez.
export const http = axios.create({ baseURL: '/api', withCredentials: true, timeout: 15_000 })

// Access token só em memória (PRD RF1); o refresh vai em cookie httpOnly.
let accessToken: string | null = null
export const setAccessToken = (t: string | null) => { accessToken = t }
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

http.interceptors.request.use((cfg) => {
  if (accessToken) cfg.headers.Authorization = `Bearer ${accessToken}`
  return cfg
})

// 4xx/5xx já caem no catch no Axios; aqui padronizamos tudo em HttpError (formato de erro do Nest).
http.interceptors.response.use(
  (res) => res,
  (e: AxiosError<ApiError>) => {
    if (e.response) {
      const body = e.response.data?.message ? e.response.data : { statusCode: e.response.status, message: e.message, error: e.response.statusText }
      return Promise.reject(new HttpError(e.response.status, body))
    }
    return Promise.reject(new HttpError(0, { statusCode: 0, message: 'Sem conexão com o servidor.', error: 'Network' }))
  },
)
