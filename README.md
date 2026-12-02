# Delivery — Trabalho Final (Web, 6º semestre)

Sistema de delivery para restaurantes. Especificação completa em [`docs/PRD-delivery.md`](docs/PRD-delivery.md); como ele funciona por dentro (arquitetura, modelo de dados, fluxos, segurança, tempo real, e-mail e operação) em [`docs/DOCUMENTACAO.md`](docs/DOCUMENTACAO.md).

| Pasta | Conteúdo |
|---|---|
| `frontend/` | Next.js (App Router) + TypeScript + Tailwind · shadcn/ui (Radix) · React Hook Form + Zod · Axios · TanStack Query · MSW |
| `backend/` | NestJS + TypeORM + PostgreSQL (Swagger em `/docs`) |

## Como rodar

Requer Node 24+ e pnpm 10 (`npm i -g pnpm@10.33.2`).

**Stack completa sem Docker** (PostgreSQL instalado na máquina, ex.: `brew install postgresql@17`):
```bash
pnpm install
cp backend/.env.example backend/.env   # só na primeira vez
pnpm db:start                          # PostgreSQL isolado em ./pgdata, porta 5433
pnpm seed                              # cria o schema e os dados de demonstração
pnpm dev                               # API :3000 (Swagger em /docs), front :5173 sem mocks e MailHog (se instalado)
```
`pnpm seed --reset` apaga tudo e recria os dados; `pnpm seed --menu` só acrescenta ao cardápio os itens novos do seed, sem apagar nada. `pnpm db:stop` desliga o banco.

**Stack completa com Docker:**
```bash
cp .env.example .env                   # preencha SMTP_USER / SMTP_PASS quando a conta Gmail existir
docker compose up --build              # postgres :5432, backend :3000, frontend :5173
docker compose exec backend pnpm seed  # em outro terminal, na primeira vez
```

**Só o front, com API simulada (MSW):**
```bash
pnpm dev:front                         # http://localhost:5173
```

## Usuários de demonstração

Senha `123456` para todos: `cliente@demo.com`, `cozinha@demo.com`, `entregador@demo.com`, `entregador2@demo.com`, `admin@demo.com`.

Com a **API real**, a sessão (cookie) é do navegador inteiro, não da aba: para ver o tempo real com vários papéis ao mesmo tempo, use janelas isoladas (uma normal, uma anônima, outro perfil ou outro navegador).

## E-mail

As variáveis ficam em `backend/.env` (que não vai para o repositório). Depois de mudar o `.env`, reinicie o `pnpm dev`.

**Confirmação de conta:** o cadastro envia um **código de 6 números**, digitado na página `/confirmar-email` (vale 15 minutos, 5 tentativas, reenvio a cada 1 minuto).

**Envio real pelo Gmail** (gratuito, cerca de 500 por dia): ative a verificação em duas etapas, crie uma [senha de app](https://myaccount.google.com/apppasswords) e preencha:
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=conta-do-projeto@gmail.com
SMTP_PASS=a-senha-de-app
MAIL_FROM="Delivery <conta-do-projeto@gmail.com>"
DEMO_EXPOSE_CONFIRM_CODE=false
```
Com SMTP remoto, endereços `@demo.com` (de terceiros) **não recebem nada**; para receber, cadastre um cliente com um e-mail seu. Os links dos e-mails apontam para `APP_URL` (`localhost` só abre neste computador).

**Alternativa sem enviar para a internet (MailHog):** `SMTP_HOST=127.0.0.1`, `SMTP_PORT=1025`, usuário e senha vazios; caixa de entrada em http://localhost:8025. No `docker compose` ele já sobe junto. Sem Docker, coloque o binário em `tools/MailHog` ([releases](https://github.com/mailhog/MailHog/releases/tag/v1.0.1); em Apple Silicon requer o Rosetta) e use `pnpm mail` / `pnpm mail:stop`.

`pnpm outbox` mostra os últimos e-mails gravados no banco, com o estado de cada um (`ENVIADO`, `SIMULADO`, `PENDENTE`, `FALHOU`).

**Visual:** cores, fonte e rodapé em `backend/src/templates/email/theme.ts`; textos em `messages.ts`; estrutura em `layout.ts`. `pnpm mail:preview` gera os exemplos em `backend/mail-preview/`.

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

Contrato da API: [`docs/contrato-api.md`](docs/contrato-api.md). Design: [`docs/design-system.md`](docs/design-system.md) e [`docs/ui-patterns.md`](docs/ui-patterns.md).

## Estratégia
Front primeiro, com `frontend/lib/types.ts`, `frontend/mocks/handlers.ts` e os testes `frontend/mocks/*.spec.ts` como contrato (PRD §10). O back-end implementa esse contrato; o MSW fica disponível com `NEXT_PUBLIC_USE_MOCKS=true`.

## Testes
```bash
pnpm test           # unitários (Vitest) do front e do back
pnpm test:ui        # componentes do front com Playwright (usa o Google Chrome instalado)
pnpm test:e2e       # back-end contra o PostgreSQL local (banco delivery_test, apagado a cada execução)
pnpm test:postman   # coleção Postman contra a API rodando (pnpm dev)
```
Os testes ficam em `backend/test/` (unit, e2e, postman) e `frontend/test/` (unit, components). Os de componente montam cada componente sozinho, sem subir o app nem a API; sem Chrome, rode `pnpm --filter frontend exec playwright install chromium` e use `PW_CHANNEL=chromium`.
