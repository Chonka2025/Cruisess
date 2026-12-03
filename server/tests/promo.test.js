import { describe, it, expect } from 'vitest';
import { validatePromo, promoDiscountCents } from '../src/services/promo.js';

const base = {
  code: 'RIVER10',
  discount_type: 'percent',
  value: 10,
  valid_from: '2026-01-01',
  valid_until: '2027-12-31',
  usage_limit: 100,
  used_count: 0,
  active: true
};

describe('validatePromo', () => {
  it('принимает действующий промокод', () => {
    expect(validatePromo(base, new Date('2027-06-01'))).toBe(base);
  });

  it('отклоняет истёкший промокод', () => {
    expect(() => validatePromo(base, new Date('2028-01-01'))).toThrow(/истёк/);
  });

  it('отклоняет промокод до начала срока действия', () => {
    expect(() => validatePromo(base, new Date('2025-12-01'))).toThrow(/не начался/);
  });

  it('отклоняет промокод при исчерпанном лимите', () => {
    expect(() =>
      validatePromo({ ...base, used_count: 100 }, new Date('2027-06-01'))
    ).toThrow(/Лимит/);
  });
});

describe('promoDiscountCents', () => {
  it('считает процентную скидку от стоимости каюты', () => {
    expect(promoDiscountCents(base, 5820000)).toBe(582000);
  });

  it('считает фиксированную скидку и не уходит в минус', () => {
    expect(
      promoDiscountCents({ discount_type: 'fixed', value: 5000 }, 300000)
    ).toBe(300000);
  });
});
