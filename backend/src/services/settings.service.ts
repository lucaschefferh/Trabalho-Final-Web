import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { RuleError } from '../errors/rule-error.js';
import { newId } from '../utils/helpers.js';
import {
  DeliveryFeeBand,
  DeliveryZone,
  OpeningHour,
  StoreSettings,
} from '../models/index.js';
import { validateDelivery } from '../rules/delivery.rules.js';
import type { AddressView, PickupInfo } from '../types/contract.js';
import type {
  DeliverySettingsDto,
  OpeningHourDto,
} from '../dtos/settings.dto.js';
import {
  isOpenAt,
  nextOpeningText,
  validateHours,
} from '../rules/hours.rules.js';

@Injectable()
export class SettingsService {
  constructor(private readonly db: DataSource) {}

  // Endereço e orientações de retirada na loja.
  async pickup(m: EntityManager = this.db.manager): Promise<PickupInfo> {
    const s = await m.findOneByOrFail(StoreSettings, { id: 1 });
    return {
      cep: s.pickupCep,
      neighborhood: s.pickupNeighborhood,
      street: s.pickupStreet,
      number: s.pickupNumber,
      complement: s.pickupComplement ?? undefined,
      instructions: s.pickupInstructions ?? undefined,
    };
  }

  async deliverySettings(m: EntityManager = this.db.manager) {
    const settings = await m.findOneByOrFail(StoreSettings, { id: 1 });
    const bands = await m.find(DeliveryFeeBand, { order: { upToKm: 'ASC' } });
    const zones = await m.find(DeliveryZone, { order: { position: 'ASC' } });
    return {
      freeShippingMinCents: settings.freeShippingMinCents,
      pickup: await this.pickup(m),
      bands: bands.map((b) => ({ upToKm: b.upToKm, feeCents: b.feeCents })),
      zones: zones.map((z) => ({
        id: z.id,
        name: z.name,
        km: z.km,
        cepPrefix: z.cepPrefix ?? undefined,
      })),
    };
  }

  async neighborhoods() {
    const { zones } = await this.deliverySettings();
    return zones.map((z) => ({ name: z.name, cepPrefix: z.cepPrefix }));
  }

  hours(m: EntityManager = this.db.manager) {
    return m.find(OpeningHour, { order: { day: 'ASC' } });
  }

  // Aberto/fechado calculado pelo horário, no fuso da loja.
  async openState(m: EntityManager = this.db.manager, now = new Date()) {
    const hours = await this.hours(m);
    return { open: isOpenAt(hours, now), next: nextOpeningText(hours, now) };
  }

  async status() {
    const { open, next } = await this.openState();
    const { freeShippingMinCents, bands, pickup } =
      await this.deliverySettings();
    return {
      open,
      message: open ? undefined : (next ?? 'Fechado no momento.'),
      freeShippingMinCents,
      minDeliveryFeeCents: bands.length
        ? Math.min(...bands.map((b) => b.feeCents))
        : 0,
      pickup,
    };
  }

  async saveDelivery(dto: DeliverySettingsDto) {
    const problem = validateDelivery(dto);
    if (problem) throw new RuleError(422, problem);
    return this.db.transaction(async (m) => {
      // A trava na linha de configurações serializa dois admins salvando ao mesmo tempo.
      await m.findOne(StoreSettings, {
        where: { id: 1 },
        lock: { mode: 'pessimistic_write' },
      });
      await m.update(
        StoreSettings,
        { id: 1 },
        { freeShippingMinCents: dto.freeShippingMinCents },
      );
      if (dto.pickup)
        await m.update(
          StoreSettings,
          { id: 1 },
          {
            pickupCep: dto.pickup.cep.trim(),
            pickupNeighborhood: dto.pickup.neighborhood.trim(),
            pickupStreet: dto.pickup.street.trim(),
            pickupNumber: dto.pickup.number.trim(),
            pickupComplement: dto.pickup.complement?.trim() || null,
            pickupInstructions: dto.pickup.instructions?.trim() || null,
          },
        );
      await m.createQueryBuilder().delete().from(DeliveryFeeBand).execute();
      await m.createQueryBuilder().delete().from(DeliveryZone).execute();
      if (dto.bands.length)
        await m.insert(
          DeliveryFeeBand,
          dto.bands.map((b) => ({ ...b })),
        );
      if (dto.zones.length)
        await m.insert(
          DeliveryZone,
          dto.zones.map((z, position) => ({
            id: z.id || newId(),
            name: z.name.trim(),
            km: z.km,
            cepPrefix: z.cepPrefix?.trim() || null,
            position,
          })),
        );
      return this.deliverySettings(m);
    });
  }

  async saveHours(hours: OpeningHourDto[]) {
    const problem = validateHours(hours);
    if (problem) throw new RuleError(422, problem);
    await this.db.getRepository(OpeningHour).save(hours.map((h) => ({ ...h })));
    return this.hours();
  }
}

// Foto do endereço de retirada no pedido (mesma forma do endereço do cliente, sem id).
export const pickupAddress = (p: PickupInfo): AddressView => ({
  id: '',
  cep: p.cep,
  neighborhood: p.neighborhood,
  street: p.street,
  number: p.number,
  complement: p.complement,
});
