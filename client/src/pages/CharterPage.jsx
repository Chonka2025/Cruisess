import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Check, Ship, Users } from 'lucide-react';
import { api } from '../api/client.js';
import { formatMoney, pluralNights, pluralRu } from '../utils/format.js';

const EVENT_TYPES = ['Свадьба', 'Семейный праздник', 'Встреча команды', 'Корпоратив', 'Другое'];

const EXTRAS = [
  { id: 'food', label: 'Питание', price: 2500, per: 'гость / день' },
  { id: 'excursions', label: 'Экскурсии', price: 1500, per: 'гость' },
  { id: 'transfer', label: 'Трансфер', price: 1800, per: 'гость' },
  { id: 'wifi', label: 'Wi-Fi', price: 500, per: 'гость' },
  { id: 'kids', label: 'Детская программа', price: 800, per: 'ребёнок' },
  { id: 'music', label: 'Музыкальный вечер', price: 500, per: 'гость' }
];

const NIGHT_RATE = 320000;
const PORT_FEE = 600;
const EXCURSION_FEE = 200;

const STEPS = [
  'Получите программу и полную смету по почте.',
  'Согласуйте детали письменно — без звонков.',
  'Войдите в аккаунт и оплатите онлайн.',
  'Получите договор и электронный ваучер на почту и в кабинете.'
];

function parseDate(value) {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export default function CharterPage() {
  const [shipId, setShipId] = useState('');
  const [dateFrom, setDateFrom] = useState('2027-09-10');
  const [dateTo, setDateTo] = useState('2027-09-11');
  const [guests, setGuests] = useState(60);
  const [eventType, setEventType] = useState('Свадьба');
  const [extras, setExtras] = useState({ food: true });
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [wishes, setWishes] = useState('');
  const [consent, setConsent] = useState(false);
  const [sent, setSent] = useState(false);

  const ships = useQuery({
    queryKey: ['ships'],
    queryFn: () => api.publicGet('/ships'),
    retry: false
  });

  const shipList = ships.data?.items ?? [];
  const ship = shipList.find((item) => String(item.id) === String(shipId)) || shipList[0];

  const estimate = useMemo(() => {
    const from = parseDate(dateFrom);
    const to = parseDate(dateTo);
    const nights = from && to ? Math.max(1, Math.round((to - from) / 86400000)) : 1;
    const base = NIGHT_RATE * nights;
    const port = PORT_FEE * Number(guests || 0);
    const excursionFee = extras.excursions
      ? EXCURSION_FEE * Number(guests || 0)
      : 0;
    const services = EXTRAS.filter((extra) => extras[extra.id]).map((extra) => ({
      ...extra,
      total: extra.price * Number(guests || 0) * (extra.id === 'food' ? nights : 1)
    }));
    const servicesTotal = services.reduce((sum, item) => sum + item.total, 0);
    return {
      nights,
      base,
      port,
      excursionFee,
      services,
      servicesTotal,
      total: base + port + excursionFee + servicesTotal
    };
  }, [dateFrom, dateTo, guests, extras]);

  const toggleExtra = (id) => {
    setExtras((current) => ({ ...current, [id]: !current[id] }));
  };

  const extrasListText = EXTRAS.filter((extra) => extras[extra.id])
    .map((extra) => extra.label)
    .join(', ');

  const submit = (event) => {
    event.preventDefault();
    if (!consent) return;
    const lines = [
      `Тип события: ${eventType}`,
      `Теплоход: ${ship ? `${ship.name} · ${ship.shipClass}` : 'уточнить'}`,
      `Даты: ${dateFrom} — ${dateTo} (${estimate.nights} ноч.)`,
      `Гостей: ${guests}`,
      `Дополнительно: ${extrasListText || 'ничего не выбрано'}`,
      `Ориентир по стоимости: ${formatMoney(estimate.total)}`
    ];
    if (wishes) lines.push('', `Пожелания: ${wishes}`);
    const subject = `Аренда теплохода · ${eventType} · ${dateFrom}`;
    window.location.href = `mailto:help@tihiyhod.ru?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(lines.join('\n'))}`;
    setSent(true);
  };

  return (
    <div className="page charter-page">
      <div className="shell">
        <header className="charter-hero">
          <span className="eyebrow">Теплоход целиком · Волга и Ока</span>
          <h1>Ваша история.<br />Ваш теплоход.</h1>
          <p className="lead narrow">
            Свадьба, семейный праздник или встреча команды. Только ваши гости, экипаж и река —
            от одного дня до большого путешествия.
          </p>

          <div className="charter-facts">
            <span><Ship size={18} /> {ship ? `«${ship.name}» · до ${ship.capacity} гостей` : 'Теплоход целиком'}</span>
            <span><Check size={18} /> Каюты и палубы — в вашем распоряжении</span>
            <span><Users size={18} /> Экипаж включён</span>
            <span>Маршрут под ваше событие</span>
          </div>
        </header>

        <div className="charter-layout">
          <form className="charter-form" onSubmit={submit}>
            <div className="form-head">
              <h2>Расскажите о вашем событии</h2>
              <p className="muted">
                Покажем предварительный расчёт. Проверим маршрут и пришлём точное предложение
                на почту в течение двух рабочих дней. Номер телефона не нужен.
              </p>
            </div>

            <div className="field-row">
              <label className="field">
                <span>Даты *</span>
                <div className="date-pair">
                  <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} required />
                  <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} required />
                </div>
              </label>
              <label className="field">
                <span>Количество гостей *</span>
                <input
                  type="number"
                  min={1}
                  max={ship?.capacity || 96}
                  value={guests}
                  onChange={(event) => setGuests(Number(event.target.value))}
                  required
                />
              </label>
            </div>

            <div className="field-row">
              <label className="field">
                <span>Теплоход</span>
                <select
                  value={ship ? String(ship.id) : ''}
                  onChange={(event) => setShipId(event.target.value)}
                >
                  {shipList.length === 0 && <option value="">«Вятка» · комфорт</option>}
                  {shipList.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.shipClass} · до {item.capacity} гостей
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Тип события</span>
                <select value={eventType} onChange={(event) => setEventType(event.target.value)}>
                  {EVENT_TYPES.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="field">
              <span>Предпочтительный маршрут</span>
              <input placeholder="Нижний Новгород → Нижний Новгород" defaultValue="Нижний Новгород → Нижний Новгород" />
              <small className="hint">Маршрут можно изменить после обсуждения программы.</small>
            </label>

            <fieldset className="extra-fieldset">
              <legend>Дополнительные услуги · всё по желанию</legend>
              <div className="extra-grid">
                {EXTRAS.map((extra) => (
                  <label key={extra.id} className={`extra-option ${extras[extra.id] ? 'selected' : ''}`}>
                    <input
                      type="checkbox"
                      checked={Boolean(extras[extra.id])}
                      onChange={() => toggleExtra(extra.id)}
                    />
                    <span className="extra-check">{extras[extra.id] ? <Check size={12} /> : null}</span>
                    <span>
                      <strong>{extra.label}</strong>
                      <small>
                        {formatMoney(extra.price)} · {extra.per}
                      </small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="field-row">
              <label className="field">
                <span>Ваше имя *</span>
                <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Анна Смирнова" required />
              </label>
              <label className="field">
                <span>Электронная почта *</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="anna.smirnova@example.ru"
                  required
                />
              </label>
            </div>

            <label className="field">
              <span>Пожелания к событию</span>
              <textarea
                rows={3}
                value={wishes}
                onChange={(event) => setWishes(event.target.value)}
                placeholder="Ужин на палубе и прогулка по реке"
              />
            </label>

            <label className="consent">
              <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
              <span>Согласен на обработку данных для подготовки предложения.</span>
            </label>

            <button type="submit" className="btn btn-primary btn-block" disabled={!consent}>
              Получить предложение на почту <span className="arrow">→</span>
            </button>

            {sent && (
              <p className="form-success">
                Мы открыли письмо в вашей почтовой программе. Если окно не появилось,
                напишите на help@tihiyhod.ru — ответим в течение рабочего дня.
              </p>
            )}
          </form>

          <aside className="charter-aside">
            <div className="charter-estimate">
              <span className="kicker">Пример для {guests || 0} {pluralRu(guests, ['гостя', 'гостей', 'гостей'])}</span>
              <h2>Всё событие — в цифрах</h2>
              <p className="estimate-title">
                {dateFrom && dateTo
                  ? `${dateFrom.slice(8, 10)}.${dateFrom.slice(5, 7)} — ${dateTo.slice(8, 10)}.${dateTo.slice(5, 7)} · ${ship?.name || 'теплоход'} · ${estimate.nights} ${pluralNights(estimate.nights)}`
                  : 'Выберите даты'}
              </p>

              <div className="estimate">
                <div className="estimate-row">
                  <span>Теплоход целиком · каюты и палубы</span>
                  <span>{formatMoney(estimate.base)}</span>
                </div>
                <div className="estimate-row">
                  <span>Экипаж, топливо по маршруту</span>
                  <span>включены</span>
                </div>
                {estimate.services.map((item) => (
                  <div key={item.id} className="estimate-row">
                    <span>{item.label}</span>
                    <span>{formatMoney(item.total)}</span>
                  </div>
                ))}
                <div className="estimate-row">
                  <span>Портовый сбор · {guests} × {formatMoney(PORT_FEE)}</span>
                  <span>{formatMoney(estimate.port)}</span>
                </div>
                <div className="estimate-row">
                  <span>Экскурсионный сбор</span>
                  <span>{estimate.excursionFee ? formatMoney(estimate.excursionFee) : 'не начислен'}</span>
                </div>
                <div className="estimate-row">
                  <span>Сервисный сбор</span>
                  <span>0 ₽</span>
                </div>
                <div className="estimate-total">
                  <span>Предварительно</span>
                  <strong>{formatMoney(estimate.total)}</strong>
                </div>
              </div>

              <p className="hint">
                В примере выбрано: {extrasListText || 'ничего'}. После уточнения программы каждая
                услуга будет отдельной строкой, её можно убрать. Цена рассчитана на указанный
                маршрут и число гостей; итог подтвердим до оплаты, скрытых доплат нет.
              </p>
            </div>

            <div className="charter-steps">
              <h3>Как проходит бронирование</h3>
              <ol>
                {STEPS.map((step, index) => (
                  <li key={step}>
                    <span>{index + 1}</span>
                    <p>{step}</p>
                  </li>
                ))}
              </ol>
              <p className="hint">Заявка ни к чему не обязывает. Оплата — после согласования.</p>
            </div>

            <Link to="/help" className="link-arrow">
              Частые вопросы об аренде <ArrowUpRight size={14} />
            </Link>
          </aside>
        </div>
      </div>
    </div>
  );
}
