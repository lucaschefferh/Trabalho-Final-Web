import type { MenuItemDto } from '../dtos/menu.dto.js';
import type { MenuItem } from '../models/index.js';
import type { MenuItemView } from '../types/contract.js';
import { shortId } from '../utils/helpers.js';

export const toMenuItemView = (i: MenuItem): MenuItemView => ({
  id: i.id,
  categoryId: i.categoryId,
  name: i.name,
  description: i.description,
  priceCents: i.priceCents,
  imageUrl: i.imageUrl ?? undefined,
  stock: i.stock,
  active: i.active,
  optionGroups: i.optionGroups,
  addons: i.addons,
  removableIngredients: i.removableIngredients,
});

// Corpo validado → colunas do modelo, criando ids para opções novas.
export const toItemColumns = (i: MenuItemDto) => ({
  categoryId: i.categoryId,
  name: i.name.trim(),
  description: i.description.trim(),
  priceCents: i.priceCents,
  imageUrl: i.imageUrl?.trim() || null,
  stock: i.stock,
  active: i.active,
  removableIngredients: i.removableIngredients
    .map((r) => r.trim())
    .filter(Boolean),
  addons: i.addons.map((a) => ({
    id: a.id || shortId('a'),
    name: a.name.trim(),
    priceCents: a.priceCents,
  })),
  optionGroups: i.optionGroups.map((g) => ({
    id: g.id || shortId('g'),
    name: g.name.trim(),
    min: g.min,
    max: g.max,
    choices: g.choices.map((c) => ({
      id: c.id || shortId('o'),
      name: c.name.trim(),
      priceCents: c.priceCents,
    })),
  })),
});
