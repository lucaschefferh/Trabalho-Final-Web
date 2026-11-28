import type { MenuItemDto } from '../dtos/menu.dto.js';

export function validateItem(i: MenuItemDto): string | null {
  if (!i.name.trim()) return 'Informe o nome do item.';
  if (!(i.priceCents >= 0)) return 'O preço não pode ser negativo.';
  if (!Number.isInteger(i.stock) || i.stock < 0)
    return 'O estoque deve ser um número inteiro, zero ou mais.';
  if (
    i.imageUrl &&
    !i.imageUrl.startsWith('/') &&
    !/^https?:\/\//.test(i.imageUrl)
  )
    return 'A imagem deve ser uma URL (https://…) ou um caminho começando com /.';
  for (const g of i.optionGroups) {
    if (!g.name.trim()) return 'Todo grupo de opções precisa de nome.';
    if (g.choices.length === 0)
      return `O grupo "${g.name}" precisa de ao menos uma escolha.`;
    if (g.min < 0 || g.max < 1 || g.min > g.max)
      return `Grupo "${g.name}": o mínimo não pode passar do máximo (e o máximo é pelo menos 1).`;
    if (g.max > g.choices.length)
      return `Grupo "${g.name}": o máximo não pode passar do número de escolhas.`;
  }
  const options = [...i.addons, ...i.optionGroups.flatMap((g) => g.choices)];
  if (options.some((o) => !o.name.trim()))
    return 'Toda opção e adicional precisa de nome.';
  if (options.some((o) => o.priceCents < 0))
    return 'O preço não pode ser negativo.';
  return null;
}
