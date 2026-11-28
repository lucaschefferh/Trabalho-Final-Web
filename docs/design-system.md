# Design system

Baseado no UI Kit **"Langus Burgers – Restaurant & Online Ordering"** (Figma Community), em `docs/design-kit/langus-burgers/`:
4 páginas desktop em SVG (Home, Menu & Specials, Order Online, Reservas) e `Landing page.png`.
Tokens em `frontend/app/globals.css` (`@theme`).

## O que é exato e o que é estimado

- **Cores: exatas.** Lidas dos atributos `fill`/`stroke` dos SVG.
- **Fonte: aproximada.** Os textos do SVG viraram contornos (não há `<text>`), então o nome da fonte não está no arquivo. Comparando letra a letra com as páginas renderizadas, a mais próxima é a **Plus Jakarta Sans** (`@fontsource-variable/plus-jakarta-sans`). Para trocar, altere `--font-sans` e os imports em `app/layout.tsx`.
- **Medidas: estimadas** sobre a renderização (container de 1184 px, raios de 24/32 px, botões de 48 px).

## Cores

| Token | Hex | Uso |
|---|---|---|
| `paper` | `#FCF9F2` | fundo da página |
| `sand` / `sand-2` / `sand-3` / `sand-4` | `#F6F3EC` / `#F1EEE7` / `#EBE8E1` / `#E5E2DB` | seções, campos, faixa de status, botão secundário |
| `charcoal` | `#1E1B18` | cartão selecionado, selo "Destaque", aba ativa |
| `ink` | `#1C1C18` | texto |
| `ink-soft` | `#58413D` | parágrafos |
| `muted` | `#8C716C` | legendas, placeholders |
| `brand` / `brand-dark` | `#A83223` / `#8C2A1D` | ação primária, preços, destaque (e hover) |
| `brand-soft` | `#FFDAD4` | fundos suaves da marca, selo "Pago" |
| `line` | `#E0BFBA` | contornos |
| `leaf` / `leaf-soft` / `leaf-deep` | `#296749` / `#B0F1CB` / `#0D5135` | aberto, frete grátis, entregue |

## Tipografia

Plus Jakarta Sans. Título do hero 64 px bold com tracking −0.02em e uma palavra em itálico `brand`; título de seção 48 px; título de cartão 22 px medium; preço 20 px bold `brand`; parágrafo 17–18 px light; *eyebrow* 11 px, caixa-alta, tracking 0.1em, `brand`, bold.

## Forma

| Elemento | Medida |
|---|---|
| Container | 1184 px, padding lateral 24 px |
| Barra superior | 80 px, `paper`, borda inferior sutil |
| Faixa de status | 36 px, `sand-2`, ponto verde + texto |
| Botão | pílula, 48 px (primário `brand`, secundário `sand-3`, branco com sombra) |
| Cartão de produto / painel | raio 24 px, fundo branco, sombra suave |
| Cartão em destaque do hero | raio 32 px |
| Opções (ponto, pão, endereço, pagamento) | cartões raio 12 px; **marcado = `charcoal` com texto branco** |
| Adicionais | cartões `sand` com caixa de seleção vermelha |
| Chip / selo | pílula, 12 px |

## Componentes

CSS (`globals.css`): `.btn` · `.btn-soft` · `.btn-white` · `.btn-sm` · `.btn-danger` · `.btn-link` · `.card` · `.eyebrow` · `.label` · `.chip` · `.chip-leaf` · `.badge` · `.alert-*` · `.total-line` / `.total-big` · `.round-btn` · `.icon-btn`.
React (`app/_components`): `AppShell` (barra superior, faixa de status, rodapé, gaveta do pedido e da conta), `ItemDialog` (personalização), `PayForm`, `Field`, `PasswordInput`, `Stepper`, `Photo`, `StatusBadge`.

Janelas, gavetas, confirmações, abas e filtros usam o **shadcn/ui** (`frontend/components/ui`, sobre Radix), ajustado às cores do kit: `Dialog` (`Modal` e `ItemDialog`), `Sheet` (gavetas), `AlertDialog` (`useConfirm`, no lugar do `confirm()` do navegador), `Tabs` e `ToggleGroup` (filtros em pílula). Os tokens que ele espera (`--color-primary`, `--color-accent`…) estão no `@theme` e apontam para as cores acima. Em componentes novos do shadcn, trocar `bg-muted` por `bg-accent`: aqui `muted` é cor de texto.

## Correspondência com as páginas do kit

| Página do kit | No app |
|---|---|
| Home (hero + "Signature Creations") | `/` : sem hero (ver `ui-patterns.md`); abre direto no cardápio |
| Menu & Specials | `/` : filtros em pílula, seções por categoria, cartões com "Personalizar" e "+" |
| Order Online (item + sacola) | `ItemDialog` (personalização) + gaveta "Seu pedido" |
| "Your Hearth Order" (painel lateral) | gaveta do pedido e da conta |
| Table Reservations & Locations | **não usada** (sem reservas no PRD) |

## Onde o app difere do kit

| Kit | App | Motivo |
|---|---|---|
| "Find a Table", Reservas, Locations, newsletter | ausentes | fora do PRD |
| Avaliação 4.9 nos pratos | ausente | o PRD avalia pedido e entregador, não prato |
| Selos "Spice Grade", "Dry-aged" etc. | "Esgotado" e "Personalizável" | só mostramos dados que o sistema tem |
| Hero com prato em destaque e chips de benefícios | removidos | padrões de delivery: ver `ui-patterns.md` |
| "Order Online" como página com sacola ao lado | personalização em janela e sacola em gaveta | o pedido é montado em qualquer ponto do cardápio |
| Moeda e textos em inglês | R$ e português | produto brasileiro |
| Sem tela de login no kit | login/cadastro/recuperação em *split-screen* (foto + formulário, `AuthLayout`) | padrão comum de apps; a foto fica fixa ao rolar o cadastro e vira faixa no topo no mobile |
| Rastreamento | barra de progresso por etapa | PRD §3: sem localização em tempo real |

## Responsivo

Layout único, desktop primeiro. Abaixo de 1024 px: a navegação vai para uma segunda linha, as grades de 3 colunas passam a 2 e 1, o checkout e o detalhe do pedido empilham.

## Fotos

As 12 fotos de `frontend/public/food/` foram extraídas dos SVG do kit (base64). Os pratos do seed (`mocks/seed.ts`) usam essas fotos.
