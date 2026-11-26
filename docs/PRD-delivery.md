# PRD — Sistema de Delivery para Restaurantes

**Grupo:** Delivery (Tema 3) · **Status:** Rascunho v0.3 · **Data:** 2026-11-26
**Stack:** Front-end Next.js (App Router) + React + TypeScript + Tailwind · Back-end NestJS · PostgreSQL + TypeORM · Tempo real via SSE
**Repositório:** monorepo pnpm (`frontend/`, `backend/`, `docker-compose.yml`)

> **Changelog v0.4:** front-end migrado de Vite para **Next.js App Router**, seguindo o material da disciplina (Tailwind, React Hook Form + Zod, Axios com camada de serviço, Context + hooks). O token do SSE vai na query string (§7).
>
> **Changelog v0.3:** decisões de regra fechadas (cupom, frete, horário, chave de CEP); novas funcionalidades (recuperar senha, reenviar confirmação, tempo real para cozinha/entregador, relatórios do admin, imagem por URL); SSE adotado; e-mail via outbox no PostgreSQL; estratégia "front primeiro, contrato depois" (§10).

---

## 1. Contexto e problema

Uma rede regional de restaurantes quer um aplicativo próprio de delivery para ampliar a presença digital, reduzir a dependência de aplicativos terceirizados e oferecer uma experiência mais personalizada. Hoje os pedidos chegam por canais diferentes, o que dificulta o controle operacional e aumenta os custos de venda.

O sistema deve cobrir todo o processo, da seleção dos itens do cardápio até o acompanhamento da entrega.

## 2. Objetivos

- Centralizar o recebimento e a gestão de pedidos em um único canal.
- Dar à cozinha e aos entregadores uma visão clara do que fazer e em que ordem.
- Dar ao cliente transparência sobre o andamento do pedido.
- Dar à administração controle sobre cardápio, promoções, cupons e taxas.

### Métricas de sucesso (sugeridas, a validar)
| Métrica | Meta |
|---|---|
| Pedido completo (do carrinho ao "Pago") sem erro | ≥ 95% dos fluxos de teste |
| Tempo de atualização de status visível ao cliente | ≤ 3 s |
| Cobertura dos 9 requisitos funcionais oficiais (e do RF10 extra) por testes de aceitação | 100% |

## 3. Escopo

### Dentro do escopo
- Cadastro, autenticação própria do Delivery (JWT + refresh token + RBAC) e controle de perfis.
- Recuperação de senha e reenvio do e-mail de confirmação.
- Atualização em tempo real (SSE) para cliente, cozinha e entregador.
- Painel de relatórios do administrador (RF10).
- Imagem do item do cardápio por URL.
- Script de seed com dados de demonstração (cardápio, bairros, faixas, cupons e usuários de teste).
- Cardápio único da rede, com personalização de itens e controle de estoque por quantidade.
- Horário de funcionamento da loja.
- Carrinho, checkout, taxa de entrega por faixa de distância e frete grátis.
- Notificações ao cliente na tela e por e-mail.
- Pagamento **simulado** (gateway mock).
- Fila de pedidos da cozinha e fila de entregas.
- Cupons e promoções.
- Avaliação de pedido e de entregador.

### Fora do escopo
- Integração com gateway de pagamento real.
- Localização em tempo real do entregador no mapa (só status por etapas).
- Cardápio, estoque ou preços diferentes por unidade.
- Estoque por opção/adicional (o estoque é controlado só no item).
- Upload de arquivos de imagem (usa-se apenas URL).
- Cancelamento de pedido pelo entregador.
- Aplicativo mobile nativo.
- Atribuição automática de entregador.
- Pedidos agendados (somente entrega imediata).
- Autenticação compartilhada entre grupos (cada grupo mantém o próprio login).
- Emissão de nota fiscal.

## 4. Perfis de usuário

| Perfil | Descrição | Principais ações |
|---|---|---|
| Cliente | Faz pedidos | Cadastrar-se, ver cardápio, montar pedido, pagar, acompanhar, cancelar (até o início do preparo), avaliar |
| Cozinheiro | Prepara os pedidos | Ver pedidos pendentes, marcar em preparo/pronto, cancelar pedido |
| Entregador | Leva o pedido | Ver fila de prontos, aceitar entrega, marcar como entregue |
| Administrador | Gerencia a operação | Cardápio e estoque, horário de funcionamento, faixas de taxa, cupons e promoções, usuários internos, cancelamento de pedidos (inclusive em entrega), relatórios |

Cozinheiros, entregadores e administradores são criados por um administrador. Só clientes têm autocadastro.

## 5. Requisitos funcionais

Os RF 1 a 9 vêm do enunciado oficial. Os critérios de aceite são o detalhamento do grupo.

### RF1 — Cadastro e autenticação
- O cliente se cadastra com nome, e-mail, telefone e senha, e cadastra ao menos um endereço (com CEP/bairro).
- Login via JWT (access token) com refresh token; logout invalida o refresh token.
- O cadastro exige **confirmação de e-mail**: o sistema envia um link com token de uso único e expiração; o login só é liberado após a confirmação.
- A autenticação é **própria do Delivery**: o módulo `auth` do NestJS emite e valida os tokens. Não há serviço de login compartilhado com os outros grupos.
- Acesso às rotas controlado por papel (RBAC).
- **Tokens:** access token JWT de vida curta (15 min), mantido **em memória** no front; refresh token (7 dias) em **cookie `httpOnly`**, com rotação a cada uso.
- **Reenvio de confirmação:** o usuário não confirmado pode pedir novo e-mail de confirmação (o token anterior é invalidado; limite de 1 reenvio por minuto).
- **Recuperação de senha:** "Esqueci minha senha" envia e-mail com link de token de uso único e expiração de 30 min; ao redefinir, todos os refresh tokens do usuário são invalidados. A resposta da API é a mesma exista ou não o e-mail (não revela cadastro).
- **Exclusão de conta:** o cliente pode excluir a própria conta, exceto se tiver pedido ativo (qualquer status diferente de ENTREGUE ou CANCELADO). Nesse caso a exclusão é bloqueada com mensagem clara até a conclusão do pedido.
- **Aceite:** e-mail único; senha armazenada com hash; rota de outro perfil retorna 403; exclusão de conta com pedido ativo é recusada; link de recuperação usado ou expirado é recusado; login de e-mail não confirmado é recusado com opção de reenvio.

### RF2 — Visualização do cardápio
- Cardápio único da rede, organizado por categorias.
- Cada item tem nome, descrição, preço (em centavos), **imagem por URL** (opcional) e categoria.
- Cada item tem **quantidade em estoque** (só o item; opções e adicionais não têm estoque). O estoque é baixado **ao confirmar o pagamento** e devolvido se o pedido for cancelado. Se o item esgotar antes do pagamento, o cliente vê "item esgotado" ao pagar, e o pagamento não é efetivado.
- Item com estoque zero ou inativo aparece como indisponível e não pode ser adicionado ao carrinho.
- **Horário de funcionamento:** o administrador configura **um par abertura/fechamento por dia da semana** (ou marca o dia como fechado), no fuso fixo `America/Sao_Paulo`. Fechamento após a meia-noite é permitido (ex.: 18:00–01:00). Fora do horário, o cardápio pode ser consultado, mas a **criação de pedido** é bloqueada com mensagem clara. Pedido já criado em AGUARDANDO_PAGAMENTO antes do fechamento ainda pode ser pago dentro dos 15 min.
- **Aceite:** alteração feita pelo administrador aparece para o cliente sem redeploy; dois pedidos simultâneos não vendem mais unidades do que o estoque (baixa atômica no banco).

### RF3 — Pedidos personalizados
Um item pode ter:
- **Grupos de opções obrigatórias** (tamanho, sabor), com mínimo e máximo de escolhas.
- **Adicionais pagos**, com preço.
- **Ingredientes removíveis**, sem custo.
- **Observação** em texto livre.

**Aceite:** o preço do item é recalculado pelo back-end (nunca confiar no valor enviado pelo front); a cozinha vê a personalização completa.

### RF4 — Taxa de entrega automática
- Cada **bairro** mapeia para uma distância (km) até a unidade, em tabela interna (`DeliveryZone`), com **prefixo de CEP opcional** para validação cruzada. Não há consulta a serviços externos de CEP (a demo roda offline).
- A distância cai em uma **faixa**, cada uma com um valor de taxa (valores iniciais da demonstração, editáveis pelo administrador):

  | Faixa | Taxa |
  |---|---|
  | Até 3 km | R$ 5,00 |
  | De 3 a 6 km | R$ 8,00 |
  | De 6 a 10 km | R$ 12,00 |

- Há **frete grátis** acima de um valor mínimo de pedido (configurável; valor inicial: R$ 80,00). O mínimo é medido sobre o **subtotal dos itens após o desconto do cupom**.
- Endereço fora das faixas é rejeitado com mensagem clara.
- **Aceite:** a taxa é exibida no checkout antes da confirmação.

### RF5 — Pagamento (simulado)
- Formas: definidas no mock (ex.: Pix e cartão). Sem integração real.
- Interface `PaymentGateway` com implementação `MockPaymentGateway`.
- O mock aprova por padrão e permite **recusa forçada** por valor de teste (ex.: cartão final `0000`).
- Cancelamento de pedido já pago gera **estorno automático** no mock (pagamento passa a "Estornado").
- **Aceite:** pagamento aprovado leva o pedido a "Pago"; recusado mantém "Aguardando pagamento" e permite nova tentativa.

### RF6 — Pedidos pendentes na cozinha
- O cozinheiro vê os pedidos pagos, em ordem de chegada, com itens e personalizações.
- Ações: **Iniciar preparo** e **Marcar como pronto**.
- A fila da cozinha atualiza em **tempo real via SSE** (novo pedido pago aparece sem recarregar a página).
- **Aceite:** pedido não pago nunca aparece na cozinha; novo pedido pago aparece na tela da cozinha em até 3 s.

### RF7 — Status das entregas
- Pedidos prontos entram em uma **fila de entregas**; o entregador aceita um pedido da fila.
- Ao **aceitar** o pedido, o entregador fica atribuído a ele e o status passa a **Saiu para entrega**. Depois, o entregador marca **Entregue**.
- O cliente vê as mudanças de status em tempo real via **SSE**. A fila de entregas do entregador também atualiza por SSE (pedido que fica PRONTO aparece; pedido aceito por outro some).
- **Aceite:** dois entregadores não conseguem aceitar o mesmo pedido (controle de concorrência).

### RF8 — Promoções e cupons
O administrador cria cupons com:
- Tipo de desconto: **percentual** (com teto opcional) ou **valor fixo**.
- **Pedido mínimo**.
- **Validade** (início e fim) e **limite de usos** (total e por cliente).
- Opção de **frete grátis**.

Regras de aplicação:
- **Um cupom por pedido.**
- O desconto percentual incide **apenas sobre o subtotal dos itens**, nunca sobre a taxa de entrega.
- O cupom é **validado** ao aplicá-lo no checkout, mas o uso só é **consumido no pagamento**, de forma atômica (mesmo padrão do estoque), para que dois clientes não ultrapassem o limite de usos.

**Aceite:** cupom expirado, esgotado ou abaixo do mínimo é recusado com o motivo; o desconto nunca deixa o total negativo; dois pagamentos simultâneos com o último uso disponível: só um é efetivado.

### RF9 — Avaliações
- Após o status **Entregue**, o cliente avalia o **pedido** e o **entregador**, separadamente.
- Nota de 1 a 5 e comentário opcional.
- Uma avaliação de cada tipo por pedido.
- **Aceite:** avaliação antes de "Entregue" é bloqueada; a média do entregador é calculada.

### RF10 — Relatórios do administrador (extra do grupo)
Painel somente leitura, com filtro por período:
- Total de pedidos e faturamento (pedidos pagos, descontando cancelados/estornados).
- Ticket médio.
- Pedidos por status.
- Itens mais vendidos (top 10).
- Uso de cupons.
- Avaliação média do pedido e ranking de entregadores por média.

Os dados vêm dos pedidos e avaliações anonimizados ou não; o relatório nunca exibe e-mail ou telefone.

**Aceite:** os números batem com os pedidos do seed; somente o administrador acessa (403 para os demais).

## 6. Ciclo de vida do pedido

```
AGUARDANDO_PAGAMENTO → PAGO → EM_PREPARO → PRONTO → SAIU_PARA_ENTREGA → ENTREGUE
         └──────────────┴──────┴────────────┴─────────┴──────────→ CANCELADO
                                                          (SAIU_PARA_ENTREGA: só administrador)
```

| Transição | Quem executa |
|---|---|
| Criar pedido → AGUARDANDO_PAGAMENTO | Cliente |
| → PAGO | Sistema (retorno do gateway) |
| PAGO → EM_PREPARO | Cozinheiro |
| EM_PREPARO → PRONTO | Cozinheiro |
| PRONTO → SAIU_PARA_ENTREGA | Entregador (ao aceitar o pedido da fila, ficando atribuído a ele) |
| SAIU_PARA_ENTREGA → ENTREGUE | Entregador |
| → CANCELADO | Cliente (até PAGO, antes de iniciar preparo); Cozinha (até PRONTO); Administrador (a qualquer momento antes de ENTREGUE, inclusive em SAIU_PARA_ENTREGA, para entrega que falhou); Sistema (expiração de 15 min em AGUARDANDO_PAGAMENTO) |

**Expiração:** pedido em AGUARDANDO_PAGAMENTO que não for pago em **15 minutos** é cancelado automaticamente pelo sistema (transição → CANCELADO, executada pelo sistema, sem estoque, cupom ou estorno a devolver).

Efeitos do cancelamento:
- Se o pedido ainda estava em AGUARDANDO_PAGAMENTO, nada é devolvido: estoque, cupom e pagamento ainda não foram efetivados.
- Se o pedido já estava PAGO ou além, o estoque é devolvido, o uso do cupom é liberado e o pagamento é estornado no mock.

Qualquer transição fora desta tabela é rejeitada pelo back-end. Cada mudança é registrada em histórico (quem, quando, de/para).

## 7. Requisitos não funcionais

| Categoria | Requisito |
|---|---|
| Desempenho | Respostas da API em até 500 ms (p95) para leituras comuns, em carga de demonstração |
| Tempo real | Mudança de status refletida ao cliente, à cozinha e ao entregador em até 3 s, via **SSE** (um endpoint `text/event-stream` por perfil, autenticado; o cliente reconecta automaticamente). `EventSource` não aceita header `Authorization`: o access token (15 min) vai em `?access_token=` e o back-end **nunca** deve registrar essa URL em log |
| Dinheiro | Valores monetários armazenados e trafegados em **centavos (inteiro)**; nunca `float`. Itens do pedido guardam **snapshot** de nome, preço e opções no momento da compra |
| Disponibilidade | Meta simbólica de 99% durante o período de avaliação; falha em serviços auxiliares (ex.: envio de e-mail) não impede o fluxo do pedido |
| Segurança básica | Senhas com hash, JWT com expiração curta, validação de entrada em todos os endpoints, autorização por papel |
| Consistência | Total do pedido sempre calculado no back-end; operações de pagamento e cupom em transação |
| Usabilidade | Interface responsiva, utilizável em celular |
| Notificações | Mudanças de status aparecem na tela em tempo real e também por **e-mail real** via SMTP do Gmail (senha de app). Eventos por e-mail: confirmação de e-mail no cadastro, pedido confirmado (pago), saiu para entrega, entregue (com convite para avaliar) e pedido cancelado/estornado. Falha no envio não pode bloquear o pedido: o envio é assíncrono via **outbox no PostgreSQL** (tabela `EmailOutbox` processada por job periódico do `@nestjs/schedule`, com até 5 tentativas e espera crescente); não há Redis. Também são enviados por e-mail: reenvio de confirmação e recuperação de senha. Credenciais SMTP ficam em variáveis de ambiente, nunca no repositório |
| Privacidade (LGPD) | Coletar apenas dados necessários; consentimento explícito no cadastro; o cliente pode excluir a conta: nome, e-mail, telefone e endereços são anonimizados, e pedidos e avaliações são mantidos sem identificação para relatórios; e-mail e telefone não aparecem em logs |
| Testes | Testes unitários nas regras críticas: taxa de entrega por faixa, validação de cupom, máquina de estados do pedido (incluindo expiração de 15 min), cálculo de total, baixa de estoque e bloqueio de exclusão de conta com pedido ativo |

## 8. Arquitetura (visão geral)

- **Monorepo:** pnpm workspace com `frontend/` e `backend/`; `docker compose` sobe PostgreSQL, back-end e front-end.
- **Front-end:** Next.js (App Router) + TypeScript, seguindo as aulas da disciplina: Tailwind CSS; React Hook Form + Zod (um schema por formulário em `schemas/`); Axios com instância e interceptors e uma camada de serviço por recurso (`lib/services.ts`); Context API com hook por contexto (`app/_providers`); TanStack Query para dados do servidor. As telas de dados são Client Components, para que o MSW (que roda só no navegador) simule a API enquanto o back-end não existe (§10). Rotas por papel (cliente, cozinha, entregador, admin) protegidas por layout.
- **Back-end:** NestJS em módulos (auth, users, menu, orders, payments, delivery, coupons, reviews, notifications, settings, reports) e um comando de seed. Documentação da API via Swagger (`@nestjs/swagger`).
- **Banco:** PostgreSQL com TypeORM e migrations.
- **Tempo real:** SSE (`@Sse()` do NestJS) para clientes, cozinha e entregadores.
- **Jobs:** `@nestjs/schedule` para expiração de pedidos (15 min) e processamento do outbox de e-mail.
- **Pagamento:** interface `PaymentGateway` com implementação mock substituível.
- **API:** REST em JSON, com o formato de erro padrão do NestJS (`statusCode`, `message`, `error`).

## 9. Entidades principais (rascunho)

`User` (com papel) · `Address` · `Category` · `MenuItem` · `OptionGroup` · `Option` · `Order` · `OrderItem` · `OrderStatusHistory` · `Payment` · `DeliveryZone` (bairro/CEP → km) · `DeliveryFeeBand` · `Coupon` · `CouponUsage` · `Review` · `StoreSettings` (horário, frete grátis) · `RefreshToken` · `EmailVerificationToken` · `PasswordResetToken` · `EmailOutbox` · `OpeningHours` (por dia da semana)

O pedido guarda também o entregador atribuído, o endereço usado (cópia no momento da compra), a taxa de entrega e o desconto aplicado.

## 10. Prazos

| Data | Marco |
|---|---|
| **04/12/2026** | **Entrega final do projeto**: sistema funcionando com todos os RFs |

Todos os 9 RFs oficiais são essenciais (Must); RF10 e as funcionalidades extras (recuperação de senha, reenvio de confirmação) entram na entrega, mas são os primeiros a ser cortados se o prazo apertar.

**Estratégia: front primeiro, contrato depois.** Em vez de dividir por camada em paralelo, a equipe constrói **todo o front-end primeiro**, com MSW (Mock Service Worker) simulando a API e dados fixos. As chamadas ficam centralizadas em uma camada de serviço (`frontend/lib/services.ts`) com tipos TypeScript (`frontend/lib/types.ts`). Ao terminar o front, o conjunto de tipos (`frontend/lib/types.ts`), handlers do MSW e testes de regra de preço (`frontend/mocks/pricing.spec.ts`) **é o contrato**: o back-end é então implementado (e documentado no Swagger) para satisfazê-lo, e o MSW é desligado por variável de ambiente (`NEXT_PUBLIC_USE_MOCKS`).

| Data | Marco interno |
|---|---|
| 26–29/11 | Front-end completo com mocks: telas de cliente, cozinha, entregador e admin |
| 29/11 | Congelamento do contrato (tipos + handlers MSW) |
| 30/11–02/12 | Back-end: RF1 → RF2/RF3 → RF4/RF5 → RF6/RF7 → RF8 → RF9 → RF10, SSE e e-mail |
| 03/12 | Integração (MSW desligado), testes unitários, seed e ensaio da demo |
| **04/12** | **Entrega** |

### 10.1 Dados de demonstração

Um script de seed no back-end popula, de forma reproduzível: cardápio com categorias, opções e estoque; bairros/CEPs com distâncias e faixas de taxa; cupons de exemplo; e um usuário de teste por perfil (cliente, cozinheiro, entregador, administrador). O administrador pode refinar os dados depois pela interface.

### 10.2 Equipe e demonstração

- **Equipe:** 2 pessoas, sem divisão fixa por camada: o trabalho segue as fases da estratégia acima (front inteiro, depois back); testes, seed e documentação são divididos entre as duas.
- **E-mail:** será criada uma conta Gmail dedicada ao projeto, com verificação em duas etapas e **senha de app**, usadas apenas em variáveis de ambiente (`SMTP_USER`, `SMTP_PASS`).
- **Demonstração:** roda **localmente** no notebook, via `docker compose` (PostgreSQL, back-end e front-end). Só o envio de e-mail depende de internet.

## 11. Questões em aberto

Sem questões em aberto na v0.3. Os marcos internos foram definidos em §10 e a divisão por camada foi substituída pela estratégia "front primeiro". Itens a confirmar durante a execução: conta Gmail criada e senha de app testada antes de 30/11.
