import type { OrderLine } from '@/lib/types'

// Itens de um pedido para a equipe: quantidade e nome em destaque, depois escolhas, adicionais,
// ingredientes retirados (em vermelho) e a observação do cliente (caixa destacada). É o que a cozinha precisa ler rápido.
export function OrderLines({ lines }: { lines: OrderLine[] }) {
  return (
    <ul className="space-y-3">
      {lines.map((l, i) => (
        <li key={i}>
          <p className="text-[17px] font-bold leading-snug"><span className="mr-1.5 rounded-md bg-sand-3 px-1.5 py-0.5 text-sm">{l.quantity}×</span>{l.itemName}</p>
          {(l.choices.length > 0 || l.addons.length > 0 || l.removedIngredients.length > 0) && (
            <p className="mt-1 flex flex-wrap gap-1.5 text-sm">
              {l.choices.map((c) => <span key={c} className="chip">{c}</span>)}
              {l.addons.map((a) => <span key={a} className="chip-leaf">+ {a}</span>)}
              {l.removedIngredients.map((r) => <span key={r} className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold uppercase tracking-wide text-brand-dark">Sem {r}</span>)}
            </p>
          )}
          {l.note && <p className="mt-2 rounded-lg border-l-4 border-brand bg-brand-soft/60 px-3 py-2 text-sm font-medium">Obs.: {l.note}</p>}
        </li>
      ))}
    </ul>
  )
}
