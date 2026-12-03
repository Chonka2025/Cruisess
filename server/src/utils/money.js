export function toCents(value) {
  return Math.round(Number(value || 0) * 100);
}

export function fromCents(cents) {
  return Math.round(cents) / 100;
}

export function formatMoney(value) {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: 2
  }).format(Number(value || 0));
}
