import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CalendarDays,
  CreditCard,
  MapPin,
  Search,
  ShieldCheck,
  Ship,
  Ticket,
  Waves
} from 'lucide-react';
import { api } from '../api/client.js';
import CruiseCard from '../components/CruiseCard.jsx';
import { ErrorBox, Loading } from '../components/Ui.jsx';

const STEPS = [
  {
    icon: <Search size={22} />,
    title: 'Подберите круиз',
    text: 'Фильтры по датам, реке, классу теплохода и бюджету.'
  },
  {
    icon: <Ship size={22} />,
    title: 'Выберите каюту',
    text: 'Интерактивная схема палуб и дополнительные услуги.'
  },
  {
    icon: <CreditCard size={22} />,
    title: 'Оплатите онлайн',
    text: 'Прозрачная стоимость с детализацией до копейки.'
  },
  {
    icon: <Ticket size={22} />,
    title: 'Получите ваучер',
    text: 'PDF-ваучер придёт на e-mail сразу после оплаты.'
  }
];

export default function HomePage() {
  const navigate = useNavigate();
  const [dateFrom, setDateFrom] = useState('');
  const [river, setRiver] = useState('');

  const featured = useQuery({
    queryKey: ['cruises', 'featured'],
    queryFn: () => api.publicGet('/cruises?limit=3&sort=price_asc')
  });

  const submit = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (river) params.set('river', river);
    navigate(`/cruises?${params.toString()}`);
  };

  return (
    <>
      <section className="hero">
        <div className="hero-media" />
        <div className="container hero-inner">
          <div className="hero-content">
            <span className="eyebrow">
              <Waves size={16} /> Волга и Ока · навигация 2027
            </span>
            <h1>Речные круизы, в которые хочется вернуться</h1>
            <p>
              Подберите теплоход, каюту и экскурсии, оплатите онлайн и получите
              электронный ваучер. Вся стоимость — прозрачно и без скрытых сборов.
            </p>

            <form className="hero-search" onSubmit={submit}>
              <label>
                <span><CalendarDays size={15} /> Дата отправления</span>
                <input
                  type="date"
                  value={dateFrom}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(event) => setDateFrom(event.target.value)}
                />
              </label>
              <label>
                <span><MapPin size={15} /> Река</span>
                <select value={river} onChange={(event) => setRiver(event.target.value)}>
                  <option value="">Любая</option>
                  <option value="Волга">Волга</option>
                  <option value="Ока">Ока</option>
                </select>
              </label>
              <button type="submit" className="button button-primary">
                <Search size={18} /> Найти круиз
              </button>
            </form>

            <div className="hero-facts">
              <span><strong>12</strong> круизов в расписании</span>
              <span><strong>5</strong> теплоходов</span>
              <span><strong>18</strong> городов на маршрутах</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Ближайшие рейсы</span>
              <h2>Популярные круизы</h2>
            </div>
            <Link to="/cruises" className="text-link">
              Все круизы <ArrowRight size={16} />
            </Link>
          </div>

          {featured.isLoading && <Loading />}
          {featured.isError && (
            <ErrorBox error={featured.error} onRetry={() => featured.refetch()} />
          )}
          {featured.data && (
            <div className="cards-grid">
              {featured.data.items.map((cruise) => (
                <CruiseCard key={cruise.id} cruise={cruise} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section section-tinted">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Как это работает</span>
              <h2>От идеи до посадки на теплоход — четыре шага</h2>
            </div>
          </div>
          <div className="steps-grid">
            {STEPS.map((step, index) => (
              <article key={step.title} className="step-card">
                <span className="step-number">{index + 1}</span>
                <span className="step-icon">{step.icon}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container routes-section">
          <div className="routes-copy">
            <span className="eyebrow">Направления</span>
            <h2>Волга и Ока — два характера путешествия</h2>
            <p>
              Широкие волжские просторы с Казанью и Астраханью или камерная Ока
              с Коломной, Рязанью и Муромом. Выберите маршрут по настроению.
            </p>
            <ul className="check-list">
              <li><ShieldCheck size={17} /> Проверенные теплоходы и экипажи</li>
              <li><ShieldCheck size={17} /> Прозрачный расчёт стоимости</li>
              <li><ShieldCheck size={17} /> Возврат и перенос по правилам перевозки</li>
            </ul>
            <Link to="/cruises" className="button button-primary">
              Подобрать маршрут <ArrowRight size={17} />
            </Link>
          </div>
          <div className="river-cards">
            <Link to="/cruises?river=Волга" className="river-card river-volga">
              <div>
                <span>Главная река России</span>
                <h3>Волга</h3>
                <p>Москва — Тверь — Углич — Ярославль — Казань — Астрахань</p>
              </div>
              <ArrowRight size={20} />
            </Link>
            <Link to="/cruises?river=Ока" className="river-card river-oka">
              <div>
                <span>Тихая и камерная</span>
                <h3>Ока</h3>
                <p>Москва — Коломна — Рязань — Муром — Нижний Новгород</p>
              </div>
              <ArrowRight size={20} />
            </Link>
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="container cta-inner">
          <div>
            <h2>Готовы к путешествию?</h2>
            <p>Создайте учётную запись, чтобы бронировать каюты и следить за заказами.</p>
          </div>
          <Link to="/register" className="button button-light">
            Зарегистрироваться <ArrowRight size={17} />
          </Link>
        </div>
      </section>
    </>
  );
}
