import { z } from 'zod'

// RF9: nota inteira de 1 a 5 (obrigatória) e comentário opcional.
export const reviewSchema = z.object({
  rating: z.number({ error: 'Escolha de 1 a 5 estrelas' }).int().min(1, 'Escolha de 1 a 5 estrelas').max(5),
  comment: z.string().trim().max(300, 'O comentário pode ter no máximo 300 caracteres'),
})
export type ReviewForm = z.infer<typeof reviewSchema>
