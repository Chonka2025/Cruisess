import { Link } from 'react-router-dom';
import { CalendarDays, Clock3, MapPin, Users } from 'lucide-react';
import { formatDateRange, formatMoney, pluralDays, pluralNights } from '../utils/format.js';

const FALLBACK = '/images/hero-volga.jpg';

export default function CruiseCard({ cruise }) {
  const nights = Math.max(0, cruise.durationDays - 1);

  return (
    <article className="cruise-card">
      <Link to={`/cruises/${cruise.id}`} className="cruise-card-media">
        <img
          src={cruise.ship.photoUrl || FALLBACK}
          alt={`Теплоход «${cruise.ship.name}»`}
          loading="lazy"
          onError={(event) => {
            if (event.currentTarget.src.endsWith(FALLBACK)) return;
            event.currentTarget.src = FALLBACK;
          }}
        />
        <span className="media-tag">{cruise.route.river}</span>
        {cruise.seatsLeft !== null && cruise.seatsLeft <= 12 && (
          <span className="media-tag media-tag-warn">
            Осталось {cruise.seatsLeft} мест
          </span>
        )}
      </Link>

      <div className="cruise-card-body">
        <div className="cruise-card-top">
          <span className="cruise-card-ship">
            {cruise.ship.name} · {cruise.ship.shipClass}
          </span>
          <span className="cruise-card-duration">
            {nights} {pluralNights(nights)}
          </span>
        </div>

        <h3>
          <Link to={`/cruises/${cruise.id}`}>{cruise.route.name}</Link>
        </h3>

        <div className="cruise-meta">
          <span>
            <CalendarDays size={15} />
            {formatDateRange(cruise.departureDate, cruise.returnDate)}
          </span>
          <span>
            <Clock3 size={15} />
            {cruise.durationDays} {pluralDays(cruise.durationDays)}
          </span>
          <span>
            <MapPin size={15} />
            {cruise.route.origin} → {cruise.route.destination}
          </span>
        </div>

        <div className="cruise-card-footer">
          <div className="price-block">
            <small>от</small>
            <strong>{formatMoney(cruise.minPrice)}</strong>
            <span>за каюту</span>
          </div>
          <div className="cruise-card-actions">
            <span className={`seats-left ${cruise.seatsLeft <= 12 ? 'low' : ''}`}>
              <Users size={14} /> {cruise.seatsLeft} мест
            </span>
            <Link to={`/cruises/${cruise.id}`} className="button button-primary button-sm">
              Подробнее
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
