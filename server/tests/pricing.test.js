import { describe, it, expect } from 'vitest';
import { calculatePrice } from '../src/services/pricing.js';

const cruise = {
  price_multiplier: 1,
  port_fee_per_person: 1200,
  service_fee: 900
};
const cabin = { capacity: 2, base_price: 100000 };
const services = [
  { id: 1, name: 'Экскурсия', category: 'excursion', price: 1000, charge_type: 'per_person' },
  { id: 2, name: 'Кофе', category: 'meal', price: 500, charge_type: 'per_order' }
];
const promo = { code: 'RIVER10', discount_type: 'percent', value: 10 };

describe('calculatePrice', () => {
  it('считает стоимость по формуле ТЗ с детализацией', () => {
    const result = calculatePrice({
      cruise,
      cabin,
      services,
      selectedServices: [
        { serviceId: 1, quantity: 1 },
        { serviceId: 2, quantity: 1 }
      ],
      promo,
      passengers: 2
    });

    expect(result.cabinPrice).toBe(100000);
    expect(result.excursionsTotal).toBe(2000);
    expect(result.servicesTotal).toBe(500);
    expect(result.feesTotal).toBe(3300);
    expect(result.discountTotal).toBe(10000);
    expect(result.total).toBe(95800);
    expect(result.lines).toHaveLength(2);
  });

  it('учитывает сезонный коэффициент круиза', () => {
    const result = calculatePrice({
      cruise: { ...cruise, price_multiplier: 1.25 },
      cabin,
      services: [],
      selectedServices: [],
      passengers: 1
    });
    expect(result.cabinPrice).toBe(125000);
    expect(result.total).toBe(127100);
  });

  it('не допускает превышение вместимости каюты', () => {
    expect(() =>
      calculatePrice({
        cruise,
        cabin,
        services: [],
        selectedServices: [],
        passengers: 3
      })
    ).toThrow(/Вместимость/);
  });

  it('ограничивает скидку стоимостью каюты', () => {
    const result = calculatePrice({
      cruise,
      cabin: { capacity: 2, base_price: 1000 },
      services: [],
      selectedServices: [],
      promo: { code: 'BIG', discount_type: 'fixed', value: 999999 },
      passengers: 1
    });
    expect(result.discountTotal).toBe(1000);
    expect(result.total).toBe(2100);
  });
});
