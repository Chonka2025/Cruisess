const moneyFormatter = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0
});

const moneyExactFormatter = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 2
});

export function formatMoney(value) {
  return moneyFormatter.format(Number(value || 0));
}

export function pluralRu(count, forms) {
  const n = Math.abs(Number(count) || 0) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return forms[2];
  if (n1 > 1 && n1 < 5) return forms[1];
  if (n1 === 1) return forms[0];
  return forms[2];
}

export function nightsBetween(from, to) {
  const start = new Date(from);
  const end = new Date(to);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  return Math.max(0, Math.round((end - start) / 86400000));
}

export function formatMoneyExact(value) {
  return moneyExactFormatter.format(Number(value || 0));
}

export function formatDate(value) {
  if (!value) return '—';
  const text = String(value).slice(0, 10);
  const [year, month, day] = text.split('-');
  if (!year || !month || !day) return '—';
  return `${day}.${month}.${year}`;
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

export function formatDateRange(from, to) {
  return `${formatDate(from)} — ${formatDate(to)}`;
}

export function pluralDays(count) {
  const n = Math.abs(Number(count));
  if (n % 10 === 1 && n % 100 !== 11) return 'день';
  if ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) return 'дня';
  return 'дней';
}

export function pluralNights(count) {
  const n = Math.abs(Number(count));
  if (n % 10 === 1 && n % 100 !== 11) return 'ночь';
  if ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) return 'ночи';
  return 'ночей';
}

export const SERVICE_CATEGORIES = {
  excursion: 'Экскурсии',
  meal: 'Питание',
  transfer: 'Трансфер',
  entertainment: 'Развлечения',
  spa: 'Спа и wellness',
  internet: 'Интернет',
  laundry: 'Прачечная',
  insurance: 'Страхование',
  other: 'Прочее'
};

export function categoryLabel(category) {
  return SERVICE_CATEGORIES[category] || category;
}

export const ORDER_STATUSES = {
  pending: { label: 'Ожидает оплаты', tone: 'warning' },
  paid: { label: 'Оплачен', tone: 'success' },
  cancelled: { label: 'Отменён', tone: 'muted' },
  refunded: { label: 'Возврат', tone: 'info' }
};

export function orderStatus(status) {
  return ORDER_STATUSES[status] || { label: status, tone: 'muted' };
}

export const CRUISE_STATUSES = {
  scheduled: 'Запланирован',
  cancelled: 'Отменён',
  completed: 'Завершён'
};

export function cruiseStatus(status) {
  return CRUISE_STATUSES[status] || status;
}

export function initials(name) {
  return String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}
