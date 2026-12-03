import { describe, it, expect } from 'vitest';
import { luhnValid, mockPayment } from '../src/services/payments.js';

describe('luhnValid', () => {
  it('принимает корректные тестовые номера', () => {
    expect(luhnValid('4242424242424242')).toBe(true);
    expect(luhnValid('4000000000000002')).toBe(true);
  });

  it('отклоняет номер с ошибкой', () => {
    expect(luhnValid('4242424242424241')).toBe(false);
  });
});

describe('mockPayment', () => {
  const now = new Date('2027-01-01T00:00:00Z');

  it('проводит успешный платёж', () => {
    const result = mockPayment(
      { cardNumber: '4242424242424242', expiry: '12/28' },
      now
    );
    expect(result.success).toBe(true);
    expect(result.providerPaymentId).toMatch(/^mock_/);
  });

  it('отклоняет тестовую карту отказа', () => {
    const result = mockPayment(
      { cardNumber: '4000000000000002', expiry: '12/28' },
      now
    );
    expect(result.success).toBe(false);
    expect(result.reason).toMatch(/отклонён/);
  });

  it('отклоняет истёкшую карту', () => {
    const result = mockPayment(
      { cardNumber: '4242424242424242', expiry: '01/20' },
      now
    );
    expect(result.success).toBe(false);
    expect(result.reason).toMatch(/истёк/);
  });
});
