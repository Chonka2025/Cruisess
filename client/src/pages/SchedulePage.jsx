import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { ErrorBox, Loading } from '../components/Ui.jsx';
import {
  formatDate,
  formatMoney,
  pluralNights,
  pluralRu
} from '../utils/format.js';

const MONTHS = [
  { id: '2027-06', label: 'Июнь 2027', short: 'июня' },
  { id: '2027-07', label: 'Июль 2027', short: 'июля' },
  { id: '2027-08', label: 'Август 2027', short: 'августа' },
  { id: '2027-09', label: 'Сентябрь 2027', short: 'сентября' }
];

function monthRange(id) {
  const [year, month] = id.split('-').map(Number);
  const days = new Date(year, month, 0).getDate();
  return { from: `${id}-01`, to: `${id}-${String(days).padStart(2, '0')}`, days };
}

function nightsOf(cruise) {
  return Math.max(0, cruise.durationDays - 1);
}

export default function SchedulePage() {
  const [month, setMonth] = useState('2027-06');
  const [ship, setShip] = useState('');

  const range = monthRange(month);

  const cruises = useQuery({
    queryKey: ['schedule', month],
    queryFn: () => api.publicGet(`/cruises?dateFrom=${range.from}&dateTo=${range.to}&limit=50&sort=date_asc`)
  });

  const ships = useQuery({
    queryKey: ['ships'],
    queryFn: () => api.publicGet('/ships'),
    retry: false
  });

  const items = useMemo(() => {
    const list = cruises.data?.items ?? [];
    return ship ? list.filter((item) => item.ship.name === ship) : list;
  }, [cruises.data, ship]);

  const monthLabel = MONTHS.find((item) => item.id === month);

  return (
    <div className="page schedule-page">
      <div className="shell">
        <header className="page-head">
          <span className="eyebrow">Навигация 2027</span>
          <h1>Время отправляться</h1>
          <p className="lead narrow">
            Все отправления и свободные каюты в одном месте. Выберите дату — и переходите
            прямо к маршруту.
          </p>
        </header>

        <div className="month-bar">
          <div className="month-tabs">
            {MONTHS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={item.id === month ? 'active' : ''}
                onClick={() => setMonth(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <label className="ship-select">
            <span>Теплоход</span>
            <select value={ship} onChange={(event) => setShip(event.target.value)}>
              <option value="">Все теплоходы</option>
              {(ships.data?.items ?? []).map((item) => (
                <option key={item.id} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="schedule-meta">
          <span>
            {items.length} {pluralRu(items.length, ['отправление', 'отправления', 'отправлений'])} · 1–{range.days}{' '}
            {monthLabel?.short} 2027
          </span>
          <span className="legend">
            <i /> Есть свободные каюты · данные обновляются онлайн
          </span>
        </div>

        {cruises.isLoading && <Loading label="Загружаем расписание…" />}
        {cruises.isError && <ErrorBox error={cruises.error} onRetry={() => cruises.refetch()} />}

        {!cruises.isLoading && !cruises.isError && items.length === 0 && (
          <div className="empty-schedule">
            <p>В этом месяце отправлений нет. Выберите другой месяц.</p>
          </div>
        )}

        {items.length > 0 && (
          <div className="schedule-table" role="table">
            <div className="st-head" role="row">
              <span>Отправление</span>
              <span>Маршрут · теплоход</span>
              <span>Наличие</span>
              <span>Цена за человека</span>
              <span>Бронирование</span>
            </div>

            {items.map((cruise) => (
              <div className="st-row" key={cruise.id} role="row">
                <div className="st-date">
                  <strong>
                    {formatDate(cruise.departureDate).slice(0, 5)} →{' '}
                    {formatDate(cruise.returnDate).slice(0, 5)}
                  </strong>
                  <span>{nightsOf(cruise)} {pluralNights(nightsOf(cruise))}</span>
                </div>

                <div className="st-route">
                  <h3>{cruise.route.name}</h3>
                  <span>
                    {cruise.route.origin} → {cruise.route.destination}
                  </span>
                  <span className="st-ship">
                    {cruise.ship.name} · {cruise.ship.shipClass}
                  </span>
                </div>

                <div className="st-seats">
                  <strong>{cruise.seatsLeft} мест свободно</strong>
                  <span>Можно выбрать на схеме</span>
                </div>

                <div className="st-price">
                  <strong>от {formatMoney(cruise.minPrice)}</strong>
                  <span>С портовым сбором</span>
                </div>

                <div className="st-action">
                  <Link to={`/cruises/${cruise.id}`} className="btn btn-outline">
                    К маршруту <span className="arrow">→</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="info-columns">
          <div>
            <h2>Цена, которую можно проверить</h2>
            <p>
              Стоимость за человека при двухместном размещении. В неё уже включены каюта
              и портовый сбор 600 ₽. Дополнительные услуги — только по вашему выбору.
            </p>
          </div>
          <div>
            <h2>Место на палубе — ваше решение</h2>
            <p>
              Количество кают обновляется при бронировании. На этапе оформления мы удержим
              выбранную каюту на 30 минут. Посмотрите расположение до оплаты.
            </p>
          </div>
        </div>

        <div className="band-cta">
          <div>
            <h2>Ищете маршрут по бюджету или длительности?</h2>
          </div>
          <Link to="/cruises" className="btn btn-primary">
            Открыть каталог <span className="arrow">→</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
