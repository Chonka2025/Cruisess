import { Link } from 'react-router-dom';
import { formatDateRange, formatMoney, nightsBetween, pluralNights } from '../utils/format.js';

export default function CruiseCard({ cruise }) {
  const nights = nightsBetween(cruise.departureDate, cruise.returnDate);
  const photo = cruise.ship.photoUrl || '/images/hero-volga.jpg';

  return (
    <article className="ccard">
      <Link to={`/cruises/${cruise.id}`} className="ccard-media" tabIndex={-1} aria-hidden="true">
        <img
          src={photo}
          alt={cruise.ship.name}
          loading="lazy"
          onError={(event) => {
            event.currentTarget.src = '/images/hero-volga.jpg';
          }}
        />
      </Link>

      <div className="ccard-body">
        <span className="ccard-meta">
          {cruise.ship.name} · {cruise.ship.shipClass} · {nights} {pluralNights(nights)}
        </span>
        <h3>
          <Link to={`/cruises/${cruise.id}`}>{cruise.route.name}</Link>
        </h3>
        <p className="ccard-route">
          {cruise.route.origin} <span aria-hidden="true">→</span> {cruise.route.destination}
        </p>
        <p className="ccard-dates">{formatDateRange(cruise.departureDate, cruise.returnDate)}</p>
        <p className="ccard-price">
          <span>от {formatMoney(cruise.minPrice)}</span>
          <small>за человека · все сборы включены</small>
        </p>
      </div>

      <div className="ccard-side">
        <span className="chip chip-green">{cruise.seatsLeft} мест свободно</span>
        <Link to={`/cruises/${cruise.id}`} className="btn btn-outline">
          Смотреть маршрут <span className="arrow">→</span>
        </Link>
      </div>
    </article>
  );
}
