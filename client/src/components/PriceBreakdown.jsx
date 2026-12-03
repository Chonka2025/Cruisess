import { formatMoneyExact } from '../utils/format.js';

export default function PriceBreakdown({ totals: raw, promoCode, compact = false }) {
  if (!raw) return null;

  const totals =
    raw.totals ??
    (raw.cabin !== undefined || raw.total !== undefined
      ? raw
      : {
          cabin: raw.cabinPrice,
          excursions: raw.excursionsTotal,
          services: raw.servicesTotal,
          fees: raw.feesTotal,
          discount: raw.discountTotal,
          total: raw.total
        });

  const rows = [
    ['Каюта', totals.cabin],
    ['Экскурсии', totals.excursions],
    ['Дополнительные услуги', totals.services],
    ['Обязательные сборы', totals.fees]
  ];

  if (Number(totals.discount) > 0) {
    rows.push([`Скидка${promoCode ? ` (${promoCode})` : ''}`, -Number(totals.discount)]);
  }

  return (
    <div className={`price-breakdown ${compact ? 'compact' : ''}`}>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label} className="price-row">
            <dt>{label}</dt>
            <dd className={Number(value) < 0 ? 'negative' : ''}>{formatMoneyExact(value)}</dd>
          </div>
        ))}
      </dl>
      <div className="price-total">
        <span>Итого</span>
        <strong>{formatMoneyExact(totals.total)}</strong>
      </div>
    </div>
  );
}
