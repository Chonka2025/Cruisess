import { badRequest } from '../utils/errors.js';

/**
 * Проверка промокода на серверное время.
 * promo: строка из БД, где valid_from/valid_until приведены к YYYY-MM-DD.
 */
export function validatePromo(promo, now = new Date()) {
  if (!promo) throw badRequest('Промокод не найден');
  if (!promo.active) throw badRequest('Промокод неактивен');
  if (promo.used_count >= promo.usage_limit) {
    throw badRequest('Лимит применений промокода исчерпан');
  }
  const today = now.toISOString().slice(0, 10);
  if (promo.valid_from > today) throw badRequest('Срок действия промокода ещё не начался');
  if (promo.valid_until < today) throw badRequest('Срок действия промокода истёк');
  return promo;
}

export function promoDiscountCents(promo, cabinCents) {
  if (!promo) return 0;
  if (promo.discount_type === 'percent') {
    return Math.min(cabinCents, Math.round((cabinCents * Number(promo.value)) / 100));
  }
  return Math.min(cabinCents, Math.round(Number(promo.value) * 100));
}
