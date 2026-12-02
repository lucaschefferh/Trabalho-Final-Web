# Documentação técnica do Delivery

Esta é a documentação de **como o sistema funciona por dentro**. Ela complementa os outros documentos do repositório e não repete o que já está neles.

| Documento | Para que serve |
|---|---|
| [`README.md`](../README.md) | Como instalar e rodar, usuários de demonstração, e-mail e comandos de teste |
| [`docs/PRD-delivery.md`](PRD-delivery.md) | O que o sistema deve fazer (requisitos, critérios de aceite, fora de escopo) |
| [`docs/contrato-api.md`](contrato-api.md) | Rotas, verbos, regras e códigos de status da API |
| [`docs/design-system.md`](design-system.md) e [`docs/ui-patterns.md`](ui-patterns.md) | Cores, tipografia e padrões de interface |
| **Este documento** | Arquitetura, modelo de dados, fluxos, segurança, tempo real, e-mail, configuração, testes e operação |

## Sumário

1. [Visão geral](#1-visão-geral)
2. [Arquitetura](#2-arquitetura)
3. [Estrutura do repositório](#3-estrutura-do-repositório)
4. [Back-end](#4-back-end)
5. [Modelo de dados](#5-modelo-de-dados)
6. [Ciclo de vida do pedido](#6-ciclo-de-vida-do-pedido)
7. [Regras de negócio](#7-regras-de-negócio)
8. [Autenticação e segurança](#8-autenticação-e-segurança)
9. [Tempo real (SSE)](#9-tempo-real-sse)
10. [E-mail](#10-e-mail)
11. [Pagamento](#11-pagamento)
12. [Front-end](#12-front-end)
13. [Configuração e execução](#13-configuração-e-execução)
14. [Testes e qualidade](#14-testes-e-qualidade)
15. [Operação e solução de problemas](#15-operação-e-solução-de-problemas)
16. [Como estender o sistema](#16-como-estender-o-sistema)
17. [Decisões de projeto e limitações conhecidas](#17-decisões-de-projeto-e-limitações-conhecidas)

---

## 1. Visão geral

O Delivery é um sistema de pedidos online para restaurantes. O cliente monta o pedido, paga, acompanha cada etapa e avalia; a cozinha, o entregador e o administrador trabalham em telas próprias, que se atualizam sozinhas.

**Perfis (papéis)**

| Papel | O que faz | Tela inicial |
|---|---|---|
| `CLIENTE` | Cadastra-se, monta o pedido, paga, acompanha, cancela (até o início do preparo) e avalia | `/` |
| `COZINHEIRO` | Vê os pedidos pagos, inicia o preparo e marca como pronto | `/cozinha` |
| `ENTREGADOR` | Vê a fila de pedidos prontos, aceita a entrega e marca como entregue | `/entregas` |
| `ADMIN` | Gerencia cardápio, estoque, cupons, frete, horários, equipe e vê relatórios | `/admin` |

**Pilha tecnológica**

| Camada | Tecnologias |
|---|---|
| Front-end | Next.js 16 (App Router), React, TypeScript, Tailwind CSS 4, shadcn/ui (Radix), React Hook Form + Zod, Axios, TanStack Query, MSW (modo demonstração) |
| Back-end | NestJS (ESM), TypeORM, PostgreSQL 17, JWT, bcrypt, class-validator, `@nestjs/schedule`, nodemailer, Swagger |
| Infraestrutura | Docker Compose (PostgreSQL, API, front e MailHog), pnpm 10 em monorepo |
| Testes | Vitest, Playwright (componentes), Newman (Postman), testes e2e contra o PostgreSQL |

---

## 2. Arquitetura

O navegador conversa **só com o Next.js**. O Next repassa tudo que começa com `/api` para a API (`rewrites`), então o front e a API ficam na **mesma origem** e o cookie `httpOnly` do refresh token funciona sem configuração de CORS especial.

```mermaid
flowchart TB
    B[Navegador]
    subgraph DC["Docker Compose"]
      direction TB
      F["frontend<br/>Next.js :5173"]
      A["backend<br/>NestJS :3000"]
      P[("PostgreSQL 17<br/>:5432")]
      M["MailHog<br/>SMTP :1025 / web :8025"]
    end
    B -- "páginas e /api/*" --> F
    F -- "rewrite /api/* → API_PROXY" --> A
    A -- "TypeORM" --> P
    A -- "jobs: e-mail (5 s) e expiração (30 s)" --> M
    A -. "SSE /events/*" .-> B
```

**Dois modos de execução do front**

| Modo | `NEXT_PUBLIC_USE_MOCKS` | Quem responde às chamadas |
|---|---|---|
| Real | `false` | A API NestJS (via `rewrites`) |
| Demonstração | `true` | O MSW, no próprio navegador, com o "banco" no `localStorage` |

O modo demonstração nasceu porque o front foi construído **antes** do back-end: `frontend/lib/types.ts`, `frontend/mocks/` e os testes `frontend/mocks/*.spec.ts` serviram de contrato, e o back-end passou nos mesmos casos.

---

## 3. Estrutura do repositório

```text
.
├── backend/                  API NestJS
│   ├── src/
│   │   ├── controllers/      recebem o HTTP, declaram papel e validam DTO
│   │   ├── services/         regras de negócio, transações e integrações
│   │   ├── rules/            regras puras (preço, cupom, horário, estado, avaliação)
│   │   ├── models/           entidades TypeORM (tabelas)
│   │   ├── dtos/             formato e validação das entradas
│   │   ├── guards/           JwtAuthGuard (401) e RolesGuard (403)
│   │   ├── decorators/       @Public, @Roles, @CurrentUser, @AllowQueryToken
│   │   ├── filters/          DatabaseErrorFilter
│   │   ├── errors/           RuleError
│   │   ├── jobs/             outbox de e-mail e expiração de pedidos
│   │   ├── modules/          módulos do Nest (injeção de dependência)
│   │   ├── mappers/          entidade → resposta da API
│   │   ├── templates/email/  layout, textos e tema dos e-mails
│   │   ├── database/         opções, migrations, seed e utilitários
│   │   └── app.setup.ts      configuração compartilhada (servidor e testes e2e)
│   └── test/                 unit/, e2e/ e postman/
├── frontend/
│   ├── app/                  rotas do App Router, componentes e providers
│   ├── lib/                  api.ts (Axios), services.ts, types.ts, hooks, utilidades
│   ├── schemas/              schemas Zod dos formulários
│   ├── mocks/                MSW: handlers, "banco" local e regras (com testes)
│   ├── components/ui/        componentes do shadcn/ui
│   └── test/                 unit/ (Vitest) e components/ (Playwright)
├── docs/                     PRD, contrato da API, design e esta documentação
├── scripts/                  db.sh e mail.sh (PostgreSQL e MailHog locais, sem Docker)
├── docker-compose.yml
└── .env.example
```

---

## 4. Back-end

### 4.1 Camadas

```mermaid
flowchart TD
    R["Requisição HTTP"] --> M["Middleware global<br/>(byte nulo, cookies)"]
    M --> G1["JwtAuthGuard<br/>quem é você? → 401"]
    G1 --> G2["RolesGuard<br/>seu papel pode? → 403"]
    G2 --> V["ValidationPipe + DTO<br/>entrada inválida → 422"]
    V --> C["Controller<br/>só recebe e delega"]
    C --> S["Service<br/>regras, transação, dono do recurso → 404"]
    S --> RU["rules/<br/>funções puras"]
    S --> DB[("PostgreSQL")]
    S --> EV["EventsService (SSE)<br/>publica após o commit"]
    S --> OB["email_outbox<br/>grava na mesma transação"]
```

| Camada | Responsabilidade | Exemplo |
|---|---|---|
| Controller | Receber o HTTP, declarar o papel permitido (`@Roles`) e o DTO. **Nunca** guarda regra de negócio | `OrdersController` |
| Service | Regra de negócio, transações, checagem de dono do recurso, publicação de eventos | `OrdersService.pay()` |
| `rules/` | Funções puras, sem banco: preço, cupom, frete, horário, transição de estado, avaliação | `pricing.rules.ts` |
| Models | Mapeamento das tabelas (TypeORM) | `Order`, `Payment` |
| Guards globais | Autenticação e autorização por papel em **todas** as rotas | `auth.module.ts` registra os dois como `APP_GUARD` |

> **Rota sem papel declarado é rota fechada.** O `RolesGuard` nega o acesso quando o controller não usa `@Roles(...)` nem `@Public()`. Esquecer de proteger uma rota nova resulta em 403, não em acesso aberto.

### 4.2 Decorators

| Decorator | Efeito |
|---|---|
| `@Public()` | Rota aberta (cardápio, cadastro, login…) |
| `@Roles('CLIENTE', …)` | Só os papéis listados entram |
| `@CurrentUser()` | Injeta o usuário autenticado no método |
| `@AllowQueryToken()` | Aceita `?access_token=` além do header. **Só** os endpoints SSE usam |

### 4.3 Grupos de rotas

A lista completa, com regras e códigos de status, está em [`contrato-api.md`](contrato-api.md). O Swagger interativo fica em `http://localhost:3000/docs`.

| Grupo | Prefixo | Papel |
|---|---|---|
| Autenticação | `/auth/*` | público |
| Perfil, senha e endereços | `/me`, `/me/password`, `/me/addresses` | autenticado / `CLIENTE` |
| Cardápio e loja | `/menu`, `/store/status`, `/delivery/neighborhoods` | público |
| Pedidos do cliente | `/orders/*` | `CLIENTE` |
| Cozinha (fila e histórico dos últimos 20) | `/kitchen/orders/*` | `COZINHEIRO` |
| Entregas | `/deliveries/*` | `ENTREGADOR` |
| Administração | `/admin/*` | `ADMIN` |
| Tempo real | `/events/{me,kitchen,delivery,admin}` | um papel por canal |
| Saúde | `/health` | público |

### 4.4 Tratamento de erros

Todo erro sai no formato do Nest: `{ "statusCode": 409, "message": "…", "error": "Conflict" }`. As mensagens são em português, prontas para exibir ao usuário.

| Origem | Quando | Status |
|---|---|---|
| Middleware `rejectNullBytes` | URL com `%00` (antes virava 500 no PostgreSQL) | 400 |
| `JwtAuthGuard` | Sem token, token inválido ou expirado | 401 |
| `RolesGuard` | Papel sem permissão | 403 |
| `ValidationPipe` | DTO inválido (`whitelist` + `forbidNonWhitelisted`: campos extras são recusados) | 422 |
| `RuleError` | Regra de negócio: estoque, cupom, loja fechada, transição inválida… | 400, 402, 404, 409 ou 422 |
| `DatabaseErrorFilter` | Violação de unicidade ou chave estrangeira (duas requisições simultâneas passaram pela checagem) | 409 |

Significado dos códigos usados:

| Status | Uso |
|---|---|
| `401` | Não autenticado |
| `402` | Pagamento recusado |
| `403` | Sem permissão para o papel |
| `404` | Não existe **ou não é seu** (não revela que o recurso existe) |
| `409` | Conflito de estado ou de concorrência |
| `422` | Entrada inválida ou regra de negócio |

### 4.5 Tarefas agendadas

Rodam dentro da própria API (`@nestjs/schedule`).

| Tarefa | Intervalo | O que faz |
|---|---|---|
| `ExpirationJob` | 30 s | Cancela pedidos `AGUARDANDO_PAGAMENTO` vencidos (prazo de 15 min), registrando o sistema como autor |
| `OutboxJob` | 5 s | Envia até 20 e-mails pendentes por rodada (ver [seção 10](#10-e-mail)) |

### 4.6 Banco e migrations

- `synchronize` é **sempre `false`**: o schema vem das migrations em `backend/src/database/migrations/`.
- `migrationsRun: true`: as migrations pendentes são aplicadas ao subir a API.
- Para criar uma migration nova depois de mudar uma entidade: `pnpm --filter backend db:generate`.

---

## 5. Modelo de dados

São 19 tabelas no PostgreSQL.

```mermaid
erDiagram
    users ||--o{ addresses : "tem"
    users ||--o{ orders : "faz (customerId)"
    users ||--o{ orders : "entrega (courierId)"
    categories ||--o{ menu_items : "agrupa"
    orders ||--|{ order_lines : "contém"
    orders ||--o{ order_status_history : "histórico"
    orders ||--o{ payments : "pagamentos"
    orders ||--o{ reviews : "avaliações"
    coupons ||--o{ coupon_usages : "usos"
    orders ||--o| coupon_usages : "consome"
```

As tabelas de token (`refresh_tokens`, `password_reset_tokens` e `email_verification_tokens`) pertencem a `users` e ficam fora do diagrama para facilitar a leitura.

Tabelas independentes: `delivery_zones` (bairros e km), `delivery_fee_bands` (faixas de preço), `opening_hours` (7 dias), `store_settings` (frete grátis e taxa mínima) e `email_outbox` (fila de e-mails).

| Tabela | Conteúdo e pontos de atenção |
|---|---|
| `users` | Nome, e-mail, telefone, `passwordHash` (bcrypt), `role`, `emailVerified`, `active` e `deletedAt` (anonimização por exclusão de conta) |
| `addresses` | Endereços salvos do cliente (CEP, bairro, rua, número) |
| `categories`, `menu_items` | Cardápio. O item guarda grupos de opções, adicionais e ingredientes removíveis; `stock` é por item |
| `orders` | Pedido com `number` sequencial, `status`, `paymentStatus`, valores em centavos, cupom, `courierId` e carimbos (`expiresAt`, `paidAt`, `readyAt`…). `fulfillment` (`ENTREGA` ou `RETIRADA`). O **endereço é copiado** como `jsonb` no momento da compra |
| `order_lines` | Cada linha guarda um **retrato** do item (nome, preço, opções, adicionais, ingredientes removidos). `itemId` **não tem chave estrangeira**: o histórico não muda quando o preço ou o item mudam |
| `order_status_history` | Cada transição: de, para, quando e quem (`Sistema` quando automático) |
| `payments` | Tentativas de pagamento (`APROVADO`, `RECUSADO`, `ESTORNADO`) com a referência do gateway. Tentativa recusada continua registrada |
| `reviews` | Avaliação `ORDER` ou `COURIER`, nota de 1 a 5 e comentário opcional |
| `coupons`, `coupon_usages` | Cupom e cada uso (por pedido e cliente), para contar os limites total e por cliente |
| `refresh_tokens` | Só o **hash** (SHA-256) do refresh token, `usedAt` e validade |
| `password_reset_tokens` | Hash do token de recuperação (uso único, 30 min) |
| `email_verification_tokens` | Hash do código de 6 números, `attempts` e validade |
| `email_outbox` | Fila de e-mails: destinatário, assunto, corpo, estado, tentativas, próxima tentativa |

**Convenções**

- **Dinheiro sempre em centavos inteiros** (`*Cents`), nunca decimais.
- Datas de cupom no formato `AAAA-MM-DD`; demais datas em ISO 8601.
- Fuso de referência: `America/Sao_Paulo` (variável `TZ`).

---

## 6. Ciclo de vida do pedido

```mermaid
stateDiagram-v2
    [*] --> AGUARDANDO_PAGAMENTO: cliente cria o pedido
    AGUARDANDO_PAGAMENTO --> PAGO: pagamento aprovado
    AGUARDANDO_PAGAMENTO --> CANCELADO: cliente, admin ou expiração (15 min)
    PAGO --> EM_PREPARO: cozinha inicia
    PAGO --> CANCELADO: cliente, cozinha ou admin
    EM_PREPARO --> PRONTO: cozinha conclui
    EM_PREPARO --> CANCELADO: cozinha ou admin
    PRONTO --> SAIU_PARA_ENTREGA: entregador aceita (só entrega)
    PRONTO --> ENTREGUE: cozinha entrega ao cliente (só retirada)
    PRONTO --> CANCELADO: cozinha ou admin
    SAIU_PARA_ENTREGA --> ENTREGUE: entregador conclui
    SAIU_PARA_ENTREGA --> CANCELADO: admin
    ENTREGUE --> [*]
    CANCELADO --> [*]
```

A tabela de transições mora em `rules/order-state.rules.ts` e **qualquer transição fora dela é recusada** (409 "Este pedido já mudou de situação."). O serviço `OrderLifecycle` é o **único lugar** que altera o status de um pedido.

**O que acontece em cada passo**

| Passo | Efeitos |
|---|---|
| Criar (`POST /orders`) | Recalcula o total no servidor, valida estoque, opções e cupom, bloqueia com a loja fechada (409). Define a expiração em 15 min. **Não** baixa estoque nem consome cupom |
| Pagar (`POST /orders/:id/pay`) | Numa transação: baixa o estoque, consome o cupom, cobra no gateway e grava o pagamento. Se aprovado, vai para `PAGO`, zera a expiração, registra o histórico, enfileira o e-mail e publica o evento `order.new` |
| Pagamento recusado | A reserva de estoque e cupom é desfeita (savepoint), mas a tentativa recusada continua registrada. Resposta 402 |
| Iniciar e concluir preparo | `PAGO → EM_PREPARO → PRONTO`; o evento `order.ready` chega aos entregadores |
| Aceitar entrega | `UPDATE … WHERE status = 'PRONTO' AND fulfillment = 'ENTREGA'`: o primeiro entregador vence; os demais recebem 409, e pedido de retirada recebe 409 "é para retirada na loja" |
| Retirada: pronto | `PRONTO` não gera `order.ready` (o entregador não é avisado) e envia o e-mail "pedido pronto para retirada", com o endereço e as orientações da loja. O pedido continua na fila da cozinha até o cliente chegar |
| Retirada: entregar ao cliente | `POST /kitchen/orders/:id/handover` (só a cozinha): `PRONTO → ENTREGUE`, mostrado ao cliente como "Retirado". E-mail "retirado", com convite para avaliar (sem avaliação de entregador) |
| Entregar | Só o entregador atribuído. E-mail "entregue", com convite para avaliar |
| Cancelar (já pago) | Devolve o estoque, libera o cupom, estorna no gateway, marca o pagamento como `ESTORNADO` |
| Expirar | Pedido sem pagamento em 15 min vira `CANCELADO` por "Sistema"; nada a devolver, porque nada foi baixado |

**Pagamento atômico, passo a passo**

```mermaid
sequenceDiagram
    participant N as Navegador
    participant A as API (NestJS)
    participant D as PostgreSQL
    participant E as EventsService
    N->>A: POST /orders/:id/pay {method}
    A->>A: JwtAuthGuard → RolesGuard (CLIENTE)
    A->>D: BEGIN + trava a linha do pedido (pessimistic_write)
    A->>D: reserva estoque (UPDATE ... WHERE stock >= qtd)
    A->>D: consome o cupom (linha travada, confere limites)
    A->>A: gateway.charge()
    A->>D: grava payment, status PAGO, histórico, e-mail na outbox
    A->>D: COMMIT
    A->>E: publica order.new / order.status (só depois do commit)
    A-->>N: 200 com o pedido em PAGO
    E-->>N: (cozinha) evento SSE, a tela atualiza sozinha
```

**Por que não há "venda dupla"**

- A linha do pedido é travada (`pessimistic_write`) durante a transação, então dois pagamentos simultâneos do mesmo pedido se enfileiram.
- O estoque baixa com `UPDATE … WHERE stock >= :quantidade`: se não há saldo, nada é alterado e o pedido recebe 409.
- A linha do cupom é travada ao consumir, e os itens são atualizados **em ordem fixa de id**, o que evita deadlock entre transações que disputam os mesmos itens.
- Os eventos SSE são acumulados durante a transação e publicados **depois do commit**: nenhuma tela lê o estado antigo.

---

## 7. Regras de negócio

As regras executáveis estão em `backend/src/rules/` e têm testes. O front repete as mesmas regras no mock (`frontend/mocks/`), com os mesmos casos de teste.

### 7.1 Preço

1. Preço da unidade = item + escolhas pagas + adicionais.
2. Total do item = preço da unidade × quantidade; o total do pedido é a soma.
3. O servidor **recalcula tudo**: total, preço ou status enviados no corpo da requisição são recusados (campos extras → 422) ou ignorados.
4. Grupos de opções têm `min` e `max`; fora do intervalo, 422 `Escolha 1 opção(ões) em "Ponto da carne" (Smash Clássico).`

### 7.2 Cupom

- Tipos: percentual (com teto opcional), valor fixo e frete grátis.
- Início (`startsAt`): antes dele o cupom é recusado. A data final (`expiresAt`) é **só informativa**: por decisão do produto, cupom vencido ainda pode ser usado e aplica o desconto normalmente.
- Limite total de usos e limite **por cliente** (contados em `coupon_usages`), pedido mínimo, um cupom por pedido.
- O desconto percentual incide **só sobre os itens** e nunca deixa o total negativo.
- Cupom já usado não pode ser excluído (409): desative-o.
- Mensagens: "Cupom inválido.", "Cupom esgotado.", "Este cupom ainda não está valendo."

### 7.3 Taxa de entrega e frete grátis

```text
bairro  →  distância (km)  →  primeira faixa com km <= upToKm  →  taxa
```

- Bairro fora da última faixa: 422 "Não entregamos neste endereço."
- **Frete grátis** quando o subtotal **depois do desconto** é ≥ o mínimo configurado (padrão R$ 80,00), ou quando o cupom dá frete grátis.
- Tudo é configurável em `/admin/entrega`, sem mexer no código.
- **Retirada na loja** (primeira escolha do checkout, antes do endereço e do pagamento): sem taxa, sem endereço do cliente, sem exigir bairro atendido; o desconto de cupom continua valendo e o benefício de frete grátis do cupom não tem efeito. O pedido guarda o endereço da loja do momento da compra, e o endereço e as orientações de retirada são editados em `/admin/entrega`. Pedido de retirada nunca entra na fila do entregador.

**Dados de demonstração (seed)**: bairros de Santa Helena (PR). As distâncias são **estimativas** a partir do Centro.

| Faixa | Taxa | Bairros |
|---|---|---|
| até 2 km | R$ 5,00 | Centro (1 km), Cidade Alta (1,5), Bela Vista (1,8) |
| até 4 km | R$ 8,00 | São Luiz (2,5), União (3), Progresso (3,2), Alto Alegre (3,5), Vila Rica (4) |
| até 8 km | R$ 12,00 | Nascer do Sol (4,5), Baixada Amarela (5), Parque Industrial Cirillo Caumo (6), Balneário (7) |
| fora das faixas | recusa (422) | Distrito de São Clemente (25) |

### 7.4 Horário de funcionamento

- 7 dias, com fuso fixo `America/Sao_Paulo`. Fechamento menor ou igual à abertura vira a meia-noite.
- Um turno que atravessa a meia-noite só vale se o dia anterior estava aberto.
- Com a loja fechada, `POST /orders` responde 409 "Loja fechada." e `GET /store/status` informa `open: false`.
- O seed deixa a loja **aberta o dia todo**, para a demonstração funcionar a qualquer hora.

### 7.5 Estoque

- Controlado por **item** (não por opção).
- Baixa no **pagamento**, nunca na criação do pedido.
- Item com `stock <= 0` aparece como "Esgotado" e não pode ser pedido (409 `"X" esgotado.`).
- O estoque nunca fica negativo, mesmo com pedidos simultâneos.

### 7.6 Avaliações

- Só depois de `ENTREGUE` (antes: 409).
- Uma avaliação de cada tipo (`ORDER` e `COURIER`) por pedido (repetir: 409).
- Nota inteira de 1 a 5 (fora disso: 422); comentário de até 300 caracteres.
- A média do entregador conta só as notas `COURIER` dos pedidos dele; sem notas a média é `null`, não 0.

### 7.7 Relatórios

`GET /admin/reports?from&to`: faturamento (só pagamentos `APROVADO`; estornado não conta), pedidos pagos, ticket médio, pedidos por situação, itens mais vendidos e médias de avaliação. O relatório nunca exibe e-mail nem telefone.

---

## 8. Autenticação e segurança

### 8.1 Tokens e senhas

| Elemento | Valor | Observação |
|---|---|---|
| Senha | bcrypt, 10 rodadas | Só o hash vai ao banco |
| Access token | JWT HS256, `JWT_ACCESS_TTL` (padrão **15 min**) | Vai no corpo da resposta e fica **só na memória** da página; sem dados pessoais no payload |
| Refresh token | `JWT_REFRESH_TTL` (padrão **7 dias**) | Cookie `refresh_token` com `httpOnly` e `SameSite=Lax`; o banco guarda só o hash SHA-256 |
| Código de confirmação | 6 números, **15 min**, 5 tentativas, reenvio a cada 1 min | Guardado como hash de `userId:código` |
| Recuperação de senha | Link de uso único, **30 min** | Ao redefinir, todas as sessões antigas são revogadas |
| Troca de senha (`PUT /me/password`) | Exige a senha atual | Revoga as sessões e enfileira o e-mail "senha alterada" na mesma transação; a linha do usuário é travada para duas trocas não validarem a mesma senha |

### 8.2 Fluxos

```mermaid
sequenceDiagram
    participant U as Cliente
    participant F as Front
    participant A as API
    U->>F: cadastro (com consentimento LGPD)
    F->>A: POST /auth/register
    A-->>U: e-mail com código de 6 números
    U->>F: digita o código
    F->>A: POST /auth/confirm-email
    U->>F: e-mail e senha
    F->>A: POST /auth/login
    A-->>F: accessToken (corpo) + cookie refresh_token (httpOnly)
    Note over F: o access token fica só em memória
    F->>A: demais chamadas com Authorization: Bearer
    A-->>F: 401 (token vencido)
    F->>A: POST /auth/refresh (cookie)
    A-->>F: novo accessToken + novo cookie (o anterior foi invalidado)
```

- **Rotação do refresh**: cada refresh token vale **uma vez**. O consumo é atômico no banco; usar de novo um token já consumido responde 401, **exceto numa janela de 10 s** (`REFRESH_GRACE_MS`): numa recarga rápida o navegador pode abandonar a página depois de o servidor já ter girado o token, e o cookie novo nunca chega. Dentro da janela o token repetido ainda vale e gera uma sessão nova; o instante do primeiro uso não desliza (`COALESCE`), então a janela não se renova sozinha.
- **Renovação sem corrida**: o front nunca faz duas renovações em paralelo, nem na mesma aba (promessa compartilhada) nem entre abas (Web Locks). Com refresh de uso único, duas renovações simultâneas derrubariam a sessão.
- **Logout** revoga o refresh token no servidor (expira na hora, sem ficar na janela de tolerância) e apaga o cookie. Troca e redefinição de senha e a desativação de um funcionário usam `revokeSessions`, que expira **todos** os refresh tokens do usuário, inclusive os girados há poucos segundos.
- **Sem enumeração de usuários**: login e "esqueci a senha" respondem igual para e-mail existente e inexistente (o login compara com um hash falso quando o usuário não existe, para o tempo de resposta não revelar nada).
- **Conta desativada**: login recusado com 403 "Conta desativada…". **E-mail não confirmado**: 403 `EMAIL_NAO_CONFIRMADO`.

### 8.3 Camadas de proteção, em ordem

1. **`JwtAuthGuard`** (global): quem é você? Falha → 401.
2. **`RolesGuard`** (global): o seu papel pode? Falha → 403.
3. **Service**: o recurso é seu? Pedido de outro cliente → **404**, para não revelar que existe.
4. **Visão enxuta por papel**: a cozinha vê itens, observações e **só o primeiro nome** do cliente, **sem** endereço nem telefone; o entregador vê, antes de aceitar, tudo sobre o pedido (itens, valores, cupom, pagamento, horários) mas do cliente só o **bairro**; depois de aceitar, vê endereço, primeiro nome e **telefone** do cliente (para incidentes), e o telefone some quando a entrega termina.

### 8.4 Privacidade (LGPD)

- Consentimento explícito no cadastro e só os dados necessários.
- Exclusão de conta (`DELETE /me`): nome, e-mail, telefone e endereços são **anonimizados**; pedidos e avaliações permanecem sem identificação, para os relatórios. Com pedido ativo: 409.
- Senhas, tokens, e-mails, telefones e códigos **não aparecem em logs**. A URL do SSE, que carrega o token, também não é registrada.
- Segredos só em variáveis de ambiente; o `.env` está no `.gitignore`.

### 8.5 O que foi verificado e corrigido

Antes da apresentação foi feita uma auditoria com a aplicação rodando (Docker), cobrindo:

- tokens forjados, adulterados, expirados e com algoritmo `none` (todos 401); reuso de refresh token; logout;
- vazamento de dados entre clientes (IDOR) e adulteração de pedidos (totais, preços, quantidades, cupons);
- máquina de estados do pedido e corridas no último item do estoque e no último uso de cupom;
- redirecionamentos por papel, token no armazenamento do navegador, renovação com o token vencido e reconexão do tempo real após queda da API;
- cabeçalhos, CORS, corpo malformado, injeção de SQL e logs.

| Achado | Correção |
|---|---|
| Redirecionamento aberto no `?from=` do login (`/\evil.com` e variantes viravam `//evil.com` no navegador) | `frontend/lib/safeRedirect.ts`, com testes |
| `%00` na URL gerava HTTP 500 em cerca de 8 rotas | Middleware global `rejectNullBytes` (400), com testes |
| Build do Docker falhava (`ERR_PNPM_IGNORED_BUILDS`) por versão de pnpm diferente | `packageManager` fixado em `pnpm@10.33.2` |

### 8.6 Limitações de segurança conhecidas

| Item | Situação |
|---|---|
| Limite de tentativas de login | Não existe (sugestão: `@nestjs/throttler`) |
| Cabeçalhos de segurança (`helmet`) | Não aplicados; `X-Powered-By: Express` está exposto |
| Cookie `Secure` | Não definido (necessário em HTTPS, em produção) |
| Swagger em `/docs` | Público (aceitável em ambiente de estudo) |
| Rotação do refresh | Reuso de um refresh antigo é recusado depois da janela de 10 s, mas **não** revoga a cadeia inteira. Dentro da janela, o token anterior continua valendo (compromisso para não deslogar quem recarrega rápido); logout revoga só o token apresentado, então um token girado há menos de 10 s ainda poderia ser repetido |

---

## 9. Tempo real (SSE)

Mudanças de status chegam às telas por **Server-Sent Events**, sem recarregar.

| Endpoint | Quem | Eventos |
|---|---|---|
| `GET /events/me` | `CLIENTE` | `order.status` dos pedidos dele |
| `GET /events/kitchen` | `COZINHEIRO` | `order.new`, `order.status` |
| `GET /events/delivery` | `ENTREGADOR` | `order.ready`, `order.status` |
| `GET /events/admin` | `ADMIN` | `order.new`, `order.status` |

**Como funciona**

- O `EventSource` do navegador **não aceita cabeçalhos**, então o access token vai em `?access_token=` (por isso `@AllowQueryToken()` existe e só nesses endpoints). A URL **não é registrada em log**.
- **Eventos só depois do commit** da transação (ver [seção 6](#6-ciclo-de-vida-do-pedido)).
- **Heartbeat** a cada 15 s: o proxy do Next encerra conexões ociosas após 30 s.
- O stream **termina quando o access token que o abriu expira**. O hook `useEventStream` percebe, renova a sessão e reabre a conexão; se a conexão cair, o navegador reconecta sozinho e a tela é atualizada para recuperar eventos perdidos.
- Cabeçalho `x-accel-buffering: no` evita que proxies segurem os eventos.

**Limitação**: o barramento de eventos é um `Subject` **em memória**. Com mais de uma instância da API seria preciso um broker (Redis, por exemplo). Para a demonstração, uma instância basta.

---

## 10. E-mail

O envio **nunca bloqueia o pedido**: ele passa por uma fila no próprio banco (padrão *outbox*).

```mermaid
flowchart LR
    T["Evento no pedido<br/>(mesma transação)"] --> O[("email_outbox<br/>PENDENTE")]
    O --> J["OutboxJob<br/>a cada 5 s, até 20"]
    J -->|"SMTP ok"| E["ENVIADO"]
    J -->|"sem SMTP ou @demo.com em SMTP remoto"| S["SIMULADO"]
    J -->|"erro"| R["PENDENTE<br/>tenta de novo"]
    R -->|"5 tentativas"| X["FALHOU"]
```

**E-mails enviados**: confirmação de conta (código), recuperação de senha, senha alterada, pedido confirmado (pago), pronto para retirada (só retirada), saiu para entrega (só entrega), entregue ou retirado (com convite para avaliar) e cancelado/estornado.

| Estado | Significado |
|---|---|
| `PENDENTE` | Aguardando envio ou nova tentativa |
| `ENVIADO` | Entregue ao servidor SMTP |
| `SIMULADO` | Só registrado no banco: sem SMTP configurado, ou conta `@demo.com` com SMTP remoto |
| `FALHOU` | Esgotou as 5 tentativas |

- **Espera entre tentativas** crescente: 2, 4, 8 e 16 minutos (`2^tentativa` min).
- Contas `@demo.com` são de terceiros: com SMTP remoto elas **nunca** recebem e-mail de verdade. Com MailHog ou SMTP local, recebem.
- O log registra só o identificador do e-mail e a tentativa, **nunca** o destinatário.
- `pnpm outbox` lista os últimos e-mails gravados, com o estado de cada um.
- Aparência (cores, rodapé, textos, estrutura): `backend/src/templates/email/` (`theme.ts`, `messages.ts`, `layout.ts`). `pnpm mail:preview` gera exemplos.

**Destinos de envio**

| Cenário | Configuração |
|---|---|
| Demonstração (padrão do Docker) | `SMTP_HOST=mailhog`, porta 1025, sem usuário e senha. Caixa de entrada em `http://localhost:8025`. **Nada sai para a internet** |
| E-mail real (Gmail) | `SMTP_HOST=smtp.gmail.com`, porta 465, `SMTP_USER` e `SMTP_PASS` (senha de app). Veja o `README` |

> Quem clona o repositório **não recebe seus e-mails**: o `.env` não é versionado e o MailHog é local de cada máquina. Credenciais SMTP reais só devem existir no `.env` local, nunca em `.env.example` nem em commit.

---

## 11. Pagamento

O pagamento é **simulado** (escopo do PRD), mas atrás de uma interface, para poder trocar por um provedor real sem mexer na regra de pedidos.

```ts
// backend/src/services/payment.gateway.ts
abstract class PaymentGateway {
  abstract charge(input: { amountCents; method; cardLast4? }):
    Promise<{ approved: boolean; reference: string }>;
  abstract refund(reference: string): Promise<void>;
}
```

| Implementação | Comportamento |
|---|---|
| `MockPaymentGateway` (atual) | Aprova tudo, **exceto** cartão terminado em `0000` (recusado, 402). Gera a referência `mock-…`. O estorno não faz nada |

**Para integrar um provedor real** (Mercado Pago, Stripe…): criar uma classe que estenda `PaymentGateway`, registrá-la no módulo no lugar de `MockPaymentGateway` e, no caso de PIX, tratar a confirmação por webhook. A regra de pedidos, o estoque, o cupom e os e-mails não mudam.

A tela de checkout informa "Pagamento simulado · nenhum valor é cobrado".

---

## 12. Front-end

### 12.1 Rotas e acesso

| Rota | Quem acessa |
|---|---|
| `/`, `/login`, `/cadastro`, `/esqueci-senha`, `/redefinir-senha`, `/confirmar-email`, `/carrinho` | Todos |
| `/checkout` | Todos; sem login, pede para entrar |
| `/pedidos`, `/pedidos/[id]`, `/configuracoes` | `CLIENTE` |
| `/cozinha` | `COZINHEIRO` |
| `/entregas` | `ENTREGADOR` |
| `/admin` e `/admin/{pedidos,cardapio,cupons,entrega,horarios,equipe}` | `ADMIN` |

O componente `RequireRole` (nos `layout.tsx` de cada área) aplica a regra:

- **Visitante** numa área protegida → `/login?from=<caminho>`; depois do login, volta ao caminho pedido.
- **Perfil errado** → vai para a própria tela inicial.
- **Já logado** abrindo `/login` → vai para a tela inicial do perfil.
- O parâmetro `from` passa por `safeRedirect`: só aceita caminhos do próprio site (rejeita `//`, `\`, esquemas como `javascript:` e caracteres de controle).

### 12.2 Estado e dados

| Peça | Papel |
|---|---|
| `lib/api.ts` | Instância única do Axios (`baseURL: /api`, `withCredentials`, timeout de 15 s). O interceptor de requisição põe o `Bearer`; o de resposta padroniza erros em `HttpError` e, em 401 com sessão aberta, renova o token e repete a requisição **uma vez** |
| `lib/services.ts` | Uma função por chamada à API, tipada com `lib/types.ts` |
| TanStack Query | Cache, `isPending` e `isError` das listas |
| `AuthProvider` | Sessão e papel; ao abrir o app chama `POST /auth/refresh` |
| `CartProvider` | Sacola do pedido |
| `ConfirmProvider` | `useConfirm()`, uma janela do app no lugar do `confirm()` do navegador |
| `useEventStream` | Conexão SSE com reconexão e renovação do token |
| `useReorder` | "Pedir de novo", respeitando estoque e disponibilidade |
| React Hook Form + Zod | Formulários, com schemas em `frontend/schemas/` (`auth`, `admin`, `review`) |

A ordem dos providers (`app/_providers/index.tsx`) é `QueryClientProvider` → `AuthProvider` → `CartProvider` → `ConfirmProvider`.

> **O front nunca é a única defesa.** O Zod valida no navegador e mostra o erro abaixo do campo, mas a API repete toda a validação (DTO + regras) e responde 422.

### 12.3 Modo demonstração (MSW)

Com `NEXT_PUBLIC_USE_MOCKS=true`:

- O MSW intercepta as chamadas no navegador; o "banco" fica no `localStorage` e é sincronizado entre abas (`BroadcastChannel`).
- A sessão é **por aba**, o que facilita abrir um papel em cada aba.
- O código de confirmação de e-mail é sempre `123456`.
- Eventos de tempo real são simulados e entregues às outras abas.

Com a API real, a sessão (cookie) é do **navegador inteiro**: para ver vários papéis ao mesmo tempo, use janelas isoladas (uma normal e as demais anônimas).

### 12.4 Aparência

Baseada no UI Kit "Langus Burgers": papel `#FCF9F2`, vermelho-tijolo `#A83223`, carvão `#1E1B18` e fonte Plus Jakarta Sans. Os tokens ficam no `@theme` de `app/globals.css`. Janelas, gavetas, confirmações, abas e filtros usam shadcn/ui. Detalhes em [`design-system.md`](design-system.md) e [`ui-patterns.md`](ui-patterns.md).

---

## 13. Configuração e execução

### 13.1 Variáveis de ambiente

Copie `.env.example` para `.env` na raiz. O `.env` não é versionado.

| Variável | Padrão | Função |
|---|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `delivery` | Credenciais do contêiner PostgreSQL |
| `DATABASE_URL` | `postgres://delivery:delivery@postgres:5432/delivery` | Conexão da API (a API **não sobe** sem ela) |
| `JWT_ACCESS_SECRET` | `troque-este-segredo-access` | Segredo do JWT. **Troque fora do ambiente de estudo** |
| `JWT_ACCESS_TTL` | `15m` | Validade do access token |
| `JWT_REFRESH_TTL` | `7d` | Validade do refresh token e do cookie |
| `DEMO_EXPOSE_CONFIRM_CODE` | `false` | Só para o Postman: o cadastro devolve o código na resposta. Com e-mail real, mantenha `false` |
| `SMTP_HOST`, `SMTP_PORT` | `mailhog`, `1025` | Servidor SMTP |
| `SMTP_USER`, `SMTP_PASS` | vazios | Credenciais SMTP (Gmail: senha de app) |
| `MAIL_FROM` | `Delivery <no-reply@delivery.local>` | Remetente |
| `APP_URL` | `http://localhost:5173` | Origem do front: base dos links dos e-mails **e** origem permitida no CORS |
| `API_URL` | `http://localhost:3000` | Endereço da API |
| `TZ` | `America/Sao_Paulo` | Fuso do servidor |

Variáveis do front (definidas no `docker-compose.yml`): `API_PROXY` (destino do `rewrite` de `/api/*`) e `NEXT_PUBLIC_USE_MOCKS`.

### 13.2 Serviços do Docker Compose

| Serviço | Imagem | Porta | Observação |
|---|---|---|---|
| `postgres` | `postgres:17-alpine` | 5432 | Volume `pgdata`; só sobe a API depois do healthcheck |
| `mailhog` | `mailhog/mailhog:v1.0.1` | 127.0.0.1:8025 | Caixa de entrada de teste; SMTP em `mailhog:1025` |
| `backend` | `./backend` | 3000 | `pnpm start:dev` com `src` montado como volume |
| `frontend` | `./frontend` | 5173 | `NEXT_PUBLIC_USE_MOCKS=false` |

### 13.3 Comandos

| Comando | O que faz |
|---|---|
| `docker compose up -d` | Sobe tudo |
| `docker compose exec backend pnpm seed` | Cria os dados de demonstração |
| `docker compose exec backend pnpm seed --reset` | Apaga tudo e recria os dados |
| `docker compose exec backend pnpm seed --menu` | Só acrescenta ao cardápio os itens do seed que o banco ainda não tem; não altera nem apaga nada (um item do seed que o admin tenha excluído volta) |
| `docker compose down` | Derruba os contêineres e **mantém** o volume do banco |
| `docker compose down -v` | Derruba e **apaga** o banco |
| `pnpm install` / `pnpm dev` / `pnpm seed` | Fluxo sem Docker (PostgreSQL local na porta 5433) |
| `pnpm outbox` | Lista os últimos e-mails gravados |
| `pnpm build` / `pnpm lint` / `pnpm test` | Build, lint e testes unitários em todos os pacotes |

### 13.4 Dados de demonstração (seed)

- **Usuários** (senha `123456`): `cliente@demo.com`, `cozinha@demo.com`, `entregador@demo.com`, `entregador2@demo.com`, `admin@demo.com`.
- **Cupons**: `BEMVINDO10` (10%, pedido mínimo), `FRETEGRATIS`, `DESC5` (valor fixo) e `EXPIRADO` (data final no passado, mas ainda aceito).
- **Cardápio** com 14 itens em 4 categorias (hambúrgueres, acompanhamentos, bebidas e sobremesas), fotos, opções obrigatórias, adicionais e ingredientes removíveis; **bairros e faixas** de Santa Helena (seção 7.3); loja aberta o dia todo.

---

## 14. Testes e qualidade

| Tipo | Ferramenta | Onde | Comando |
|---|---|---|---|
| Unitários do back (22 arquivos, 149 testes) | Vitest | `backend/test/unit/` | `pnpm --filter backend test` |
| e2e do back (fluxos e matriz de papéis) | Vitest + PostgreSQL | `backend/test/e2e/` | `pnpm test:e2e` (usa o banco `delivery_test`, apagado a cada execução) |
| Coleção Postman | Newman | `backend/test/postman/` | `pnpm test:postman` (com a API rodando) |
| Unitários do front (6 arquivos, 50 testes) | Vitest | `frontend/mocks/*.spec.ts`, `frontend/test/unit/` | `pnpm --filter frontend test` |
| Componentes do front | Playwright (Google Chrome) | `frontend/test/components/` | `pnpm test:ui` |

- Os testes de preço, horário e avaliação do front (`frontend/mocks/*.spec.ts`) e do back (`backend/test/unit/*.rules.spec.ts`) cobrem **os mesmos casos**: são o contrato executável entre as duas pontas.
- Os testes de componente montam cada componente sozinho (galeria em `frontend/test/gallery/`), sem subir o app nem a API.
- A matriz de papéis (`rbac.e2e-spec.ts`) confere, para cada rota, quem pode e quem não pode chamar.
- Lint: `oxlint` no back (0 erros) e `eslint` no front (limpo).

**Cobertura funcional dos testes e2e e de regra**: corrida no último item do estoque, corrida no último uso do cupom, pagamento duplicado, cancelamento com estorno, transições inválidas, loja fechada, IDOR e adulteração de pedido.

---

## 15. Operação e solução de problemas

### 15.1 Verificações rápidas

| Verificação | Como |
|---|---|
| API de pé | `curl localhost:3000/health` (200) |
| Documentação interativa | `http://localhost:3000/docs` |
| E-mails de teste | `http://localhost:8025` |
| Logs da API | `docker compose logs -f backend` |
| Estado da fila de e-mails | `pnpm outbox` |

### 15.2 Problemas comuns

| Sintoma | Causa | Solução |
|---|---|---|
| Entrar numa conta "derruba" a sessão de outra janela | Com a API real, o cookie é do navegador inteiro | Use janelas isoladas (normal + anônimas) ou o modo demonstração (sessão por aba) |
| Build do Docker falha com `ERR_PNPM_IGNORED_BUILDS` | O contêiner instalou um pnpm diferente do 10 | O `packageManager` do `backend/package.json` já fixa `pnpm@10.33.2`; atualize o repositório |
| Telas sem estilo no `next dev` | Cache em disco do Turbopack preso ao CSS antigo | Já desativado em `next.config.ts` (`turbopackFileSystemCacheForDev: false`); reinicie o front |
| Os e-mails não chegam | O destino é o MailHog, que não envia para a internet | Abra `http://localhost:8025`. Para e-mail real, configure o SMTP no `.env` |
| E-mail de conta `@demo.com` fica `SIMULADO` | Com SMTP remoto, contas `@demo.com` nunca recebem | Cadastre um cliente com um e-mail seu |
| Links dos e-mails só abrem na sua máquina | `APP_URL` aponta para `localhost` | Defina `APP_URL` com o endereço usado de verdade |
| A cozinha ou o entregador não atualizam sozinhos | Conexão SSE caída ou API fora do ar | `curl localhost:3000/health`; o front reconecta sozinho, e um F5 resolve |
| 409 "Loja fechada." | Fora do horário configurado | Ajuste em `/admin/horarios` |
| Pedidos e usuários de teste poluindo a demonstração | Dados de ensaios anteriores | `docker compose exec backend pnpm seed --reset` |
| A API não sobe: "DATABASE_URL" ausente | Falta o `.env` | `cp .env.example .env` |
| Porta 5432 ocupada | PostgreSQL local ocupando a porta do Compose | Pare o PostgreSQL local; o fluxo sem Docker usa a 5433 |

### 15.3 Antes de uma apresentação

1. `docker compose up -d` e conferir `curl localhost:3000/health`.
2. `docker compose exec backend pnpm seed --reset` (banco limpo, primeiro pedido será o `#1001`).
3. Uma janela normal e três anônimas (cliente, cozinha, entregador, admin), MailHog e Swagger abertos.
4. Conferir `APP_URL` se a demonstração não for na mesma máquina.

---

## 16. Como estender o sistema

**Adicionar uma rota**

1. Crie (ou use) o controller em `controllers/` com `@Roles(...)` ou `@Public()` e o DTO em `dtos/`.
2. Ponha a regra no service; se for pura (sem banco), em `rules/`, com teste.
3. Registre no módulo de `modules/`.
4. Documente em `docs/contrato-api.md` e chame a rota por `frontend/lib/services.ts` (com o tipo em `types.ts`).
5. Se o modo demonstração precisar dela, acrescente o handler em `frontend/mocks/handlers.ts`.

**Adicionar ou mudar uma tabela**

1. Altere ou crie a entidade em `models/` (e exporte em `models/index.ts`).
2. `pnpm --filter backend db:generate` gera a migration; confira o SQL e adicione-a em `database/migrations/index.ts`.
3. As migrations pendentes rodam sozinhas ao subir a API.

**Trocar o gateway de pagamento**: ver [seção 11](#11-pagamento).

**Novo e-mail**: acrescente o texto em `templates/email/messages.ts`, o gatilho em `NotificationsService` e rode `pnpm mail:preview` para conferir.

**Novo evento em tempo real**: acrescente o tipo em `DomainEvent`, publique-o **depois do commit** pelo `OrderLifecycle.run`, ajuste o filtro do canal em `events.controller.ts` e inclua o tipo na lista `TYPES` de `useEventStream`.

---

## 17. Decisões de projeto e limitações conhecidas

### 17.1 Decisões

| Decisão | Motivo |
|---|---|
| Front antes do back-end, com MSW e testes como contrato | Permitiu validar telas e regras cedo; o back passou nos mesmos casos |
| Front e API na mesma origem (`rewrites`) | O cookie `httpOnly` do refresh funciona sem CORS complexo |
| Access token em memória + refresh em cookie `httpOnly` | O JavaScript da página não consegue ler o refresh token (reduz o impacto de XSS) |
| Refresh de uso único com rotação e janela de 10 s | Roubar um refresh token já usado não serve de nada depois da janela; a janela evita deslogar quem recarrega a página rápido (o navegador abandona a resposta com o cookie novo) |
| Pagamento atrás de `PaymentGateway` | Trocar por um provedor real sem mexer no restante |
| Outbox no PostgreSQL em vez de fila externa | Sem Redis; o e-mail nasce na mesma transação do pedido e falha de envio não bloqueia nada |
| SSE em vez de WebSocket | O fluxo é só do servidor para a tela, e o SSE é mais simples e atravessa proxies |
| Retrato do item na linha do pedido (sem FK) | O histórico não muda quando o cardápio muda |
| Endereço copiado no pedido (`jsonb`) | Idem, para o endereço |
| Estoque baixa no pagamento | Pedido não pago nunca prende estoque |
| Dinheiro em centavos inteiros | Evita erro de arredondamento |
| Migrations e `synchronize: false` | O schema é versionado e reproduzível |

### 17.2 Limitações

- **Gateway de pagamento simulado** (por escopo do PRD).
- **SSE em memória**: uma única instância da API.
- **Limite de tentativas de login**, `helmet` e cookie `Secure` ainda não existem (ver [8.6](#86-limitações-de-segurança-conhecidas)).
- **Distâncias dos bairros** do seed são estimativas, ajustáveis no painel.
- **Sem rastreio do entregador no mapa**: só o status por etapas (escopo do PRD).

### 17.3 Ideias para o futuro

Chat em tempo real entre cliente, cozinha e entregador (WebSocket), rastreio no mapa, pagamento real com webhook, frete calculado por mapa, notificações push e WhatsApp, app instalável (PWA), atribuição automática de entregador e várias unidades. Algumas já estavam fora do escopo do PRD de propósito.
