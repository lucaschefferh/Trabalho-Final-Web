'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { brl } from '@/lib/money'
import { meService, ordersService, storeService } from '@/lib/services'
import type { Address, Fulfillment, PayInput, QuoteInput } from '@/lib/types'
import { type AddressForm, addressSchema } from '@/schemas/auth'
import { Bike, MapPin, Store, Tag, Trash2 } from 'lucide-react'
import { ErrorBox, Field, Photo } from '../_components/ui'
import { PayForm } from '../_components/PayForm'
import { useAuth } from '../_providers/auth'
import { useConfirm } from '../_providers/confirm'
import { useCart } from '../_providers/cart'
import { useClearErrorOnEdit } from '@/hooks/useClearErrorOnEdit'

// Erro lançado só quando o pedido JÁ foi criado mas o pagamento falhou: leva o id para a tela do pedido.
class PayFailed extends Error { constructor(public orderId: string) { super('pagamento'); this.name = 'PayFailed' } }

export default function CheckoutPage() {
  const { user } = useAuth()
  const cart = useCart()
  const router = useRouter()
  const qc = useQueryClient()
  const confirm = useConfirm()

  const addresses = useQuery({ queryKey: ['addresses'], queryFn: meService.addresses, enabled: !!user })
  const hoods = useQuery({ queryKey: ['neighborhoods'], queryFn: storeService.neighborhoods })
  const status = useQuery({ queryKey: ['store-status'], queryFn: storeService.status })

  // Primeira escolha do cliente: receber em casa ou retirar na loja (sem frete e sem passar pelo entregador).
  const [fulfillment, setFulfillment] = useState<Fulfillment>('ENTREGA')
  const pickup = fulfillment === 'RETIRADA'
  const [pickedId, setPickedId] = useState<string>()
  const addressId = pickedId ?? addresses.data?.[0]?.id
  const [couponInput, setCouponInput] = useState('')
  const [coupon, setCoupon] = useState<string>()
  const [showCoupon, setShowCoupon] = useState(false) // cupom recolhido: campo aberto tira a atenção do pagamento
  const [pay, setPay] = useState<PayInput>({ method: 'PIX' })
  const [adding, setAdding] = useState(false)

  const addrForm = useForm<AddressForm>({ resolver: zodResolver(addressSchema) })

  const input: QuoteInput | null = pickup || addressId ? {
    fulfillment, addressId: pickup ? undefined : addressId, couponCode: coupon,
    lines: cart.lines.map(({ itemId, quantity, choiceIds, addonIds, removedIngredients, note }) => ({ itemId, quantity, choiceIds, addonIds, removedIngredients, note })),
  } : null

  const quote = useQuery({
    queryKey: ['quote', input], queryFn: () => ordersService.quote(input!), enabled: !!user && !!input && cart.lines.length > 0,
  })

  const addAddr = useMutation({
    mutationFn: (a: AddressForm) => meService.addAddress(a),
    onSuccess: (a) => { qc.invalidateQueries({ queryKey: ['addresses'] }); setPickedId(a.id); setAdding(false); addrForm.reset() },
  })
  useClearErrorOnEdit(addrForm.watch, [addAddr])

  // Tira o endereço da lista na hora: com ele ainda em cache, o cálculo do frete seguiria usando um id que já não existe.
  const removeAddr = useMutation({
    mutationFn: (a: Address) => meService.removeAddress(a.id),
    onSuccess: (_, a) => {
      qc.setQueryData<Address[]>(['addresses'], (list) => list?.filter((x) => x.id !== a.id))
      if (pickedId === a.id) setPickedId(undefined)
      qc.invalidateQueries({ queryKey: ['addresses'] })
    },
  })
  const askRemove = async (a: Address) => {
    if (await confirm({ title: 'Remover este endereço?', description: `${a.street}, ${a.number}. Pedidos já feitos não são afetados.`, confirmLabel: 'Remover' })) removeAddr.mutate(a)
  }

  const place = useMutation({
    mutationFn: async () => {
      const order = await ordersService.create(input!)
      cart.clear()
      // O pedido existe e segue AGUARDANDO_PAGAMENTO (15 min): se o pagamento falhar, a tela do pedido permite nova tentativa.
      try { await ordersService.pay(order.id, pay) } catch { throw new PayFailed(order.id) }
      return order
    },
    onSuccess: (o) => { qc.invalidateQueries({ queryKey: ['orders'] }); router.replace(`/pedidos/${o.id}`) },
    onError: (e) => { if (e instanceof PayFailed) router.replace(`/pedidos/${e.orderId}?pagamento=recusado`) },
  })

  if (!user) return (
    <div className="card mx-auto max-w-md !p-10 text-center"><h1 className="mb-3 text-3xl">Quase lá</h1><p className="mb-6 text-ink-soft">Entre na sua conta para finalizar o pedido.</p><Link href="/login?from=/checkout" className="btn">Entrar</Link></div>
  )
  // O carrinho é esvaziado assim que o pedido existe, e a navegação só vem depois: sem isto, "Seu pedido está vazio" piscava.
  const redirecting = place.isPending || place.isSuccess || place.error instanceof PayFailed
  if (redirecting && cart.lines.length === 0) return <p role="status" className="py-20 text-center font-light">Finalizando seu pedido…</p>
  if (cart.lines.length === 0) return (
    <div className="card mx-auto max-w-md !p-10 text-center"><h1 className="mb-3 text-3xl">Seu pedido está vazio</h1><p className="mb-6 text-ink-soft">Escolha um prato no cardápio.</p><Link href="/" className="btn">Ver cardápio</Link></div>
  )

  const closed = status.data && !status.data.open
  const q = quote.data

  return (
    <>
      <p className="eyebrow">Finalizar</p>
      <h1 className="mb-8 text-4xl lg:text-5xl">Confirmar pedido</h1>
      {closed && <div className="alert alert-error">{status.data?.message ?? 'A loja está fechada agora.'} Não é possível finalizar o pedido.</div>}

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div>
          <section className="card">
            <h2 className="mb-4 flex items-center gap-2 text-xl"><Store size={20} className="text-brand" />Como você quer receber?</h2>
            <div role="radiogroup" aria-label="Forma de recebimento" className="grid gap-3 sm:grid-cols-2">
              {([
                ['ENTREGA', Bike, 'Entrega', status.data ? `A partir de ${brl(status.data.minDeliveryFeeCents)}` : 'No seu endereço'],
                ['RETIRADA', Store, 'Retirada na loja', 'Sem taxa de entrega'],
              ] as const).map(([value, Icon, label, hint]) => (
                <label key={value} className={`flex cursor-pointer items-center gap-3 rounded-xl p-4 transition ${fulfillment === value ? 'bg-charcoal text-white' : 'bg-sand hover:bg-sand-2'}`}>
                  <input type="radio" name="fulfillment" className="sr-only" checked={fulfillment === value} onChange={() => setFulfillment(value)} />
                  <Icon size={22} className={fulfillment === value ? 'text-white' : 'text-brand'} />
                  <span className="flex-1"><b className="block text-[15px]">{label}</b><span className={`text-sm ${fulfillment === value ? 'text-white/70' : 'text-muted'}`}>{hint}</span></span>
                  {fulfillment === value && <span className="chip !bg-brand !text-white">Selecionado</span>}
                </label>
              ))}
            </div>
          </section>

          {pickup ? (
            <section className="card" aria-label="Retirada na loja">
              <h2 className="mb-4 flex items-center gap-2 text-xl"><MapPin size={20} className="text-brand" />Retire na loja</h2>
              {status.data ? (
                <div className="rounded-xl bg-sand p-4">
                  <p className="font-bold">{status.data.pickup.street}, {status.data.pickup.number}{status.data.pickup.complement && ` — ${status.data.pickup.complement}`}</p>
                  <p className="text-sm text-ink-soft">{status.data.pickup.neighborhood} · CEP {status.data.pickup.cep}</p>
                  {status.data.pickup.instructions && <p className="mt-2 text-sm">{status.data.pickup.instructions}</p>}
                </div>
              ) : <p className="text-sm text-muted">Carregando o endereço da loja…</p>}
              <p className="mt-3 text-sm text-ink-soft">Você não paga entrega. Quando o pedido ficar pronto, avisamos por e-mail para você vir buscar.</p>
            </section>
          ) : (
          <section className="card">
            <h2 className="mb-4 flex items-center gap-2 text-xl"><MapPin size={20} className="text-brand" />Endereço de entrega</h2>
            <div role="radiogroup" aria-label="Endereço" className="space-y-3">
              {addresses.data?.map((a) => (
                <label key={a.id} className={`flex cursor-pointer items-center gap-3 rounded-xl p-4 transition ${addressId === a.id ? 'bg-charcoal text-white' : 'bg-sand hover:bg-sand-2'}`}>
                  <input type="radio" name="addr" className="sr-only" checked={addressId === a.id} onChange={() => setPickedId(a.id)} />
                  <span className="flex-1"><b className="block text-[15px]">{a.street}, {a.number}</b><span className={`text-sm ${addressId === a.id ? 'text-white/70' : 'text-muted'}`}>{a.neighborhood} · CEP {a.cep}</span></span>
                  {addressId === a.id && <span className="chip !bg-brand !text-white">Selecionado</span>}
                  <button type="button" aria-label={`Remover endereço ${a.street}, ${a.number}`} disabled={removeAddr.isPending}
                    className={`shrink-0 transition ${addressId === a.id ? 'text-white/70 hover:text-white' : 'text-muted hover:text-brand'}`}
                    onClick={() => askRemove(a)}><Trash2 size={18} /></button>
                </label>
              ))}
            </div>
            <ErrorBox error={removeAddr.error} />
            {addresses.data?.length === 0 && !adding && <p className="text-sm text-muted">Você não tem endereço cadastrado. Adicione um para continuar.</p>}
            {adding ? (
              <form noValidate className="mt-5 border-t border-sand-3 pt-5" onSubmit={addrForm.handleSubmit((v) => addAddr.mutate(v))}>
                <div className="grid gap-x-4 sm:grid-cols-2">
                  <Field label="CEP" error={addrForm.formState.errors.cep?.message}><input {...addrForm.register('cep')} /></Field>
                  <Field label="Bairro" error={addrForm.formState.errors.neighborhood?.message}>
                    <select {...addrForm.register('neighborhood')}><option value="">Selecione…</option>{hoods.data?.map((h) => <option key={h.name}>{h.name}</option>)}</select>
                  </Field>
                  <Field label="Rua" error={addrForm.formState.errors.street?.message}><input {...addrForm.register('street')} /></Field>
                  <Field label="Número" error={addrForm.formState.errors.number?.message}><input {...addrForm.register('number')} /></Field>
                </div>
                <ErrorBox error={addAddr.error} />
                <div className="flex gap-3"><button className="btn !h-11" disabled={addAddr.isPending}>Salvar endereço</button><button type="button" className="btn-soft !h-11" onClick={() => setAdding(false)}>Cancelar</button></div>
              </form>
            ) : <button className="btn-link mt-4 text-sm" onClick={() => setAdding(true)}>+ Novo endereço</button>}
          </section>
          )}

          <section className="card">
            {showCoupon || coupon ? (
              <>
                <h2 className="mb-4 flex items-center gap-2 text-xl"><Tag size={20} className="text-brand" />Cupom de desconto</h2>
                <div className="flex items-center gap-3">
                  <input aria-label="Código do cupom" placeholder="Digite o código" className="uppercase" value={couponInput} onChange={(e) => setCouponInput(e.target.value)} />
                  <button className="btn-soft shrink-0" onClick={() => { setCoupon(couponInput.trim().toUpperCase() || undefined); setCouponInput('') }}>Aplicar</button>
                </div>
                {coupon && <p className="mt-3 flex items-center gap-3 text-sm"><span className="chip-leaf uppercase">Cupom aplicado: {coupon}</span><button className="btn-link" onClick={() => { setCoupon(undefined); setCouponInput(''); setShowCoupon(false) }}>Remover</button></p>}
              </>
            ) : (
              <button className="btn-link flex items-center gap-2 text-[15px]" onClick={() => setShowCoupon(true)}><Tag size={18} />Tem um cupom de desconto?</button>
            )}
          </section>

          <section className="card"><PayForm onChange={setPay} /></section>
        </div>

        <aside className="card !mb-0 lg:sticky lg:top-28">
          <h2 className="mb-4 text-xl">Resumo do pedido</h2>
          <ul className="mb-4 divide-y divide-sand-3">
            {cart.lines.map((l) => (
              <li className="flex items-center gap-3 py-3" key={l.key}>
                <Photo src={l.imageUrl} className="h-16 w-16 shrink-0 rounded-xl" />
                <span className="min-w-0 flex-1"><b className="block text-[15px] leading-tight">{l.name}</b><span className="block truncate text-xs text-muted">{l.quantity}× {l.summary.join(' · ') || 'Sem alterações'}</span></span>
                <span className="font-bold">{brl(l.estimatedUnitCents * l.quantity)}</span>
              </li>
            ))}
          </ul>
          {quote.isFetching && <p className="text-sm text-muted">Calculando…</p>}
          <ErrorBox error={quote.error} />
          {q && !quote.isFetching && (
            <>
              <div className="total-line"><span>Subtotal</span><span>{brl(q.subtotalCents)}</span></div>
              {q.discountCents > 0 && <div className="total-line !text-leaf"><span>Desconto ({q.couponCode})</span><span>− {brl(q.discountCents)}</span></div>}
              <div className="total-line"><span>{pickup ? 'Retirada na loja' : 'Entrega'}</span><span>{pickup ? <b className="text-leaf">Sem taxa</b> : q.freeShipping ? <b className="text-leaf">Grátis</b> : brl(q.deliveryFeeCents)}</span></div>
              <div className="total-big"><span>Total</span><span>{brl(q.totalCents)}</span></div>
            </>
          )}
          <ErrorBox error={place.error instanceof PayFailed ? null : place.error} />
          <button className="btn mt-5 w-full" disabled={!q || !!quote.error || quote.isFetching || place.isPending || !!closed} onClick={() => place.mutate()}>
            {place.isPending ? 'Processando…' : q ? `Confirmar e pagar · ${brl(q.totalCents)}` : 'Confirmar e pagar'}
          </button>
          <p className="mt-3 text-center text-xs text-muted">Pagamento simulado · nenhum valor é cobrado</p>
        </aside>
      </div>
    </>
  )
}
