import crypto from 'node:crypto';

export function luhnValid(cardNumber) {
  let sum = 0;
  let double = false;
  for (let i = cardNumber.length - 1; i >= 0; i -= 1) {
    let digit = Number(cardNumber[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

/**
 * Учебный платёжный шлюз. Реквизиты карты не сохраняются.
 * 4242 4242 4242 4242 — успех, 4000 0000 0000 0002 — отказ.
 */
export function mockPayment({ cardNumber, expiry }, now = new Date()) {
  if (!luhnValid(cardNumber)) {
    return { success: false, reason: 'Некорректный номер карты (проверка Луна)' };
  }
  const [month, year] = expiry.split('/').map(Number);
  const expiresAt = new Date(2000 + year, month, 1);
  if (expiresAt <= now) {
    return { success: false, reason: 'Срок действия карты истёк' };
  }
  if (cardNumber.endsWith('0002')) {
    return { success: false, reason: 'Платёж отклонён эмитентом (тестовая карта отказа)' };
  }
  return { success: true, providerPaymentId: `mock_${crypto.randomUUID()}` };
}
