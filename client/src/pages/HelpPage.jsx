import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarX2,
  CreditCard,
  FileText,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  Ticket
} from 'lucide-react';

const FAQ = [
  {
    question: 'Как забронировать круиз?',
    answer:
      'Выберите круиз в каталоге, отметьте каюту на схеме палубы и количество пассажиров, при необходимости добавьте услуги и промокод. После нажатия «Забронировать» каюта резервируется на 30 минут — за это время нужно оплатить заказ.'
  },
  {
    question: 'Какие способы оплаты доступны?',
    answer:
      'В учебной версии используется демонстрационный платёжный шлюз. Реквизиты карты не сохраняются. Карта 4242 4242 4242 4242 проводит успешный платёж, карта 4000 0000 0000 0002 имитирует отказ банка.'
  },
  {
    question: 'Когда придёт ваучер?',
    answer:
      'PDF-ваучер формируется автоматически сразу после успешной оплаты и отправляется на e-mail, указанный при регистрации. Его также можно скачать в личном кабинете в разделе «Заказы».'
  },
  {
    question: 'Как отменить бронирование?',
    answer:
      'Неоплаченную бронь можно отменить в личном кабинете — места сразу вернутся в продажу. Для оплаченного заказа доступно оформление возврата; срок зачисления средств зависит от банка и составляет до 10 рабочих дней.'
  },
  {
    question: 'Можно ли изменить состав услуг после оплаты?',
    answer:
      'После оплаты изменение состава заказа недоступно. Для изменений оформите возврат и создайте новую бронь либо свяжитесь с оператором по телефону горячей линии.'
  }
];

export default function HelpPage() {
  return (
    <div className="page">
      <div className="container narrow">
        <div className="page-head">
          <div>
            <span className="eyebrow">Поддержка</span>
            <h1>Помощь и частые вопросы</h1>
            <p className="muted">
              Всё о бронировании, оплате, ваучерах и возврате. Если ответа нет —
              напишите или позвоните нам.
            </p>
          </div>
        </div>

        <div className="help-contacts">
          <a href="tel:+78000000000" className="help-contact">
            <Phone size={20} />
            <div>
              <strong>+7 (800) 000-00-00</strong>
              <span>Круглосуточно, звонок бесплатный</span>
            </div>
          </a>
          <a href="mailto:info@river-cruises.ru" className="help-contact">
            <Mail size={20} />
            <div>
              <strong>info@river-cruises.ru</strong>
              <span>Ответим в течение рабочего дня</span>
            </div>
          </a>
          <div className="help-contact">
            <MessageCircle size={20} />
            <div>
              <strong>Онлайн-чат</strong>
              <span>Ежедневно с 08:00 до 22:00</span>
            </div>
          </div>
        </div>

        <section className="panel">
          <h2>Частые вопросы</h2>
          <div className="faq-list">
            {FAQ.map((item) => (
              <details key={item.question} className="faq-item">
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="help-grid">
          <article className="help-card">
            <Ticket size={24} />
            <h3>Ваучер и документы</h3>
            <p>Скачайте PDF-ваучер в личном кабинете. При посадке нужен паспорт.</p>
            <Link to="/account?tab=orders" className="text-link">
              Мои заказы <ArrowRight size={15} />
            </Link>
          </article>
          <article className="help-card">
            <CalendarX2 size={24} />
            <h3>Отмена и возврат</h3>
            <p>Отмена неоплаченной брони мгновенная. Возврат — до 10 рабочих дней.</p>
            <Link to="/about" className="text-link">
              Правила перевозки <ArrowRight size={15} />
            </Link>
          </article>
          <article className="help-card">
            <CreditCard size={24} />
            <h3>Оплата</h3>
            <p>Демонстрационный шлюз поддерживает успешные платежи и отказы.</p>
            <Link to="/cruises" className="text-link">
              Выбрать круиз <ArrowRight size={15} />
            </Link>
          </article>
          <article className="help-card">
            <ShieldCheck size={24} />
            <h3>Персональные данные</h3>
            <p>Данные обрабатываются по 152-ФЗ, пароли хранятся в виде Argon2id-хешей.</p>
            <Link to="/about" className="text-link">
              Подробнее <ArrowRight size={15} />
            </Link>
          </article>
        </section>

        <section className="panel help-cta">
          <FileText size={26} />
          <div>
            <h2>Не нашли ответ?</h2>
            <p className="muted">
              Опишите ситуацию в письме — укажите номер заказа и e-mail учётной записи.
            </p>
          </div>
          <a href="mailto:info@river-cruises.ru" className="button button-primary">
            Написать в поддержку
          </a>
        </section>
      </div>
    </div>
  );
}
