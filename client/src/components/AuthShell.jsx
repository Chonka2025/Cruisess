import { Link } from 'react-router-dom';
import { Anchor, ShieldCheck, Ticket, Waves } from 'lucide-react';

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="auth-page">
      <div className="container auth-grid">
        <div className="auth-card">
          <span className="eyebrow"><Waves size={16} /> Личный кабинет</span>
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
        </div>

        <aside className="auth-visual">
          <div className="auth-visual-content">
            <h2>Путешествие начинается здесь</h2>
            <ul>
              <li><Ticket size={18} /> Электронные ваучеры сразу после оплаты</li>
              <li><Anchor size={18} /> Выбор каюты на интерактивной схеме палубы</li>
              <li><ShieldCheck size={18} /> Защита персональных данных по 152-ФЗ</li>
            </ul>
            <Link to="/cruises" className="button button-light">
              Смотреть круизы
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
