// Inicia o MSW uma única vez (React StrictMode roda efeitos duas vezes em dev).
let started: Promise<void> | null = null
export const enableMocks = () =>
  (started ??= import('./browser').then(({ worker }) =>
    worker.start({
      // Páginas, prefetch do Next e imagens passam direto. Só /api sem handler é erro:
      // significa que o contrato (mocks/handlers.ts) ainda não cobre aquele endpoint.
      async onUnhandledFrame({ frame, defaults }) {
        if ((await frame.getUnhandledMessage()).includes('/api/')) defaults.error()
      },
    }),
  ).then(() => undefined))
