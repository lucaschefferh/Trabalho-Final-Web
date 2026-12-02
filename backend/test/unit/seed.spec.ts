import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Category, MenuItem } from '../../src/models/index.js';
import * as data from '../../src/database/seed-data.js';
import { completeMenu } from '../../src/database/seed.js';
import { fakeDb } from './fixtures.js';

describe('cardápio do seed', () => {
  const groups = data.menuItems.flatMap((i) => i.optionGroups);
  const dup = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);

  // Um grupo (ex.: "Carnes") ou adicional pode ser compartilhado por vários itens, mas o mesmo id precisa
  // significar sempre a mesma coisa; e um id nunca pode servir a duas coisas diferentes.
  const sameIdSameThing = (list: { id: string }[]) =>
    list.every(
      (x) =>
        JSON.stringify(list.find((y) => y.id === x.id)) === JSON.stringify(x),
    );

  it('cada id de item, grupo, opção e adicional identifica uma coisa só (o preço usa esses ids)', () => {
    expect(dup(data.menuItems.map((i) => i.id))).toEqual([]);
    expect(sameIdSameThing(groups)).toBe(true);
    const choices = groups.flatMap((g) => g.choices);
    const addons = data.menuItems.flatMap((i) => i.addons);
    expect(sameIdSameThing([...choices, ...addons])).toBe(true);
  });

  it('todo item aponta para uma categoria que existe e cada categoria tem itens', () => {
    const ids = new Set(data.categories.map((c) => c.id));
    expect(data.menuItems.every((i) => ids.has(i.categoryId))).toBe(true);
    for (const c of data.categories)
      expect(
        data.menuItems.some((i) => i.categoryId === c.id),
        c.name,
      ).toBe(true);
  });

  it('toda foto usada existe em frontend/public/food', () => {
    const food = join(import.meta.dirname, '../../../frontend/public/food');
    for (const item of data.menuItems)
      expect(
        existsSync(join(food, item.imageUrl!.replace('/food/', ''))),
        item.name,
      ).toBe(true);
  });

  it('preço, estoque e opções obrigatórias fazem sentido', () => {
    for (const i of data.menuItems) {
      expect(Number.isInteger(i.priceCents) && i.priceCents > 0, i.name).toBe(
        true,
      );
      expect(i.stock, i.name).toBeGreaterThanOrEqual(0); // 0 = esgotado (há um de propósito)
      for (const g of i.optionGroups)
        expect(g.choices.length, `${i.name}/${g.name}`).toBeGreaterThanOrEqual(
          g.max,
        );
    }
  });
});

describe('completeMenu: só acrescenta o que falta', () => {
  const setup = (existing: { categories: string[]; items: string[] }) => {
    const manager = {
      existsBy: vi.fn(async (entity: unknown, where: { id: string }) =>
        (entity === Category ? existing.categories : existing.items).includes(
          where.id,
        ),
      ),
      insert: vi.fn(),
    };
    return { manager, db: fakeDb(manager) };
  };

  it('com o cardápio completo, não insere nada', async () => {
    const { manager, db } = setup({
      categories: data.categories.map((c) => c.id),
      items: data.menuItems.map((i) => i.id),
    });
    expect(await completeMenu(db)).toEqual({ categories: 0, items: 0 });
    expect(manager.insert).not.toHaveBeenCalled();
  });

  it('insere só categorias e itens ausentes, sem tocar nos existentes', async () => {
    const { manager, db } = setup({
      categories: ['c1', 'c2', 'c3'],
      items: data.menuItems
        .filter((i) => !['i10', 'i13'].includes(i.id))
        .map((i) => i.id),
    });
    expect(await completeMenu(db)).toEqual({ categories: 1, items: 2 });
    const inserted = manager.insert.mock.calls.map(([entity, row]) => [
      entity,
      row.id,
    ]);
    expect(inserted).toEqual([
      [Category, 'c4'],
      [MenuItem, 'i10'],
      [MenuItem, 'i13'],
    ]);
  });
});
