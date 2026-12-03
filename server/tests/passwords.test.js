import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword } from '../src/services/passwords.js';

describe('хеширование паролей', () => {
  it('возвращает Argon2id-хеш и проверяет верный пароль', async () => {
    const hash = await hashPassword('Passenger123!');
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(await verifyPassword(hash, 'Passenger123!')).toBe(true);
  });

  it('не принимает неверный пароль', async () => {
    const hash = await hashPassword('Passenger123!');
    expect(await verifyPassword(hash, 'Wrong123!')).toBe(false);
  });

  it('создаёт разные хеши для одинаковых паролей (уникальная соль)', async () => {
    const first = await hashPassword('SamePassword1');
    const second = await hashPassword('SamePassword1');
    expect(first).not.toBe(second);
  });
});
