import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import CruiseCard from '../components/CruiseCard.jsx';
import { ErrorBox, Loading } from '../components/Ui.jsx';

const STEPS = [
  {
    number: '01',
    title: 'Найдите свою реку',
    text: 'Сравните маршруты, даты и свободные каюты. От короткого путешествия до двух недель на воде.'
  },
  {
    number: '02',
    title: 'Соберите свой круиз',
    text: 'Посмотрите палубу, выберите каюту. Добавьте питание, экскурсии и комфорт — по отдельности.'
  },
  {
    number: '03',
    title: 'Оплатите и отправляйтесь',
    text: 'Войдите в аккаунт и оплатите онлайн. Электронный ваучер придёт на почту и сохранится в кабинете.'
  }
];

const MONTHS = [
  { value: '', label: 'Июнь 2027' },
  { value: '2027-06', label: 'Июнь 2027' },
  { value: '2027-07', label: 'Июль 2027' },
  { value: '2027-08', label: 'Август 2027' },
  { value: '2027-09', label: 'Сентябрь 2027' }
];

const DURATIONS = [
  { value: '', label: '3–14 ночей' },
  { value: '2-4', label: '2–4 ночи' },
  { value: '5-7', label: '5–7 ночей' },
  { value: '8-14', label: '8–14 ночей' }
];

function lastDay(year, month) {
  return new Date(year, month, 0).getDate();
}

export default function HomePage() {
  const navigate = useNavigate();
  const [month, setMonth] = useState('');
  const [river, setRiver] = useState('Волга и Ока');
  const [duration, setDuration] = useState('');
  const [guests, setGuests] = useState('2 взрослых');

  const featured = useQuery({
    queryKey: ['cruises', 'featured'],
    queryFn: () => api.publicGet('/cruises?limit=3&sort=date_asc')
  });

  const submit = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (month) {
      const [year, monthNumber] = month.split('-').map(Number);
      params.set('dateFrom', `${year}-${String(monthNumber).padStart(2, '0')}-01`);
      params.set(
        'dateTo',
        `${year}-${String(monthNumber).padStart(2, '0')}-${String(lastDay(year, monthNumber)).padStart(2, '0')}`
      );
    }
    if (river === 'Волга' || river === 'Ока') params.set('river', river);
    if (duration) {
      const [min, max] = duration.split('-');
      params.set('durationMin', min);
      params.set('durationMax', max);
    }
    navigate(`/cruises?${params.toString()}`);
  };

  return (
    <div className="home">
      <section className="home-hero">
        <div className="shell">
          <div className="home-hero-top">
            <span className="eyebrow">Волга и Ока · навигация 2027</span>
            <div className="home-hero-heading">
              <h1>
                Большая река. Ваш собственный ритм.
              </h1>
              <p className="home-hero-lead">
                Круизы на 3–14 ночей. Выберите каюту и только те услуги, которые нужны вам.
                Всё остальное — течение реки.
              </p>
            </div>
          </div>

          <div className="home-hero-media">
            <img src="/images/hero-volga.jpg" alt="Теплоход на Волге" />
          </div>

          <form className="search-bar" onSubmit={submit}>
            <label className="sb-field">
              <span>Направление</span>
              <select value={river} onChange={(event) => setRiver(event.target.value)}>
                <option>Волга и Ока</option>
                <option>Волга</option>
                <option>Ока</option>
              </select>
            </label>
            <label className="sb-field">
              <span>Даты отправления</span>
              <select value={month} onChange={(event) => setMonth(event.target.value)}>
                {MONTHS.map((item) => (
                  <option key={item.label} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="sb-field">
              <span>Длительность</span>
              <select value={duration} onChange={(event) => setDuration(event.target.value)}>
                {DURATIONS.map((item) => (
                  <option key={item.label} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="sb-field">
              <span>Пассажиры</span>
              <select value={guests} onChange={(event) => setGuests(event.target.value)}>
                <option>1 взрослый</option>
                <option>2 взрослых</option>
                <option>2 взрослых и ребёнок</option>
              </select>
            </label>
            <button type="submit" className="btn btn-primary sb-submit">
              Найти круиз <span className="arrow">→</span>
            </button>
          </form>

          <div className="home-notes">
            <span>Полная цена до оплаты</span>
            <span>Все услуги — по желанию</span>
            <span>Бронирование онлайн, без звонков</span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <h2 className="display">От выбора до причала — самостоятельно</h2>
          <div className="steps">
            {STEPS.map((step) => (
              <article key={step.number} className="step">
                <span className="step-num">{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-tight">
        <div className="shell">
          <div className="sec-head">
            <div>
              <span className="eyebrow">Ближайшие рейсы</span>
              <h2>Что уже в расписании</h2>
            </div>
            <div className="sec-head-action">
              <Link to="/schedule" className="btn btn-outline btn-sm">
                Всё расписание <span className="arrow">→</span>
              </Link>
            </div>
          </div>

          {featured.isLoading && <Loading />}
          {featured.isError && <ErrorBox error={featured.error} onRetry={() => featured.refetch()} />}
          {featured.data && (
            <div className="ccards">
              {featured.data.items.map((cruise) => (
                <CruiseCard key={cruise.id} cruise={cruise} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <div className="charter-band">
            <div>
              <h2>Иногда вся река — только для вас</h2>
              <p>
                Свадьба, встреча команды или семейное событие. Арендуйте теплоход целиком
                и задайте свой маршрут.
              </p>
            </div>
            <Link to="/charter" className="btn btn-outline">
              Аренда теплохода <span className="arrow">↗</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
