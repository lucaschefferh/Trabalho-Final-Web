import bcrypt from 'bcrypt';
import type { DataSource } from 'typeorm';
import {
  Address,
  Category,
  Coupon,
  DeliveryFeeBand,
  DeliveryZone,
  ENTITIES,
  MenuItem,
  OpeningHour,
  StoreSettings,
  User,
} from '../models/index.js';
import * as data from './seed-data.js';

// Popula um banco vazio. Com `reset`, APAGA todos os dados antes.
export async function seed(db: DataSource, { reset = false } = {}) {
  return db.transaction(async (m) => {
    if (reset) {
      const tables = ENTITIES.map(
        (e) => `"${db.getMetadata(e).tableName}"`,
      ).join(', ');
      await m.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
      await m.query(`ALTER SEQUENCE orders_number_seq RESTART WITH 1001`);
    } else if (await m.existsBy(StoreSettings, { id: 1 })) {
      return false; // já populado
    }

    const now = new Date();
    const passwordHash = await bcrypt.hash(data.DEMO_PASSWORD, 10);
    await m.insert(
      User,
      data.users.map((u, i) => ({
        ...u,
        passwordHash,
        emailVerified: true,
        active: true,
        createdAt: new Date(now.getTime() + i),
      })),
    );
    await m.insert(Address, { ...data.demoAddress, createdAt: now });
    // Um por vez: a ordem de inserção define a posição no cardápio.
    for (const category of data.categories)
      await m.insert(Category, { ...category });
    for (const item of data.menuItems) await m.insert(MenuItem, { ...item });
    await m.insert(
      DeliveryZone,
      data.zones.map((z, position) => ({ ...z, position })),
    );
    await m.insert(
      DeliveryFeeBand,
      data.feeBands.map((b) => ({ ...b })),
    );
    await m.insert(StoreSettings, {
      id: 1,
      freeShippingMinCents: data.freeShippingMinCents,
      pickupCep: data.pickup.cep,
      pickupNeighborhood: data.pickup.neighborhood,
      pickupStreet: data.pickup.street,
      pickupNumber: data.pickup.number,
      pickupComplement: data.pickup.complement,
      pickupInstructions: data.pickup.instructions,
    });
    await m.insert(
      OpeningHour,
      data.openingHours.map((h) => ({ ...h })),
    );
    await m.insert(
      Coupon,
      data.coupons.map((c, i) => ({
        ...c,
        createdAt: new Date(now.getTime() + i),
      })),
    );
    return true;
  });
}

// Acrescenta ao cardápio o que o seed tem e o banco ainda não (categorias e itens, por id).
// Não altera nem apaga nada: serve para bancos já populados receberem itens novos sem o `--reset`.
// Atenção: um item do seed que o admin tenha excluído volta, porque o id deixa de existir no banco.
export async function completeMenu(db: DataSource) {
  return db.transaction(async (m) => {
    const added = { categories: 0, items: 0 };
    for (const category of data.categories) {
      if (await m.existsBy(Category, { id: category.id })) continue;
      await m.insert(Category, { ...category });
      added.categories++;
    }
    for (const item of data.menuItems) {
      if (await m.existsBy(MenuItem, { id: item.id })) continue;
      await m.insert(MenuItem, { ...item });
      added.items++;
    }
    return added;
  });
}
