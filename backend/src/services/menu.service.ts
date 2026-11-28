import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { MenuItemDto } from '../dtos/menu.dto.js';
import { RuleError } from '../errors/rule-error.js';
import { toItemColumns, toMenuItemView } from '../mappers/menu.mapper.js';
import { Category, MenuItem } from '../models/index.js';
import { validateItem } from '../rules/item.rules.js';
import { newId } from '../utils/helpers.js';

@Injectable()
export class MenuService {
  constructor(private readonly db: DataSource) {}

  // O público vê só itens ativos; o administrador vê todos.
  async menu({ onlyActive }: { onlyActive: boolean }) {
    const categories = await this.db
      .getRepository(Category)
      .find({ order: { position: 'ASC' } });
    const items = await this.db.getRepository(MenuItem).find({
      where: onlyActive ? { active: true } : {},
      order: { position: 'ASC' },
    });
    return {
      categories: categories.map((c) => ({ id: c.id, name: c.name })),
      items: items.map(toMenuItemView),
    };
  }

  async createItem(dto: MenuItemDto) {
    await this.assertValid(dto);
    const repo = this.db.getRepository(MenuItem);
    const saved = await repo.save(
      repo.create({ id: newId(), ...toItemColumns(dto) }),
    );
    return toMenuItemView(saved);
  }

  // Pedidos antigos não mudam: eles guardam o snapshot.
  async updateItem(id: string, dto: MenuItemDto) {
    const repo = this.db.getRepository(MenuItem);
    if (!(await repo.existsBy({ id })))
      throw new RuleError(404, 'Item não encontrado.');
    await this.assertValid(dto);
    await repo.update(id, toItemColumns(dto));
    return toMenuItemView(await repo.findOneByOrFail({ id }));
  }

  async createCategory(name: string) {
    const clean = await this.categoryName(name);
    const repo = this.db.getRepository(Category);
    const saved = await repo.save(repo.create({ id: newId(), name: clean }));
    return { id: saved.id, name: saved.name };
  }

  async renameCategory(id: string, name: string) {
    const repo = this.db.getRepository(Category);
    if (!(await repo.existsBy({ id })))
      throw new RuleError(404, 'Categoria não encontrada.');
    const clean = await this.categoryName(name, id);
    await repo.update(id, { name: clean });
    return { id, name: clean };
  }

  async deleteCategory(id: string) {
    await this.db.transaction(async (m) => {
      if (!(await m.existsBy(Category, { id })))
        throw new RuleError(404, 'Categoria não encontrada.');
      if (await m.existsBy(MenuItem, { categoryId: id }))
        throw new RuleError(
          409,
          'Mova ou desative os itens desta categoria antes de excluí-la.',
        );
      await m.delete(Category, id);
    });
  }

  private async assertValid(dto: MenuItemDto) {
    const problem = validateItem(dto);
    if (problem) throw new RuleError(422, problem);
    if (
      !(await this.db.getRepository(Category).existsBy({ id: dto.categoryId }))
    )
      throw new RuleError(422, 'Escolha uma categoria válida.');
  }

  private async categoryName(name: string, selfId?: string) {
    const clean = name.trim();
    if (!clean) throw new RuleError(422, 'Informe o nome da categoria.');
    const all = await this.db.getRepository(Category).find();
    if (
      all.some(
        (c) => c.id !== selfId && c.name.toLowerCase() === clean.toLowerCase(),
      )
    )
      throw new RuleError(409, 'Já existe uma categoria com esse nome.');
    return clean;
  }
}
