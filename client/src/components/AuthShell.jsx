import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, ShieldCheck } from 'lucide-react';
import { WaveMark } from './Layout.jsx';

export default function AuthShell({
  kicker = 'Личный кабинет',
  title,
  subtitle,
  children,
  footer,
  aside,
  standalone = false
}) {
  return (
    <div className={`auth-page${standalone ? ' auth-page-standalone' : ''}`}>
      <div className="shell auth-grid">
        <section className="auth-card">
          <span className="eyebrow">{kicker}</span>
          <h1>{title}</h1>
          {subtitle && <p className="lead">{subtitle}</p>}
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
          <p className="auth-safe">
            <ShieldCheck size={15} /> Данные передаются по защищённому соединению и
            обрабатываются по 152-ФЗ.
          </p>
        </section>

        <aside className="auth-visual">
          {aside || (
            <>
              <div className="auth-visual-top">
                <WaveMark size={30} />
                <span>Тихий ход</span>
              </div>

              <div className="auth-visual-copy">
                <h2>Путешествие начинается здесь</h2>
                <p>
                  В аккаунте — поездки, электронные ваучеры и документы. Без звонков
                  и бумажных билетов.
                </p>
              </div>

              <div className="auth-sample">
                <span className="kicker">Ваш выбор сохранён</span>
                <strong>Ока: города и тихие берега</strong>
                <p>12–17 июня · каюта 203 · 66 600 ₽ за двоих</p>
                <ul>
                  <li><Check size={14} /> Электронный ваучер сразу после оплаты</li>
                  <li><Check size={14} /> Выбор каюты на схеме палубы</li>
                  <li><Check size={14} /> Расчёт возврата в кабинете</li>
                </ul>
              </div>

              <a href="mailto:help@tihiyhod.ru" className="auth-visual-link">
                Помощь: help@tihiyhod.ru <ArrowUpRight size={14} />
              </a>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
