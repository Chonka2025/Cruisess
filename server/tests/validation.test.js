import { describe, it, expect } from 'vitest';
import {
  catalogQuerySchema,
  loginSchema,
  paySchema,
  quoteSchema,
  registerSchema
} from '../src/validators/schemas.js';

describe('валидация регистрации', () => {
  it('принимает корректные данные', () => {
    const result = registerSchema.safeParse({
      email: ' USER@Example.COM ',
      password: 'Strong123',
      fullName: 'Иванов Иван',
      phone: '+7 900 000-00-00'
    });
    expect(result.success).toBe(true);
    expect(result.data.email).toBe('user@example.com');
  });

  it('отклоняет короткий пароль без цифр', () => {
    const result = registerSchema.safeParse({
      email: 'user@example.com',
      password: 'short',
      fullName: 'Иванов Иван'
    });
    expect(result.success).toBe(false);
  });

  it('отклоняет SQL-инъекцию в поле e-mail', () => {
    const result = loginSchema.safeParse({
      email: "' OR 1=1 --",
      password: 'anything'
    });
    expect(result.success).toBe(false);
  });
});

describe('валидация заказа', () => {
  it('приводит строковые числа из формы', () => {
    const result = quoteSchema.safeParse({
      cruiseId: '1',
      cabinId: '2',
      passengers: '2',
      services: [{ serviceId: '3', quantity: '1' }]
    });
    expect(result.success).toBe(true);
    expect(result.data.cruiseId).toBe(1);
  });
});

describe('валидация оплаты', () => {
  it('удаляет пробелы в номере карты', () => {
    const result = paySchema.safeParse({
      cardNumber: '4242 4242 4242 4242',
      holder: 'IVAN IVANOV',
      expiry: '12/28',
      cvv: '123'
    });
    expect(result.success).toBe(true);
    expect(result.data.cardNumber).toBe('4242424242424242');
  });

  it('отклоняет неверный срок действия', () => {
    const result = paySchema.safeParse({
      cardNumber: '4242424242424242',
      holder: 'IVAN IVANOV',
      expiry: '13/28',
      cvv: '123'
    });
    expect(result.success).toBe(false);
  });
});

describe('фильтры каталога', () => {
  it('подставляет значения по умолчанию', () => {
    const result = catalogQuerySchema.parse({});
    expect(result.sort).toBe('date_asc');
    expect(result.page).toBe(1);
    expect(result.limit).toBe(9);
  });
});
