'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Bike, ChefHat } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { ordersService } from '@/lib/services'
import type { Order, ReviewTarget } from '@/lib/types'
import { type ReviewForm, reviewSchema } from '@/schemas/review'
import { ErrorBox, Stars } from './ui'
import { useClearErrorOnEdit } from '@/hooks/useClearErrorOnEdit'

function ReviewCard({ order, target, title, hint, icon }: { order: Order; target: ReviewTarget; title: string; hint: string; icon: React.ReactNode }) {
  const qc = useQueryClient()
  const done = order.reviews.find((r) => r.target === target)
  const { control, register, handleSubmit, watch, formState: { errors } } = useForm<ReviewForm>({ resolver: zodResolver(reviewSchema), defaultValues: { comment: '' } })
  const send = useMutation({
    mutationFn: (f: ReviewForm) => ordersService.review(order.id, { target, rating: f.rating, comment: f.comment || undefined }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['orders'] }), // em erro (ex.: já avaliado em outra aba) a tela se corrige
  })
  useClearErrorOnEdit(watch, [send])

  return (
    <section className="card !mb-0" aria-label={title}>
      <h3 className="mb-1 flex items-center gap-2 text-lg"><span className="text-brand">{icon}</span>{title}</h3>
      {done ? (
        <div>
          <p className="mb-3 text-sm text-muted">Obrigado pela sua avaliação!</p>
          <Stars value={done.rating} label={`Sua nota para ${title.toLowerCase()}`} />
          {done.comment && <p className="mt-3 rounded-xl bg-sand p-3 text-sm text-ink-soft">“{done.comment}”</p>}
        </div>
      ) : (
        <form noValidate onSubmit={handleSubmit((f) => send.mutate(f))}>
          <p className="mb-4 text-sm text-muted">{hint}</p>
          <Controller control={control} name="rating" render={({ field }) => <Stars value={field.value} onChange={field.onChange} label={`Nota para ${title.toLowerCase()}`} />} />
          {errors.rating && <p role="alert" className="mt-2 text-sm text-brand">{errors.rating.message}</p>}
          <label className="mt-4 block"><span className="label">Comentário <span className="font-normal text-muted">(opcional)</span></span>
            <textarea rows={3} maxLength={300} placeholder="Conte como foi…" {...register('comment')} />
          </label>
          {errors.comment && <p role="alert" className="mt-1 text-sm text-brand">{errors.comment.message}</p>}
          <ErrorBox error={send.error} />
          <button className="btn mt-4" disabled={send.isPending}>{send.isPending ? 'Enviando…' : 'Enviar avaliação'}</button>
        </form>
      )}
    </section>
  )
}

// RF9: só aparece depois de "Entregue". Pedido e entregador são avaliados separadamente.
export function ReviewSection({ order }: { order: Order }) {
  if (order.status !== 'ENTREGUE') return null
  return (
    <div id="avaliar" className="mb-8 scroll-mt-28">
      <h2 className="mb-4 text-2xl">Como foi a sua experiência?</h2>
      <div className="grid gap-6 md:grid-cols-2">
        <ReviewCard order={order} target="ORDER" title="Avalie o pedido" hint="Comida, embalagem e tempo de espera." icon={<ChefHat size={20} />} />
        {order.courierName && <ReviewCard order={order} target="COURIER" title={`Avalie o entregador`} hint={`Como foi a entrega feita por ${order.courierName.split(' ')[0]}?`} icon={<Bike size={20} />} />}
      </div>
    </div>
  )
}
