import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Search } from 'lucide-react';

const CATEGORIES = [
  'Бронирование и оплата',
  'Услуги и сборы',
  'Каюта и теплоход',
  'Посадка и документы',
  'Отмена и возврат'
];

const FAQ = [
  {
    category: 'Бронирование и оплата',
    question: 'Как забронировать без звонка?',
    answer:
      'Найдите круиз, изучите маршрут, выберите каюту на схеме и добавьте нужные услуги. Войдите или создайте аккаунт, заполните данные пассажиров и оплатите онлайн. Подтверждение придёт автоматически.'
  },
  {
    category: 'Услуги и сборы',
    question: 'Что включено в цену и какие бывают сборы?',
    answer:
      'Цена «от» включает каюту и портовый сбор 600 ₽ с человека. Питание и все другие услуги необязательны. Сервисный сбор — 0 ₽. До оплаты вы видите каждую строку расчёта и общую сумму за всех пассажиров.'
  },
  {
    category: 'Услуги и сборы',
    question: 'Почему экскурсия и экскурсионный сбор — отдельно?',
    answer:
      'Стоимость экскурсии — работа гида и программа. Экскурсионный сбор — разрешения на посещение объектов: 200 ₽ с человека один раз за маршрут, только если выбрана хотя бы одна экскурсия. Например: Муром и Касимов для двоих стоят 6 000 ₽, сбор — ещё 400 ₽. Без экскурсий сбор равен 0 ₽.'
  },
  {
    category: 'Услуги и сборы',
    question: 'Можно ли отказаться от питания или Wi-Fi?',
    answer:
      'Да. Экскурсии, питание, комфорт, развлечения, детская программа, трансфер и Wi-Fi включаются независимо. Ни одна услуга не требуется для покупки каюты. Итог меняется сразу после переключения.'
  },
  {
    category: 'Посадка и документы',
    question: 'Как получить ваучер и что взять на посадку?',
    answer:
      'После оплаты электронный ваучер и чек придут на почту и появятся в личном кабинете. На посадке покажите ваучер с экрана и оригинал документа, указанного при бронировании. Приезжайте к началу посадки; время и причал — в ваучере.'
  },
  {
    category: 'Отмена и возврат',
    question: 'Как отменить поездку или вернуть деньги?',
    answer:
      'Откройте поездку в личном кабинете и выберите «Рассчитать возврат». Сумма зависит от даты отмены и фактических расходов по оферте. До подтверждения отмены покажем точный расчёт. До оплаты можно отменить заказ без списания.'
  }
];

export default function HelpPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [email, setEmail] = useState('');
  const [booking, setBooking] = useState('');
  const [question, setQuestion] = useState('');
  const [consent, setConsent] = useState(false);
  const [sent, setSent] = useState(false);

  const items = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return FAQ.filter((item) => {
      const matchesCategory = !category || item.category === category;
      const matchesQuery =
        !needle ||
        item.question.toLowerCase().includes(needle) ||
        item.answer.toLowerCase().includes(needle);
      return matchesCategory && matchesQuery;
    });
  }, [query, category]);

  const submit = (event) => {
    event.preventDefault();
    if (!consent) return;
    const lines = [`Вопрос: ${question}`];
    if (booking) lines.push(`Номер брони: ${booking}`);
    if (email) lines.push(`Почта для ответа: ${email}`);
    window.location.href = `mailto:help@tihiyhod.ru?subject=${encodeURIComponent(
      'Вопрос в поддержку'
    )}&body=${encodeURIComponent(lines.join('\n'))}`;
    setSent(true);
  };

  return (
    <div className="page help-page">
      <div className="shell">
        <header className="help-hero">
          <span className="eyebrow">Помощь пассажиру</span>
          <h1>Понятно ещё до путешествия</h1>
          <p className="lead narrow">
            Всё о бронировании, услугах и жизни на борту. Ответы здесь, а не в телефонной
            очереди.
          </p>

          <label className="help-search">
            <Search size={18} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Например: как получить ваучер"
              aria-label="Поиск по вопросам"
            />
          </label>
        </header>

        <div className="help-layout">
          <div className="help-main">
            <div className="help-cats">
              <button
                type="button"
                className={!category ? 'active' : ''}
                onClick={() => setCategory('')}
              >
                Все вопросы
              </button>
              {CATEGORIES.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={category === item ? 'active' : ''}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="faq-list">
              {items.map((item) => (
                <details key={item.question} className="faq-item">
                  <summary>
                    <span>{item.question}</span>
                    <span className="faq-plus" aria-hidden="true">+</span>
                  </summary>
                  <p>{item.answer}</p>
                </details>
              ))}
              {items.length === 0 && (
                <p className="muted">
                  По этому запросу ничего не нашлось. Напишите нам — ответим письменно.
                </p>
              )}
            </div>

            <section className="help-cta-band">
              <div>
                <h2>Не нашли ответ? Напишите нам</h2>
                <p className="muted">Ответим на почту в течение рабочего дня, без звонка.</p>
              </div>
              <a href="mailto:help@tihiyhod.ru" className="btn btn-outline">
                Написать <span className="arrow">↗</span>
              </a>
            </section>
          </div>

          <aside className="help-aside">
            <form className="help-form" onSubmit={submit}>
              <h2>Мы рядом, письменно</h2>
              <p className="muted">
                Опишите вопрос — ответим на почту в течение рабочего дня. Поддержка работает
                ежедневно с 09:00 до 19:00 по московскому времени.
              </p>
              <a href="mailto:help@tihiyhod.ru" className="help-mail">
                <Mail size={18} /> help@tihiyhod.ru
              </a>

              <label className="field">
                <span>Ваша почта *</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="anna.smirnova@example.ru"
                  required
                />
              </label>

              <label className="field">
                <span>Номер брони, если есть</span>
                <input
                  value={booking}
                  onChange={(event) => setBooking(event.target.value)}
                  placeholder="ТХ-270612-203"
                />
              </label>

              <label className="field">
                <span>Ваш вопрос *</span>
                <textarea
                  rows={4}
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="Напишите, чем мы можем помочь"
                  required
                />
              </label>

              <label className="consent">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                />
                <span>Согласен на обработку данных для ответа на обращение.</span>
              </label>

              <button type="submit" className="btn btn-primary btn-block" disabled={!consent}>
                Отправить вопрос <span className="arrow">→</span>
              </button>

              {sent && (
                <p className="form-success">
                  Мы открыли письмо в вашей почтовой программе. Не присылайте полные данные
                  паспорта и карты.
                </p>
              )}

              <p className="hint">Не присылайте полные данные паспорта и карты.</p>
            </form>

            <div className="help-note">
              <h3>Перед поездкой</h3>
              <p>
                Ваучер и чек — в личном кабинете. На посадку возьмите документ, указанный
                при бронировании.
              </p>
              <Link to="/account" className="link-arrow">
                Открыть кабинет <span className="arrow">→</span>
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
