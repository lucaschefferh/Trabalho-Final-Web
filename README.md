# Delivery — Trabalho Final (Web, 6º semestre)

Sistema de delivery para restaurantes. Especificação completa em [`docs/PRD-delivery.md`](docs/PRD-delivery.md).

| Pasta | Conteúdo |
|---|---|
| `frontend/` | Next.js (App Router) + TypeScript + Tailwind · React Hook Form + Zod · Axios · TanStack Query · MSW |
| `backend/` | NestJS + TypeORM + PostgreSQL (Swagger em `/docs`) |

## Como rodar

```bash
cp .env.example .env     # preencha SMTP_USER / SMTP_PASS quando a conta Gmail existir
pnpm install
```

**Fase 1 — só o front, com API simulada (MSW):**
```bash
pnpm dev:front           # http://localhost:5173  (NEXT_PUBLIC_USE_MOCKS=true)
```

**Fase 2 — stack completa:**
```bash
docker compose up --build   # postgres :5432, backend :3000, frontend :5173
```

## Demonstração com os mocks (várias abas)

Com `NEXT_PUBLIC_USE_MOCKS=true` o "banco" fica no `localStorage` e é sincronizado entre abas (`BroadcastChannel`), e a sessão é **por aba**.
Para ver o tempo real, abra uma aba por papel (senha `123456`):

| Aba | Login | Rota |
|---|---|---|
| Cliente | `cliente@demo.com` | `/` |
| Cozinha | `cozinha@demo.com` | `/cozinha` |
| Entregador 1 e 2 | `entregador@demo.com`, `entregador2@demo.com` | `/entregas` |
| Admin | `admin@demo.com` | `/admin` (resumo, pedidos, cardápio e estoque, cupons, entrega, horários, equipe) |

Faça um pedido na aba do cliente: ele aparece na cozinha sem recarregar; ao marcar "pronto", entra na fila dos dois entregadores; quando um aceita, some da fila do outro (o segundo recebe 409).
Na aba do admin os números do resumo mudam sozinhos; editar estoque, cupom, frete ou horário vale na hora para o cliente.

Contrato para o back-end: [`docs/contrato-api.md`](docs/contrato-api.md). Design: [`docs/design-system.md`](docs/design-system.md) e [`docs/ui-patterns.md`](docs/ui-patterns.md).

## Estratégia
Front primeiro, com `frontend/lib/types.ts`, `frontend/mocks/handlers.ts` e `frontend/mocks/pricing.spec.ts` como contrato. Depois o back-end é
implementado para satisfazê-lo e o MSW é desligado (`NEXT_PUBLIC_USE_MOCKS=false`). Detalhes em PRD §10.

## Testes
`pnpm test` (Vitest no front e no back).
