# Padrões de interface (pesquisa)

Pesquisa feita em 26/11/2026 sobre UI de sites e apps de delivery já consolidados, para orientar **comportamento e organização** das telas (o visual vem do kit, em `design-system.md`).

## Como ler este documento

- **Sustentado** = confirmado em página que consegui abrir (fontes abaixo).
- **Convenção do setor** = padrão que iFood, Uber Eats, DoorDash e similares usam, mas que **não** consegui confirmar nas fontes (o estudo de caso do DoorDash bloqueou a leitura e a pesquisa de delivery do Baymard é paga). É conhecimento geral, não evidência citada.
- A fonte mais forte é o **Baymard** (testes de usabilidade com usuários); Stripe e Flipdish são guias de fornecedores, mais próximos de checklists.

## Padrões e como foram aplicados

| Padrão | Base | No app |
|---|---|---|
| Atalho de **"pedir de novo"** na home para quem já comprou, com poucos pedidos (não lista longa) | Sustentado (Baymard) | Seção "Peça de novo" no topo do cardápio (até 3 pedidos distintos) + "Pedir de novo" na lista e no detalhe do pedido. Itens esgotados são pulados e informados |
| **Não deixar destaque de prato/anúncio tomar o lugar** do atalho de reorder | Sustentado (Baymard) | Removidos o hero de marketing e o cartão "Destaque do cardápio" |
| Mostrar **taxa de entrega antes do checkout**, para o total não "subir" no fim | Sustentado (Flipdish, Stripe) | Faixa fixa: "Entrega a partir de R$ 5,00 · Frete grátis acima de R$ 80,00". Num só lugar, sem repetir em chips |
| **Total completo visível antes de pagar**; resumo do pedido à vista na etapa de pagamento | Sustentado (Baymard, Stripe) | Checkout em duas colunas com resumo fixo ao lado |
| **Cupom recolhido** por padrão | Sustentado (Baymard, via leitura parcial) | "Tem um cupom de desconto?" abre o campo |
| **Método de pagamento mais comum pré-selecionado** | Sustentado (Baymard) | Pix já vem marcado |
| **Rótulo do botão final descritivo**, nunca "Continuar" | Sustentado (Baymard) | "Confirmar e pagar · R$ 37,00" |
| **Sem cabeçalho de navegação, rodapé nem banners** durante o checkout | Sustentado (Stripe, Baymard) | `/checkout` só tem a marca e "Voltar ao cardápio" |
| **Editar item** na sacola sem remover e refazer | Sustentado (Baymard) | "Editar" em cada linha, reabre a personalização já preenchida |
| **Sacola sempre acessível, com total atualizado** | Sustentado (Flipdish, fonte de fornecedor) | Botão do cabeçalho: "Meu pedido · R$ 32,00" com contador; abre a gaveta ao adicionar |
| **Voltar do navegador não apaga a sacola** | Sustentado (Baymard) | Sacola persistida no `localStorage` |
| Mensagens de erro **específicas por campo**; não limpar dados do cartão após erro | Sustentado (Baymard) | Zod com mensagem por campo |
| **Evitar linha longa de logos de pagamento** (ruído) | Sustentado (Baymard) | Removido o chip "Pix ou cartão" da home; pagamento só no checkout, em dois cartões |
| **Barra de categorias fixa** que acompanha a rolagem, com âncoras | Convenção do setor | Barra fixa sob o cabeçalho, categoria ativa muda ao rolar; clicar rola até a seção |
| **Cabeçalho da loja** com status, taxa e frete | Convenção do setor | Faixa de status (aberto/fechado + taxa) |
| Opções **obrigatórias** destacadas e obrigatórias antes de adicionar | Convenção do setor | Selo "Obrigatório"; botão desabilitado até escolher |

## Decisões que divergem das fontes (de propósito)

- **Cadastro obrigatório, sem checkout como convidado.** Baymard e Flipdish recomendam convidado. Aqui o PRD exige conta confirmada por e-mail (RF1) para controlar pedido, cancelamento e avaliação.
- **Sem tempo estimado de entrega.** As fontes recomendam mostrá-lo, mas o PRD não prevê esse dado. Seria um campo novo em `StoreSettings`; fica como melhoria.
- **Sem pedido mínimo.** Nenhuma fonte tratou do tema e o PRD não prevê.
- **Sem carteiras digitais** (Apple/Google Pay): pagamento é simulado (Pix e cartão).

## Lacunas da pesquisa

Não achei evidência sobre: hierarquia visual de banners promocionais, layout de categorias, pedido mínimo e frete grátis, nem opções obrigatórias vs. opcionais. Os padrões marcados como "convenção do setor" ficam sujeitos a revisão se alguém tiver acesso ao Baymard.

## Fontes lidas

- Baymard, *Food delivery & takeout* (lançamento): https://baymard.com/blog/food-delivery-takeout-launch
- Baymard, *Payment UX*: https://baymard.com/learn/payment-ux
- Baymard, *Checkout flow UX*: https://baymard.com/learn/checkout-flow-ux-optimization (lida só em parte)
- Stripe, *E-commerce checkout best practices*: https://stripe.com/br/resources/more/ecommerce-checkout-best-practices (atualizada em jan/2023)
- Flipdish, *5 checkout mistakes*: https://www.flipdish.com/blog/5-conversion-killers-and-how-to-avoid-them/
- Flipdish, *Restaurant online ordering guide*: https://www.flipdish.com/resources/blog/restaurant-online-ordering-guide

Consultadas mas sem conteúdo útil: estudo de caso do DoorDash (uxdesign.cc, bloqueado), páginas de guidelines do Baymard para delivery (pagas).
