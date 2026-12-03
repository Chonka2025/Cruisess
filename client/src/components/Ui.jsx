import { AlertCircle, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { cruiseStatus, orderStatus } from '../utils/format.js';

export function Spinner({ size = 22 }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />;
}

export function Loading({ label = 'Загружаем данные…' }) {
  return (
    <div className="state-box">
      <Spinner />
      <p>{label}</p>
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  const message = error?.message || 'Не удалось загрузить данные';
  return (
    <div className="state-box state-error">
      <AlertCircle size={22} />
      <p>{message}</p>
      {error?.details?.length > 0 && (
        <ul className="error-details">
          {error.details.map((detail) => (
            <li key={`${detail.field}-${detail.message}`}>{detail.message}</li>
          ))}
        </ul>
      )}
      {onRetry && (
        <button type="button" className="btn btn-outline btn-sm" onClick={onRetry}>
          Повторить
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }) {
  return (
    <div className="state-box state-empty">
      {icon}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Chip({ tone = 'neutral', children, className = '' }) {
  return <span className={`chip chip-${tone} ${className}`.trim()}>{children}</span>;
}

export function Pagination({ page, pages, onChange }) {
  if (!pages || pages <= 1) return null;
  const items = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(pages, start + 4);
  for (let index = start; index <= end; index += 1) items.push(index);

  return (
    <nav className="pagination" aria-label="Постраничная навигация">
      <button
        type="button"
        className="page-button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        aria-label="Предыдущая страница"
      >
        <ChevronLeft size={16} />
      </button>
      {start > 1 && <span className="page-dots">…</span>}
      {items.map((item) => (
        <button
          key={item}
          type="button"
          className={`page-button ${item === page ? 'active' : ''}`}
          onClick={() => onChange(item)}
        >
          {item}
        </button>
      ))}
      {end < pages && <span className="page-dots">…</span>}
      <button
        type="button"
        className="page-button"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
        aria-label="Следующая страница"
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}

const TONE_BY_STATUS = {
  success: 'green',
  warning: 'amber',
  info: 'info',
  muted: 'neutral',
  danger: 'red'
};

export function StatusBadge({ status, kind = 'order' }) {
  const info = kind === 'cruise' ? { label: cruiseStatus(status), tone: 'info' } : orderStatus(status);
  return <Chip tone={TONE_BY_STATUS[info.tone] || 'neutral'}>{info.label}</Chip>;
}

export function Stars({ rating, size = 14 }) {
  return (
    <span className="stars" aria-label={`Оценка ${rating} из 5`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          size={size}
          className={value <= rating ? 'star filled' : 'star'}
          fill={value <= rating ? 'currentColor' : 'none'}
        />
      ))}
    </span>
  );
}

export function SectionHead({ eyebrow, title, lead, action, children }) {
  return (
    <div className="sec-head">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        {title && <h2>{title}</h2>}
        {lead && <p className="lead">{lead}</p>}
        {children}
      </div>
      {action && <div className="sec-head-action">{action}</div>}
    </div>
  );
}
