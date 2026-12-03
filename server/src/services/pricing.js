import { toCents, fromCents } from '../utils/money.js';
import { promoDiscountCents } from './promo.js';
import { badRequest } from '../utils/errors.js';

/**
 * Расчёт стоимости заказа по формуле ТЗ:
 * S = S_каюта + S_экскурсии + S_доп.услуги + S_сборы − S_скидка.
 * Все промежуточные вычисления — в копейках (целые числа), чтобы
 * исключить накопление ошибки округления.
 */
export function calculatePrice({
  cruise,
  cabin,
  services = [],
  selectedServices = [],
  promo = null,
  passengers
}) {
  const pax = Number(passengers);
  if (!Number.isInteger(pax) || pax < 1) {
    throw badRequest('Количество пассажиров должно быть целым числом от 1');
  }
  if (pax > cabin.capacity) {
    throw badRequest(`Вместимость каюты — ${cabin.capacity} чел.`);
  }

  const cabinCents = Math.round(
    toCents(cabin.base_price) * Number(cruise.price_multiplier)
  );

  const byId = new Map(services.map((service) => [Number(service.id), service]));
  const lines = [];

  for (const item of selectedServices) {
    const service = byId.get(Number(item.serviceId));
    if (!service) throw badRequest(`Услуга ${item.serviceId} не найдена`);
    const quantity = Number(item.quantity ?? 1);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      throw badRequest('Количество услуги должно быть от 1 до 20');
    }
    const unitCents = toCents(service.price);
    const totalCents =
      service.charge_type === 'per_person'
        ? unitCents * quantity * pax
        : unitCents * quantity;

    lines.push({
      serviceId: Number(service.id),
      name: service.name,
      category: service.category,
      chargeType: service.charge_type,
      quantity,
      unitPrice: fromCents(unitCents),
      total: fromCents(totalCents),
      totalCents
    });
  }

  const excursionsCents = lines
    .filter((line) => line.category === 'excursion')
    .reduce((sum, line) => sum + line.totalCents, 0);

  const servicesCents = lines
    .filter((line) => line.category !== 'excursion')
    .reduce((sum, line) => sum + line.totalCents, 0);

  const feesCents =
    toCents(cruise.port_fee_per_person) * pax + toCents(cruise.service_fee);

  const discountCents = promoDiscountCents(promo, cabinCents);
  const totalCents = Math.max(
    0,
    cabinCents + excursionsCents + servicesCents + feesCents - discountCents
  );

  return {
    cabinPrice: fromCents(cabinCents),
    excursionsTotal: fromCents(excursionsCents),
    servicesTotal: fromCents(servicesCents),
    feesTotal: fromCents(feesCents),
    discountTotal: fromCents(discountCents),
    total: fromCents(totalCents),
    lines: lines.map(({ totalCents, ...line }) => line),
    promo: promo
      ? {
          code: promo.code,
          discountType: promo.discount_type,
          value: Number(promo.value)
        }
      : null
  };
}
