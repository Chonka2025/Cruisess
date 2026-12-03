import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Check, MapPin, Star, Tag, X } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import CabinScheme from '../components/CabinScheme.jsx';
import PriceBreakdown from '../components/PriceBreakdown.jsx';
import RouteMap from '../components/RouteMap.jsx';
import { Chip, ErrorBox, Loading, Stars } from '../components/Ui.jsx';
import {
  SERVICE_CATEGORIES,
  categoryLabel,
  formatDate,
  formatDateRange,
  formatMoney,
  nightsBetween,
  pluralDays,
  pluralNights
} from '../utils/format.js';

const CATEGORY_ORDER = Object.keys(SERVICE_CATEGORIES);

function addDays(iso, days) {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export default function CruisePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const cabinsRef = useRef(null);

  const [selectedCabin, setSelectedCabin] = useState(null);
  const [passengers, setPassengers] = useState(2);
  const [selectedServices, setSelectedServices] = useState({});
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [promoError, setPromoError] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [showMap, setShowMap] = useState(false);
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');

  const detail = useQuery({
    queryKey: ['cruise', id],
    queryFn: () => api.publicGet(`/cruises/${id}`)
  });

  const services = useQuery({
    queryKey: ['services'],
    queryFn: () => api.publicGet('/services')
  });

  const cruise = detail.data?.cruise;
  const servicesList = services.data?.items ?? [];

  const servicePayload = useMemo(
    () =>
      Object.entries(selectedServices)
        .filter(([, checked]) => checked)
        .map(([serviceId]) => ({ serviceId: Number(serviceId), quantity: 1 })),
    [selectedServices]
  );

  const quotePayload = selectedCabin
    ? {
        cruiseId: Number(id),
        cabinId: selectedCabin.id,
        passengers,
        services: servicePayload,
        promoCode: appliedPromo || undefined
      }
    : null;

  const quote = useQuery({
    queryKey: ['quote', quotePayload],
    queryFn: () => api.publicPost('/orders/quote', quotePayload),
    enabled: Boolean(quotePayload),
    retry: false
  });

  const booking = useMutation({
    mutationFn: () => api.post('/orders', quotePayload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      navigate(`/orders/${data.order.id}`);
    },
    onError: (error) => setBookingError(error.message)
  });

  const review = useMutation({
    mutationFn: (payload) => api.post('/reviews', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cruise', id] });
      setReviewText('');
    }
  });

  if (detail.isLoading) return <Loading label="Загружаем круиз…" />;
  if (detail.isError) return <ErrorBox error={detail.error} onRetry={() => detail.refetch()} />;
  if (!cruise) return null;

  const nights = nightsBetween(cruise.departureDate, cruise.returnDate);
  const selectedCabinData = selectedCabin
    ? cruise.decks.flatMap((deck) => deck.cabins).find((cabin) => cabin.id === selectedCabin.id)
    : null;

  const chooseCabin = (cabin) => {
    setSelectedCabin(cabin);
    setBookingError('');
    if (passengers > cabin.capacity) setPassengers(cabin.capacity);
  };

  const toggleService = (serviceId) => {
    setSelectedServices((current) => ({ ...current, [serviceId]: !current[serviceId] }));
  };

  const applyPromo = () => {
    setPromoError('');
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo('');
      return;
    }
    setAppliedPromo(code);
  };

  const scrollToCabins = () => {
    cabinsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const book = () => {
    setBookingError('');
    if (!selectedCabin) {
      scrollToCabins();
      return;
    }
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/cruises/${id}`)}`);
      return;
    }
    booking.mutate();
  };

  const submitReview = (event) => {
    event.preventDefault();
    review.mutate({ cruiseId: Number(id), rating, text: reviewText });
  };

  const groupedServices = CATEGORY_ORDER.map((category) => ({
    category,
    items: servicesList.filter((service) => service.category === category)
  })).filter((group) => group.items.length > 0);

  const totals = quote.data?.quote;
  const perPerson = selectedCabinData
    ? Math.round(selectedCabinData.price / Math.max(1, passengers))
    : cruise.minPrice;

  return (
    <div className="page cruise-page">
      <div className="shell">
        <nav className="crumbs">
          <Link to="/cruises">Круизы</Link>
          <span>/</span>
          <span>{cruise.route.name}</span>
        </nav>

        <div className="cruise-head">
          <div>
            <h1>{cruise.route.name}</h1>
            <p className="cruise-sub">
              {formatDateRange(cruise.departureDate, cruise.returnDate)} · {nights}{' '}
              {pluralNights(nights)} · теплоход «{cruise.ship.name}» · {cruise.ship.shipClass}
            </p>
          </div>
          <Chip tone="green">{cruise.seatsLeft} мест свободно</Chip>
        </div>

        <div className="cruise-layout">
          <div className="cruise-main">
            <div className="cruise-photo">
              <img
                src={cruise.ship.photoUrl || '/images/hero-volga.jpg'}
                alt={cruise.ship.name}
                onError={(event) => {
                  event.currentTarget.src = '/images/hero-volga.jpg';
                }}
              />
            </div>

            <div className="cruise-facts">
              <span>{cruise.stops.length} городов</span>
              <span>{nights + 1} {pluralDays(nights + 1)} на реке</span>
              <span>{passengers} взрослых в каюте</span>
              <span>Без обязательного питания</span>
            </div>

            <section className="block">
              <div className="block-head">
                <h2>От города к городу</h2>
                <span className="hint">Схема — не в масштабе</span>
              </div>

              <div className="river-scheme">
                <svg viewBox="0 0 900 260" role="img" aria-label="Схема маршрута" preserveAspectRatio="none">
                  <path
                    d="M0 90 C 120 90, 120 190, 240 190 S 360 70, 480 70 S 600 190, 720 190 S 840 90, 900 90 L900 260 L0 260 Z"
                    fill="#E7EFF3"
                  />
                  <path
                    d="M0 90 C 120 90, 120 190, 240 190 S 360 70, 480 70 S 600 190, 720 190 S 840 90, 900 90"
                    fill="none"
                    stroke="#17323C"
                    strokeWidth="1.6"
                    strokeDasharray="5 6"
                  />
                </svg>

                <div className="river-stops">
                  {cruise.stops.map((stop) => (
                    <div key={`${stop.portId}-${stop.position}`} className="river-stop">
                      <span className="river-dot">{stop.position}</span>
                      <strong>{stop.city || stop.portName}</strong>
                      <small>
                        {stop.stayHours > 0 ? `${stop.stayHours} ч` : stop.position === 1 ? 'Отправление' : 'Прибытие'}
                      </small>
                    </div>
                  ))}
                </div>
              </div>

              <div className="stops-table">
                {cruise.stops.map((stop) => (
                  <div key={`row-${stop.portId}-${stop.position}`} className="stop-row">
                    <span className="stop-index">{String(stop.position).padStart(2, '0')}</span>
                    <div className="stop-city">
                      <strong>{stop.city || stop.portName}</strong>
                      <span>
                        {formatDate(addDays(cruise.departureDate, stop.position - 1))} · день{' '}
                        {stop.position}
                      </span>
                    </div>
                    <div className="stop-desc">
                      {stop.stayHours > 0
                        ? `${stop.stayHours} ч · стоянка и прогулка по городу`
                        : stop.position === 1
                          ? 'Отправление · посадка с 16:00'
                          : 'Прибытие'}
                    </div>
                  </div>
                ))}
              </div>

              <button type="button" className="link-arrow" onClick={() => setShowMap((value) => !value)}>
                {showMap ? 'Скрыть карту' : 'Показать на карте'} <ArrowUpRight size={14} />
              </button>
              {showMap && <RouteMap stops={cruise.stops} />}
            </section>

            <section className="block">
              <h2>Теплоход «{cruise.ship.name}»</h2>
              <p className="body-text">{cruise.ship.description}</p>
              <div className="chips-row">
                <Chip tone="green">До {cruise.ship.capacity || '—'} пассажиров</Chip>
                <Chip tone="green">Класс «{cruise.ship.shipClass}»</Chip>
                <Chip tone="green">Собственный санузел</Chip>
              </div>
            </section>

            <section className="block" ref={cabinsRef} id="cabins">
              <div className="block-head">
                <h2>Выбор каюты</h2>
                <label className="inline-field">
                  Пассажиров
                  <select
                    value={passengers}
                    onChange={(event) => setPassengers(Number(event.target.value))}
                  >
                    {Array.from({ length: selectedCabin?.capacity || 2 }, (_, index) => index + 1).map(
                      (count) => (
                        <option key={count} value={count}>
                          {count}
                        </option>
                      )
                    )}
                  </select>
                </label>
              </div>
              <CabinScheme
                decks={cruise.decks}
                selectedId={selectedCabin?.id}
                onSelect={chooseCabin}
                passengers={passengers}
              />
            </section>

            <section className="block" id="services">
              <div className="block-head">
                <h2>Дополнительные услуги</h2>
                <span className="hint">Можно подключить и отключить до оплаты</span>
              </div>
              {services.isLoading && <Loading label="Загружаем услуги…" />}
              {services.isError && <ErrorBox error={services.error} />}

              {groupedServices.map((group) => (
                <div key={group.category} className="service-group">
                  <h3>{categoryLabel(group.category)}</h3>
                  <div className="service-list">
                    {group.items.map((service) => {
                      const checked = Boolean(selectedServices[service.id]);
                      return (
                        <label key={service.id} className={`service-option ${checked ? 'selected' : ''}`}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleService(service.id)}
                          />
                          <span className="service-check">{checked ? <Check size={12} /> : null}</span>
                          <span className="service-copy">
                            <strong>{service.name}</strong>
                            <small>{service.description}</small>
                          </span>
                          <span className="service-price">
                            {formatMoney(service.price)}
                            <small>{service.chargeType === 'per_person' ? ' / чел.' : ' / заказ'}</small>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>

            <section className="block" id="reviews">
              <div className="block-head">
                <h2>Отзывы пассажиров</h2>
                {cruise.reviews.length > 0 && (
                  <span className="rating-summary">
                    <Star size={15} fill="currentColor" />
                    {(
                      cruise.reviews.reduce((sum, item) => sum + item.rating, 0) /
                      cruise.reviews.length
                    ).toFixed(1)}
                    <span className="muted">/ 5</span>
                  </span>
                )}
              </div>

              {cruise.reviews.length === 0 && (
                <p className="muted">Пока нет отзывов об этом круизе.</p>
              )}

              {cruise.reviews.map((item) => (
                <article key={item.id} className="review">
                  <div className="review-head">
                    <strong>{item.author}</strong>
                    <Stars rating={item.rating} />
                  </div>
                  <p>{item.text}</p>
                </article>
              ))}

              {user && (
                <form className="review-form" onSubmit={submitReview}>
                  <h3>Оставить отзыв</h3>
                  <p className="muted">Отзыв доступен пассажирам, оплатившим этот круиз.</p>
                  <div className="rating-input">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        className={value <= rating ? 'active' : ''}
                        onClick={() => setRating(value)}
                        aria-label={`Оценка ${value}`}
                      >
                        <Star size={18} fill={value <= rating ? 'currentColor' : 'none'} />
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={reviewText}
                    onChange={(event) => setReviewText(event.target.value)}
                    rows={4}
                    placeholder="Расскажите о каюте, питании и экскурсиях…"
                    minLength={10}
                    maxLength={2000}
                    required
                  />
                  {review.isError && <p className="form-error">{review.error.message}</p>}
                  {review.isSuccess && <p className="form-success">Спасибо! Отзыв опубликован.</p>}
                  <button type="submit" className="btn btn-outline" disabled={review.isPending}>
                    Отправить отзыв
                  </button>
                </form>
              )}
            </section>
          </div>

          <aside className="cruise-aside">
            <div className="price-summary">
              <span className="price-kicker">Каюта + портовый сбор</span>
              <p className="price-big">
                от {formatMoney(perPerson)} <small>/ чел.</small>
              </p>
              <p className="price-note">
                {selectedCabinData
                  ? `Каюта ${selectedCabinData.number} · ${formatMoney(selectedCabinData.price)} за ${passengers} чел.`
                  : `${formatMoney((cruise.minPrice || 0) * 2)} за двоих без дополнительных услуг.`}
              </p>
            </div>

            <div className="booking-card">
              <h3>Ваше путешествие</h3>
              <p className="booking-line">{formatDateRange(cruise.departureDate, cruise.returnDate)} · {nights} {pluralNights(nights)}</p>
              <p className="booking-line muted">
                «{cruise.ship.name}» · {selectedCabinData ? `каюта ${selectedCabinData.number}` : 'каюта не выбрана'} · {passengers} взрослых
              </p>

              {quote.isLoading && selectedCabin && <p className="muted">Считаем стоимость…</p>}
              {quote.isError && <p className="form-error">{quote.error.message}</p>}

              {totals ? (
                <PriceBreakdown totals={totals} promoCode={appliedPromo} />
              ) : (
                <div className="estimate">
                  <div className="estimate-row">
                    <span>Каюта · {passengers} взрослых</span>
                    <span>{formatMoney(selectedCabinData ? selectedCabinData.price : (cruise.minPrice || 0) * 2)}</span>
                  </div>
                  <div className="estimate-row">
                    <span>Портовый сбор · {passengers} × {formatMoney(cruise.portFeePerPerson)}</span>
                    <span>{formatMoney(cruise.portFeePerPerson * passengers)}</span>
                  </div>
                  <div className="estimate-total">
                    <span>К оплате</span>
                    <strong>
                      {formatMoney(
                        (selectedCabinData ? selectedCabinData.price : (cruise.minPrice || 0) * 2) +
                          cruise.portFeePerPerson * passengers
                      )}
                    </strong>
                  </div>
                </div>
              )}

              <div className="promo-box">
                <label>
                  <Tag size={14} /> Промокод
                </label>
                <div className="promo-row">
                  <input
                    value={promoInput}
                    onChange={(event) => setPromoInput(event.target.value)}
                    placeholder="RIVER10"
                  />
                  {appliedPromo ? (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setAppliedPromo('');
                        setPromoInput('');
                      }}
                    >
                      <X size={14} />
                    </button>
                  ) : (
                    <button type="button" className="btn btn-outline btn-sm" onClick={applyPromo}>
                      ОК
                    </button>
                  )}
                </div>
                {promoError && <p className="form-error">{promoError}</p>}
                {appliedPromo && !quote.isError && (
                  <p className="form-success">Промокод {appliedPromo} применён</p>
                )}
              </div>

              {bookingError && <p className="form-error">{bookingError}</p>}

              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={book}
                disabled={booking.isPending}
              >
                {selectedCabin
                  ? booking.isPending
                    ? 'Оформляем…'
                    : 'Забронировать'
                  : 'Выбрать каюту и услуги'}
                <span className="arrow">→</span>
              </button>

              <p className="booking-note">Без обязательных пакетов и звонков.</p>
              <p className="booking-example">
                Пример расчёта: каюта, питание, Wi-Fi и экскурсии для двоих. Все услуги можно
                убрать на следующем шаге.
              </p>
            </div>

            <div className="aside-note">
              <h4>Что такое экскурсионный сбор?</h4>
              <p>
                Экскурсии — работа гида и программа. Отдельный сбор 200 ₽ за человека —
                разрешения на посещение объектов за весь маршрут, не услуги гида. Начисляется
                один раз, только при выборе экскурсий.
              </p>
              <p>
                Портовый сбор обязателен и уже включён в цену от {formatMoney(cruise.minPrice)}.
                Сервисный сбор всегда 0 ₽.
              </p>
            </div>

            <div className="aside-note">
              <h4>Перед поездкой</h4>
              <p>
                Посадка: {cruise.route.origin}. Точный причал будет в ваучере. Нужны паспорт
                и электронный ваучер. Возврат — по условиям оферты до подтверждения оплаты.
              </p>
              <button type="button" className="btn btn-outline btn-sm">
                Условия отмены <ArrowUpRight size={14} />
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
