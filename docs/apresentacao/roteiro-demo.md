# Roteiro da apresentação

Arquivo dos slides: `apresentacao.pptx` (16 slides, com notas de fala em cada um).
Tempo sugerido: 10 min de slides + 6 min de demonstração. As notas de cada slide têm o tempo individual.

## Antes de começar (10 min antes)

- [ ] `docker compose up -d` e esperar o back responder: `curl localhost:3000/health`.
- [ ] **Banco limpo:** `docker compose exec backend pnpm seed --reset`. Os pedidos de ensaio somem, e o primeiro pedido da demonstração será o `#1001`.
- [ ] Quatro janelas do navegador, **cada uma em janela anônima separada** (o refresh token é um cookie do navegador inteiro; sem isso, um login derruba o outro):

| Janela | Endereço | Conta |
|---|---|---|
| 1. Cliente | http://localhost:5173 | `cliente@demo.com` |
| 2. Cozinha | http://localhost:5173/login | `cozinha@demo.com` |
| 3. Entregador | http://localhost:5173/login | `entregador@demo.com` |
| 4. Admin | http://localhost:5173/login | `admin@demo.com` |

Senha de todas as contas de demonstração: `123456`.

- [ ] Uma aba com o **MailHog**: http://localhost:8025
- [ ] Uma aba com o **Swagger**: http://localhost:3000/docs
- [ ] DevTools da janela do cliente na aba **Network**, filtro **Fetch/XHR**.
- [ ] Um terminal com `docker compose logs -f backend` visível.
- [ ] Slides abertos em tela cheia, em outra área de trabalho.

## Demonstração (6 min): um pedido, quatro telas

### 1. Cliente monta o pedido (1 min 30 s). Itens 2, 3 e 4
1. Na janela do cliente, logado, abrir o **Smash Clássico** em "Personalizar".
2. Mostrar que "Ponto da carne" é obrigatório (o botão só habilita depois de escolher). Marcar o **Bacon** e ver o preço subir.
3. Adicionar à sacola e abrir o **checkout**: escolher o endereço e mostrar a **taxa de entrega** calculada.
4. Aplicar o cupom `BEMVINDO10` e mostrar o desconto.

> "O total que aparece aqui é só uma prévia. O servidor recalcula tudo: na aba Network, a requisição `quote` devolve os valores, e o pedido final nunca usa o total que vem da tela."

### 2. Pagamento (45 s). Item 5
1. Escolher **PIX** e pagar.
2. Na aba Network, mostrar `POST /orders/:id/pay` com **200**.

> "O gateway é simulado atrás de uma interface `PaymentGateway`. O cartão terminado em 0000 é recusado com 402, e trocar por um provedor real é escrever outra implementação."

### 3. Cozinha recebe sozinha (45 s). Item 6
1. Olhar a janela da **cozinha**: o pedido já está em "Novos pedidos", **sem recarregar** (SSE).
2. Clicar em **Iniciar preparo** e depois em **Marcar como pronto**.

> "Quem avisou a tela foi o servidor, pelo evento `order.new`. A cozinha vê itens e observações, mas nunca nome, endereço nem telefone do cliente."

### 4. Entregador (45 s). Item 7
1. Janela do **entregador**: o pedido aparece em "Prontos para retirar", só com o **bairro**.
2. **Aceitar entrega** e depois **Marcar como entregue**.
3. Voltar à janela do cliente: o status já mudou, sem recarregar.

### 5. E-mail e avaliação (1 min). Itens 1 e 9
1. Abrir o **MailHog**: mostrar os e-mails "confirmado", "saiu para entrega" e "entregue" (com o link "Avaliar pedido").
2. No pedido do cliente, avaliar o **pedido** (5 estrelas) e o **entregador** (4 estrelas).

> "A avaliação só abre depois de 'Entregue'. Se eu tentasse antes, a API devolveria 409."

### 6. Administrador (1 min). Itens 8 e 9
1. Janela do **admin**, aba **Resumo**: faturamento, pedidos por situação, itens mais vendidos e as médias das avaliações.
2. Aba **Cupons**: criar um cupom novo (por exemplo `APRESENTACAO10`, 10%) e mostrar na lista.

## Provas pelo terminal (opcional, 1 min)

Mostram que as regras valem sem a tela. Substitua `TOKEN` por um token obtido no login (no Swagger, botão "Authorize").

```bash
API=http://localhost:3000
# sem token: 401
curl -s -o /dev/null -w "%{http_code}\n" $API/orders
# cliente tentando abrir a cozinha: 403
curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer TOKEN" $API/kitchen/orders
# id malformado com byte nulo: 400 (antes dava 500)
curl -s -o /dev/null -w "%{http_code}\n" $API/orders/%00
```

## Perguntas prováveis

- **O pagamento é real?** Não: é um gateway simulado atrás da interface `PaymentGateway`. Para um provedor real, basta uma nova implementação.
- **O e-mail é real?** O envio é por SMTP de verdade, mas na demonstração o destino é o MailHog (uma caixa de teste). Em produção, troca-se `SMTP_*` no `.env` (Gmail com senha de app).
- **Como evitam venda de estoque que não existe?** O estoque é baixado no pagamento, dentro de uma transação, e há teste de corrida para o último item.
- **Dois entregadores aceitando o mesmo pedido?** O aceite é um `UPDATE` condicionado ao status `PRONTO`: quem perde recebe 409.
- **Onde fica o token?** O access token (15 min) só em memória; o refresh em cookie `httpOnly`, que o JavaScript não consegue ler.
- **Como sabem que funciona?** 128 testes automatizados e uma auditoria da aplicação rodando (tokens, redirecionamentos, permissões, concorrência), que achou e corrigiu um redirecionamento aberto e um erro 500.

## Se algo der errado

- Tela da cozinha não atualizou: F5 (o evento é reenviado ao reconectar). Confira se o back está de pé: `curl localhost:3000/health`.
- Login "caindo" entre janelas: as janelas não estão anônimas e separadas (cookie compartilhado).
- Banco sujo de ensaios: `docker compose exec backend pnpm seed --reset`.
