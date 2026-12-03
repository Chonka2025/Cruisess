import { Link } from 'react-router-dom';
import {
  Anchor,
  ArrowRight,
  Database,
  Layers3,
  LockKeyhole,
  MapPinned,
  Server,
  ShieldCheck,
  Ship,
  Waves
} from 'lucide-react';

const FACTS = [
  { value: '5', label: 'теплоходов' },
  { value: '90', label: 'кают' },
  { value: '18', label: 'портов' },
  { value: '6', label: 'маршрутов' },
  { value: '12', label: 'круизов' }
];

const SECURITY = [
  {
    icon: <LockKeyhole size={20} />,
    title: 'Пароли',
    text: 'Argon2id с индивидуальной солью, параметры памяти и времени подобраны для серверного окружения.'
  },
  {
    icon: <ShieldCheck size={20} />,
    title: 'Сессии',
    text: 'Короткоживущий JWT access-токен и refresh-токен в httpOnly-cookie с SameSite и ротацией.'
  },
  {
    icon: <Database size={20} />,
    title: 'База данных',
    text: 'Параметризованные SQL-запросы исключают инъекции; ограничения и транзакции защищают целостность.'
  },
  {
    icon: <Server size={20} />,
    title: 'Инфраструктура',
    text: 'Helmet, CORS allow-list, rate limiting, валидация Zod, аудит действий и безопасные загрузки файлов.'
  }
];

export default function AboutPage() {
  return (
    <div className="page">
      <section className="about-hero">
        <div className="container about-hero-inner">
          <span className="eyebrow"><Waves size={16} /> О проекте</span>
          <h1>ИС «Речные круизы»</h1>
          <p>
            Учебный проект информационной системы подбора, бронирования и
            сопровождения речных круизов по Волге и Оке. Разработан по
            лабораторной работе №4: полноценный веб-клиент, REST API, PostgreSQL,
            тесты, Docker и документация.
          </p>
          <div className="about-facts">
            {FACTS.map((fact) => (
              <div key={fact.label}>
                <strong>{fact.value}</strong>
                <span>{fact.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="container narrow">
        <section className="panel">
          <h2><Ship size={22} /> Что умеет система</h2>
          <div className="about-grid">
            <article>
              <Anchor size={20} />
              <h3>Каталог и подбор</h3>
              <p>Фильтры по датам, реке, классу теплохода, длительности и бюджету.</p>
            </article>
            <article>
              <MapPinned size={20} />
              <h3>Карта маршрута</h3>
              <p>Интерактивная карта остановок на Leaflet и OpenStreetMap.</p>
            </article>
            <article>
              <Layers3 size={20} />
              <h3>Выбор каюты</h3>
              <p>Схема палуб с доступностью мест и стоимостью по каждой каюте.</p>
            </article>
            <article>
              <LockKeyhole size={20} />
              <h3>Бронирование и оплата</h3>
              <p>Резерв на 30 минут, демонстрационный платёжный шлюз и PDF-ваучер.</p>
            </article>
          </div>
        </section>

        <section className="panel">
          <h2>Технологический стек</h2>
          <div className="stack-row">
            <span>React 18</span>
            <span>Vite</span>
            <span>React Router</span>
            <span>TanStack Query</span>
            <span>Leaflet</span>
            <span>Node.js</span>
            <span>Express</span>
            <span>PostgreSQL</span>
            <span>Zod</span>
            <span>Vitest</span>
            <span>Docker</span>
            <span>Nginx</span>
          </div>
        </section>

        <section className="panel">
          <h2>Безопасность</h2>
          <div className="security-grid">
            {SECURITY.map((item) => (
              <article key={item.title}>
                <span className="security-icon">{item.icon}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="panel about-note">
          <h2>Учебный характер проекта</h2>
          <p>
            Платёжный шлюз и почтовый транспорт являются моками: реальные
            реквизиты карт не принимаются, письма сохраняются в каталоге
            <code> server/var/mail/</code>. Демонстрационные учётные записи
            приведены на странице входа. Проект не является коммерческим
            сервисом и создан для защиты лабораторной работы.
          </p>
          <div className="button-row">
            <Link to="/cruises" className="button button-primary">
              Перейти в каталог <ArrowRight size={17} />
            </Link>
            <Link to="/help" className="button button-secondary">
              Помощь и возврат
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
