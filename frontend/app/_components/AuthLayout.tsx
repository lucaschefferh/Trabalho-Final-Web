import type { ReactNode } from 'react'
import { Photo } from './ui'

// Telas de conta em duas metades: foto de um lado, formulário do outro (padrão de login em split-screen).
// No mobile a foto vira uma faixa no topo, para o formulário continuar sendo a primeira coisa acionável.
export function AuthLayout({ children }: { children: ReactNode }) {
  // overflow-clip (e não hidden): mantém os cantos arredondados sem criar um contêiner de rolagem,
  // que impediria a foto de ficar fixa (sticky) enquanto um formulário alto, como o cadastro, rola.
  return (
    <div className="mx-auto grid max-w-5xl overflow-clip rounded-[32px] bg-white shadow-card lg:min-h-[680px] lg:grid-cols-[1fr_1.05fr]">
      <aside className="relative h-36 bg-charcoal sm:h-48 lg:h-auto" aria-hidden>
        <div className="absolute inset-0 lg:sticky lg:inset-auto lg:top-24 lg:h-[calc(100dvh-12rem)] lg:max-h-full lg:min-h-[480px]">
          <Photo src="/food/burger-truffle.jpg" className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-charcoal/85 via-charcoal/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 hidden p-10 text-white lg:block">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.1em] text-brand-soft">Delivery</p>
            <p className="text-[32px] font-bold leading-[1.1] tracking-[-0.02em]">Seu hambúrguer, do jeito que você pediu.</p>
            <p className="mt-3 max-w-xs text-[15px] leading-relaxed text-white/80">Personalize, pague e acompanhe cada etapa até a sua porta.</p>
          </div>
        </div>
      </aside>
      <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-14">{children}</div>
    </div>
  )
}
