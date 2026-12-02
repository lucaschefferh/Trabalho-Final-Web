# Contrato da API (front → back-end)

Gerado a partir do que o front **realmente chama** (`frontend/lib/services.ts`) e do que o mock responde (`frontend/mocks/`).
Os formatos exatos dos corpos e respostas são os tipos de `frontend/lib/types.ts`; as regras de negócio executáveis estão nos testes `frontend/mocks/*.spec.ts` (preço, cupom, frete, horário). **O back-end deve passar por esses mesmos casos.**

Conferência feita: as 49 chamadas do front têm rota no mock, e nenhuma rota do mock está sem uso (exceto `GET /health`).

## Convenções

- Erros no formato do NestJS: `{ statusCode, message, error }`. Mensagens em português, prontas para exibir ao usuário. `409` = conflito de estado (concorrência), `422` = regra de negócio, `403` = sem permissão, `401` = não autenticado.
- Dinheiro sempre em **centavos inteiros**. Datas de cupom: `AAAA-MM-DD`; demais datas: ISO 8601.
- Auth: access token JWT no header `Authorization: Bearer`; refresh em cookie `httpOnly` (rotação a cada uso; o token recém-usado ainda vale por 10 s, para recargas rápidas da página). `POST /auth/refresh` é chamado ao abrir o app.
- O servidor **recalcula** todo total (nunca confia no valor do front) e repete toda validação do Zod.
- Login de conta desativada: `403` com a mensagem "Conta desativada…". Login sem e-mail confirmado: `403` com `EMAIL_NAO_CONFIRMADO`.

## Confirmação de e-mail por código

`POST /auth/confirm-email` recebe `{ email, code }` (6 números, enviado por e-mail). Vale 15 minutos, é de uso único e aceita no máximo 5 tentativas; depois disso é preciso reenviar (`/auth/resend-confirmation`, 1 por minuto, o código novo substitui o anterior). Código errado, vencido, esgotado ou conta inexistente: `400` "Código inválido ou expirado." (formato inválido: `422`). Substitui o link com token do PRD (RF1); a recuperação de senha continua por link.

## Tempo real (SSE)

Um endpoint `text/event-stream` por perfil. **O `EventSource` não aceita header**, então o access token vai em `?access_token=` (e o front manda `&cid=` para identificar a conexão; pode ser ignorado). **Não registrar essa URL em log.**

| Endpoint | Quem | Eventos |
|---|---|---|
| `/events/me` | CLIENTE | `order.status` `{orderId,status}` dos pedidos dele |
| `/events/kitchen` | COZINHEIRO | `order.new` (pedido pago), `order.status` |
| `/events/delivery` | ENTREGADOR | `order.ready`, `order.status` |
| `/events/admin` | ADMIN | `order.new`, `order.status` |

**Publicar o evento só depois de a transação ser confirmada** (um cliente que receba o aviso antes do commit lê o estado antigo; foi um bug real no mock).

## Rotas

### Público
| Método | Rota | Observação |
|---|---|---|
| GET | `/menu` | só itens ativos; esgotado = `stock <= 0` |
| GET | `/store/status` | `open` calculado pelo horário (fuso `America/Sao_Paulo`), `message` ("Abrimos hoje às …"), `freeShippingMinCents`, `minDeliveryFeeCents`, `pickup` (endereço e orientações de retirada na loja) |
| GET | `/delivery/neighborhoods` | bairros atendidos |

### Conta
| Método | Rota | Papel |
|---|---|---|
| POST | `/auth/register`, `/auth/confirm-email`, `/auth/resend-confirmation`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password` | — |
| GET | `/me` | autenticado |
| PATCH | `/me` | CLIENTE; `{ name?, phone? }`; o e-mail não pode ser alterado; devolve o usuário |
| PUT | `/me/password` | CLIENTE; `{ currentPassword, newPassword }`; `204`; `400` com senha atual incorreta ou nova igual à atual; encerra todas as sessões e envia e-mail de aviso |
| DELETE | `/me` | CLIENTE; `409` com pedido ativo; anonimiza |
| GET, POST | `/me/addresses` | CLIENTE |
| PUT, DELETE | `/me/addresses/:id` | CLIENTE; `404` se não existir ou for de outro usuário; pedidos já feitos guardam uma cópia e não mudam |

### Cliente
| Método | Rota | Regras |
|---|---|---|
| POST | `/orders/quote` | calcula subtotal, desconto, taxa, frete grátis e total. Valida estoque, opções obrigatórias e cupom. Corpo: `fulfillment` (`ENTREGA`, o padrão, ou `RETIRADA`) e `addressId`. **`RETIRADA`** não leva `addressId`, **não tem taxa** (`deliveryFeeCents = 0`, `freeShipping = false`), não exige bairro atendido e o cupom de frete grátis não tem efeito; o desconto continua valendo. `ENTREGA` sem `addressId`: `422` |
| POST | `/orders` | mesmo corpo da cotação. **Bloqueado com loja fechada** (`409`). Cria em `AGUARDANDO_PAGAMENTO`, expira em 15 min. Na retirada, o `address` gravado no pedido é o da loja (cópia no momento da compra) |
| POST | `/orders/:id/pay` | baixa estoque e **consome o cupom de forma atômica** aqui; cartão final `0000` recusa (`402`) |
| POST | `/orders/:id/cancel` | só `AGUARDANDO_PAGAMENTO` ou `PAGO` (antes do preparo); `PAGO` devolve estoque e cupom e estorna |
| POST | `/orders/:id/reviews` | **RF9.** Corpo `{ target: 'ORDER'\|'COURIER', rating: 1–5 inteiro, comment? ≤ 300 }`. `409` antes de `ENTREGUE`; `409` se já existe avaliação desse alvo (uma de cada tipo por pedido); `409` para `COURIER` sem entregador; `422` para nota/comentário inválidos. Devolve o pedido, com `reviews` |
| GET | `/orders`, `/orders/:id` | só os dele; `reviews` traz as avaliações já feitas |

### Cozinha (COZINHEIRO) — só o primeiro nome do cliente; nunca endereço nem telefone
| Método | Rota | Transição |
|---|---|---|
| GET | `/kitchen/orders` | `PAGO` e `EM_PREPARO`, mais a **retirada já `PRONTO`** (espera o cliente), em ordem de pagamento; traz `fulfillment` e cada pedido traz `customerName` (primeiro nome) |
| GET | `/kitchen/orders/history` | histórico: os **últimos 20** pedidos que saíram da fila (entrega pronta, `SAIU_PARA_ENTREGA`, `ENTREGUE`, `CANCELADO`; retirada pronta ainda é fila), do mais recente para o mais antigo; só pedidos que foram pagos; traz `statusChangedAt` |
| POST | `/kitchen/orders/:id/start` | `PAGO → EM_PREPARO` |
| POST | `/kitchen/orders/:id/ready` | `EM_PREPARO → PRONTO` |
| POST | `/kitchen/orders/:id/handover` | **só retirada**: `PRONTO → ENTREGUE` ("retirado"), quando o cliente busca no balcão. Pedido de entrega: `409` "é de entrega" |
| POST | `/kitchen/orders/:id/cancel` | até `PRONTO`, com estorno |

Transição fora do estado esperado: `409` "Este pedido mudou de situação."

### Entregas (ENTREGADOR)
| Método | Rota | Regras |
|---|---|---|
| GET | `/deliveries/queue` | `PRONTO` **de entrega** (retirada nunca entra; `accept` em retirada: `409`); tudo sobre o pedido (itens com opções e observações, `subtotalCents`, `discountCents`, `deliveryFeeCents`, `freeShipping`, `totalCents`, `couponCode`, `paymentMethod`, `paidAt`, `history`), mas do cliente **só o bairro**: sem endereço completo, nome nem telefone |
| GET | `/deliveries/mine` | `SAIU_PARA_ENTREGA` e `ENTREGUE` dele; aqui sim endereço e primeiro nome; `customerPhone` (telefone do cliente, para contato em caso de incidente) **só enquanto a entrega está em andamento** (`SAIU_PARA_ENTREGA`), nunca na fila nem depois de entregue |
| POST | `/deliveries/:id/accept` | **concorrência**: `UPDATE … WHERE status='PRONTO'`; quem perde recebe `409` "já foi aceito por outro entregador" |
| POST | `/deliveries/:id/deliver` | só o entregador atribuído |

### Administração (ADMIN)
| Método | Rota | Regras |
|---|---|---|
| GET | `/admin/reports?from&to` | faturamento = só pagamentos `APROVADO` (estornado não conta); `ratings`: média do pedido e, por entregador, a média das notas `COURIER` dos pedidos dele (uma casa decimal; sem notas = `null`, não 0) |
| GET | `/admin/orders[?status]`, POST `/admin/orders/:id/cancel` | cancela em qualquer etapa antes de `ENTREGUE`, inclusive em entrega, com estorno |
| GET | `/admin/menu` | inclui itens inativos |
| POST, PUT | `/admin/items[/:id]` | valida grupos (`min ≤ max ≤ nº de escolhas`); pedidos antigos mantêm o snapshot |
| POST, PUT, DELETE | `/admin/categories[/:id]` | excluir com itens: `409` |
| GET, POST, PUT, DELETE | `/admin/coupons[/:id]` | código único (`409`); excluir cupom já usado: `409` (desativar) |
| GET, PUT | `/admin/delivery` | inclui `pickup` (rua, número, bairro, CEP, complemento e orientações da retirada; opcional no PUT: sem ele, mantém o atual); faixas com km crescentes; bairros sem nome repetido; bairro além da última faixa não recebe entrega |
| GET, PUT | `/admin/hours` | 7 dias; fechamento ≤ abertura vira a meia-noite |
| GET, POST | `/admin/staff` | cria COZINHEIRO/ENTREGADOR/ADMIN; e-mail único |
| PUT | `/admin/staff/:id/active` | admin não desativa a si mesmo (`409`) |

## Regras de preço, cupom, frete, horário e avaliação (cobertas por `pricing.spec.ts`, `hours.spec.ts` e `reviews.spec.ts`)

1. Preço da unidade = item + escolhas pagas + adicionais; total = Σ unidade × qtd.
2. Cupom: `ativo`, já iniciado (`startsAt`); a data final `expiresAt` **não bloqueia o uso**, cupom vencido ainda é aceito, usos totais e **por cliente** (contados nos pagamentos aprovados), pedido mínimo, um por pedido.
3. Desconto percentual incide **só sobre os itens**, com teto opcional; nunca deixa o total dos itens negativo.
4. Frete grátis: subtotal **após o desconto** ≥ `freeShippingMinCents`, ou cupom com frete grátis.
5. Taxa: bairro → km → primeira faixa com `km <= upToKm`; além da última faixa: `422` "Não entregamos neste endereço."
6. Horário (`hours.spec.ts`): fuso fixo; turno que vira a meia-noite só vale se o dia anterior estava aberto.

## Mudanças de contrato feitas durante o front

`Order.reviews` (RF9); `OrderLine` guarda `itemId`, `choiceIds`, `addonIds` e `imageUrl` (snapshot, permite "pedir de novo"); `Order.customerName` (só o primeiro nome); `StoreStatus.minDeliveryFeeCents`; visões enxutas `KitchenOrder` e `DeliveryOrder`.
