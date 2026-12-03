import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  Check,
  Clock3,
  CreditCard,
  MapPin,
  ShieldCheck,
  Ship,
  Star,
  Tag,
  Users,
  X
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import CabinScheme from '../components/CabinScheme.jsx';
import PriceBreakdown from '../components/PriceBreakdown.jsx';
import RouteMap from '../components/RouteMap.jsx';
import { ErrorBox, Loading, Stars } from '../components/Ui.jsx';
import {
  SERVICE_CATEGORIES,
  categoryLabel,
  formatDateRange,
  formatMoney,
  pluralNights
} from '../utils/format.js';

const CATEGORY_ORDER = Object.keys(SERVICE_CATEGORIES);

export default function CruisePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [selectedCabin, setSelectedCabin] = useState(null);
  const [passengers, setPassengers] = useState(2);
  const [selectedServices, setSelectedServices] = useState({});
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [promoError, setPromoError] = useState('');
  const [bookingError, setBookingError] = useState('');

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
    }
  });

  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');

  if (detail.isLoading) return <Loading label="Загружаем круиз…" />;
  if (detail.isError) return <ErrorBox error={detail.error} onRetry={() => detail.refetch()} />;
  if (!cruise) return null;

  const nights = Math.max(0, cruise.durationDays - 1);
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

  const book = () => {
    setBookingError('');
    if (!selectedCabin) {
      setBookingError('Сначала выберите каюту на схеме палубы.');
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

  return (
    <>
      <section className="cruise-hero">
        <div
          className="cruise-hero-media"
          style={{
            backgroundImage: `linear-gradient(90deg, rgba(8, 30, 48, .9), rgba(8, 30, 48, .35)), url(${cruise.ship.photoUrl || '/images/hero-volga.jpg'})`
          }}
        />
        <div className="container cruise-hero-inner">
          <nav className="breadcrumbs">
            <Link to="/">Главная</Link> / <Link to="/cruises">Круизы</Link> /{' '}
            <span>{cruise.route.river}</span>
          </nav>
          <span className="eyebrow">{cruise.route.river} · {cruise.ship.shipClass}</span>
          <h1>{cruise.route.name}</h1>
          <div className="cruise-hero-meta">
            <span><Ship size={17} /> {cruise.ship.name}</span>
            <span><CalendarDays size={17} /> {formatDateRange(cruise.departureDate, cruise.returnDate)}</span>
            <span><Clock3 size={17} /> {nights} {pluralNights(nights)}</span>
            <span><Users size={17} /> {cruise.seatsLeft} свободных мест</span>
          </div>
        </div>
      </section>

      <div className="container cruise-layout">
        <div className="cruise-content">
          <section className="panel">
            <h2>О круизе</h2>
            <p className="lead">{cruise.ship.description}</p>
            <p className="muted">{cruise.route.river === 'Волга'
              ? 'Маршрут проходит по Волге с остановками в исторических городах. На борту — экскурсионная программа, питание и вечерние мероприятия.'
              : 'Маршрут проходит по Оке — более камерной реке с остановками в древних городах Рязанского княжества.'}</p>
            <div className="fact-grid">
              <div><span>Теплоход</span><strong>{cruise.ship.name}</strong></div>
              <div><span>Класс</span><strong>{cruise.ship.shipClass}</strong></div>
              <div><span>Отправление</span><strong>{cruise.route.origin}</strong></div>
              <div><span>Прибытие</span><strong>{cruise.route.destination}</strong></div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Маршрут и стоянки</h2>
              <span className="muted">{cruise.stops.length} точек маршрута</span>
            </div>
            <RouteMap stops={cruise.stops} />
            <ol className="stops-list">
              {cruise.stops.map((stop) => (
                <li key={`${stop.portId}-${stop.position}`}>
                  <span className="stop-dot">{stop.position}</span>
                  <div>
                    <strong>{stop.portName}</strong>
                    <span>{stop.city}</span>
                  </div>
                  <span className="stop-time">
                    {stop.stayHours > 0 ? `Стоянка ${stop.stayHours} ч` : 'Отправление'}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="panel" id="cabins">
            <div className="panel-head">
              <h2>Выбор каюты</h2>
              <label className="inline-field">
                Пассажиров:
                <select
                  value={passengers}
                  onChange={(event) => setPassengers(Number(event.target.value))}
                >
                  {Array.from(
                    { length: selectedCabin?.capacity || 2 },
                    (_, index) => index + 1
                  ).map((count) => (
                    <option key={count} value={count}>{count}</option>
                  ))}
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

          <section className="panel" id="services">
            <div className="panel-head">
              <h2>Дополнительные услуги</h2>
              <span className="muted">Можно подключить и отключить до оплаты</span>
            </div>
            {services.isLoading && <Loading label="Загружаем услуги…" />}
            {services.isError && <ErrorBox error={services.error} />}
            <div className="services-groups">
              {groupedServices.map((group) => (
                <div key={group.category} className="services-group">
                  <h3>{categoryLabel(group.category)}</h3>
                  <div className="services-list">
                    {group.items.map((service) => (
                      <label
                        key={service.id}
                        className={`service-option ${selectedServices[service.id] ? 'selected' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(selectedServices[service.id])}
                          onChange={() => toggleService(service.id)}
                        />
                        <span className="service-check">
                          {selectedServices[service.id] ? <Check size={13} /> : null}
                        </span>
                        <span className="service-copy">
                          <strong>{service.name}</strong>
                          <small>{service.description}</small>
                        </span>
                        <span className="service-price">
                          {formatMoney(service.price)}
                          <small>{service.chargeType === 'per_person' ? ' / чел.' : ' / заказ'}</small>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="panel" id="reviews">
            <div className="panel-head">
              <h2>Отзывы пассажиров</h2>
              {cruise.reviews.length > 0 && (
                <span className="rating-summary">
                  <Star size={16} fill="currentColor" />
                  {(cruise.reviews.reduce((sum, item) => sum + item.rating, 0) / cruise.reviews.length).toFixed(1)}
                  <span className="muted">/ 5</span>
                </span>
              )}
            </div>

            {cruise.reviews.length === 0 && <p className="muted">Пока нет отзывов об этом круизе.</p>}
            <div className="reviews-list">
              {cruise.reviews.map((item) => (
                <article key={item.id} className="review">
                  <div className="review-head">
                    <strong>{item.author}</strong>
                    <Stars rating={item.rating} />
                  </div>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>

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
                      <Star size={20} fill={value <= rating ? 'currentColor' : 'none'} />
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
                <button type="submit" className="button button-secondary" disabled={review.isPending}>
                  Отправить отзыв
                </button>
              </form>
            )}
          </section>
        </div>

        <aside className="booking-aside">
          <div className="booking-card">
            <div className="booking-head">
              <span>Стоимость</span>
              {selectedCabinData ? (
                <strong>Каюта {selectedCabinData.number}</strong>
              ) : (
                <strong>от {formatMoney(cruise.minPrice)}</strong>
              )}
            </div>

            {selectedCabinData && (
              <div className="selected-cabin">
                <BedDouble size={18} />
                <div>
                  <strong>{selectedCabinData.category}</strong>
                  <span>
                    {selectedCabinData.hasBalcony ? 'С балконом' : 'Без балкона'} · до {selectedCabinData.capacity} чел.
                  </span>
                </div>
              </div>
            )}

            <div className="booking-dates">
              <span>{cruise.route.origin}</span>
              <ArrowRight size={14} />
              <span>{cruise.route.destination}</span>
              <small>{formatDateRange(cruise.departureDate, cruise.returnDate)}</small>
            </div>

            {quote.isLoading && selectedCabin && <p className="muted">Считаем стоимость…</p>}
            {quote.isError && <p className="form-error">{quote.error.message}</p>}

            {quote.data?.quote ? (
              <PriceBreakdown totals={quote.data.quote} promoCode={appliedPromo} />
            ) : (
              <p className="muted booking-hint">
                Выберите каюту на схеме палубы, чтобы увидеть точную стоимость.
              </p>
            )}

            <div className="promo-box">
              <label>
                <Tag size={15} /> Промокод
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
                    className="button button-ghost button-sm"
                    onClick={() => {
                      setAppliedPromo('');
                      setPromoInput('');
                    }}
                  >
                    <X size={15} />
                  </button>
                ) : (
                  <button type="button" className="button button-secondary button-sm" onClick={applyPromo}>
                    ОК
                  </button>
                )}
              </div>
              {promoError && <p className="form-error">{promoError}</p>}
              {appliedPromo && !quote.isError && <p className="form-success">Промокод {appliedPromo} применён</p>}
            </div>

            {bookingError && <p className="form-error">{bookingError}</p>}

            <button
              type="button"
              className="button button-primary button-block button-lg"
              onClick={book}
              disabled={!selectedCabin || booking.isPending}
            >
              <CreditCard size={18} />
              {booking.isPending ? 'Оформляем…' : 'Забронировать'}
            </button>

            <div className="booking-note">
              <ShieldCheck size={15} />
              <span>Резерв действует 30 минут. Оплата — на следующем шаге.</span>
            </div>

            {quote.data?.quote?.promo && (
              <p className="muted small">
                Скидка {quote.data.quote.promo.value}
                {quote.data.quote.promo.discountType === 'percent' ? '%' : ' ₽'} от стоимости каюты
              </p>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
