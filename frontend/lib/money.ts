const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const brl = (cents: number) => fmt.format(cents / 100)

// Formulários trabalham em reais (12,5); a API, em centavos inteiros (nunca float).
export const toCents = (reais: number) => Math.round(reais * 100)
export const toReais = (cents: number) => cents / 100
