import { Link } from 'react-router-dom';
import { ArrowUpRight, Anchor, Mail, MapPin, ShieldCheck } from 'lucide-react';

const PRINCIPLES = [
  {
    number: '01',
    title: 'Честная стоимость',
    text: 'Каюта, услуги и каждый сбор показаны отдельно. Итог известен до ввода платёжных данных, а сервисный сбор равен нулю.'
  },
  {
    number: '02',
    title: 'Свобода выбора',
    text: 'От 3 до 14 ночей. Питание, экскурсии, комфорт и другие услуги — независимо друг от друга. Можно оставить только каюту.'
  },
  {
    number: '03',
    title: 'Всё в ваших руках',
    text: 'Вы выбираете место на палубе и оплачиваете онлайн. В кабинете — поездка, документы и расчёт возврата. Ваучер приходит на почту.'
  }
];

export default function AboutPage() {
  return (
    <div className="page about-page">
      <div className="shell">
        <section className="about-hero">
          <span className="eyebrow">Из Кирова · с уважением к вашему времени</span>
          <h1>Ближе к реке.<br />Проще к путешествию.</h1>
          <div className="about-hero-copy">
            <p className="lead">
              «Тихий ход» — речной оператор из Кирова. Мы создаём путешествия по Волге и Оке,
              которые можно выбрать и забронировать самостоятельно.
            </p>
            <p>
              Нам нравится неспешность на воде, но не в бронировании. Поэтому маршрут, каюта,
              услуги и полная цена доступны на сайте. Без обязательных пакетов и звонков
              менеджеру.
            </p>
            <div className="button-row">
              <Link to="/cruises" className="btn btn-primary">
                Выбрать путешествие <span className="arrow">→</span>
              </Link>
              <Link to="/charter" className="btn btn-outline">
                Аренда теплохода <span className="arrow">↗</span>
              </Link>
            </div>
          </div>
        </section>

        <section className="principles">
          {PRINCIPLES.map((item) => (
            <article key={item.number} className="principle">
              <span className="principle-num">{item.number}</span>
              <h2>{item.title}</h2>
              <p>{item.text}</p>
            </article>
          ))}
        </section>

        <section className="about-home">
          <div>
            <span className="eyebrow">Наш дом — Киров</span>
            <h2>Наши дороги — реки.</h2>
            <p>
              Команда работает в Кирове. Круизы отправляются из городов на Волге и Оке;
              точный порт указан в каждом маршруте. Дорога до порта не входит в стоимость,
              трансфер можно добавить отдельно.
            </p>
            <p>
              Для частных событий мы сдаём теплоход целиком — с экипажем и маршрутом
              под вашу задачу.
            </p>
            <Link to="/charter" className="link-arrow">
              Аренда теплохода <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="about-home-media">
            <img src="/images/hero-volga.jpg" alt="Теплоход на реке" />
            <div className="about-media-note">
              <MapPin size={16} />
              <span>Киров · причалы на Волге и Оке</span>
            </div>
          </div>
        </section>

        <section className="about-contact">
          <div className="about-contact-copy">
            <span className="eyebrow">Открыты к вопросам</span>
            <h2>Ежедневно, МСК</h2>
            <p>
              Напишите нам: расскажем о маршруте или поможем с документами, ответим письменно,
              без обратного звонка.
            </p>
            <a href="mailto:help@tihiyhod.ru" className="link-arrow">
              <Mail size={15} /> help@tihiyhod.ru
            </a>
          </div>
          <div className="about-links">
            <a href="mailto:help@tihiyhod.ru?subject=Сведения%20об%20операторе" className="about-link">
              Сведения об операторе <ArrowUpRight size={15} />
            </a>
            <a href="mailto:help@tihiyhod.ru?subject=Договор%20и%20правила%20перевозки" className="about-link">
              Договор и правила перевозки <ArrowUpRight size={15} />
            </a>
            <a href="mailto:help@tihiyhod.ru?subject=Политика%20обработки%20данных" className="about-link">
              Политика обработки данных <ArrowUpRight size={15} />
            </a>
            <a href="mailto:help@tihiyhod.ru?subject=Оферта" className="about-link">
              Оферта <ArrowUpRight size={15} />
            </a>
          </div>
        </section>

        <section className="about-notes">
          <div>
            <ShieldCheck size={20} />
            <h3>Данные под защитой</h3>
            <p>
              Персональные данные обрабатываются по 152-ФЗ. Пароли хранятся в виде
              Argon2id-хешей, соединение защищено, действия операторов фиксируются в журнале.
            </p>
          </div>
          <div>
            <Anchor size={20} />
            <h3>Учебный проект</h3>
            <p>
              Платёжный шлюз и почтовый транспорт — демонстрационные. Реквизиты карт
              не сохраняются, письма складываются в каталог сервера. Демо-доступы указаны
              на странице входа.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
