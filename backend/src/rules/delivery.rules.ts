import type { DeliverySettingsDto } from '../dtos/settings.dto.js';

export function validateDelivery(d: DeliverySettingsDto): string | null {
  if (!(d.freeShippingMinCents >= 0))
    return 'O valor mínimo para frete grátis não pode ser negativo.';
  if (
    d.bands.some(
      (b, i) =>
        !(b.upToKm > 0) ||
        !(b.feeCents >= 0) ||
        (i > 0 && b.upToKm <= d.bands[i - 1].upToKm),
    )
  )
    return 'As faixas devem ter distâncias crescentes e taxas sem valor negativo.';
  if (d.zones.some((z) => !z.name.trim() || !(z.km >= 0)))
    return 'Todo bairro precisa de nome e distância.';
  const names = d.zones.map((z) => z.name.trim().toLowerCase());
  if (new Set(names).size !== names.length)
    return 'Há bairros com o mesmo nome.';
  const ids = d.zones.map((z) => z.id).filter(Boolean);
  if (new Set(ids).size !== ids.length) return 'Há bairros repetidos.';
  if (
    d.pickup &&
    (!d.pickup.street.trim() ||
      !d.pickup.number.trim() ||
      !d.pickup.neighborhood.trim())
  )
    return 'Informe rua, número e bairro do endereço de retirada.';
  return null;
}
