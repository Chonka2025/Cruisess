import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Bell, ChevronDown, LogOut, Menu, Ship, UserRound, X } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { initials } from '../utils/format.js';

const NAV = [
  { to: '/', label: 'Главная', end: true },
  { to: '/cruises', label: 'Круизы' },
  { to: '/schedule', label: 'Расписание' },
  { to: '/account', label: 'Личный кабинет' },
  { to: '/help', label: 'Помощь' },
  { to: '/about', label: 'О проекте' }
];

export function WaveMark({ size = 34 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 34 34"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M3 10.2c2.3 0 2.3 2.4 4.6 2.4s2.4-2.4 4.7-2.4 2.3 2.4 4.6 2.4 2.4-2.4 4.7-2.4 2.3 2.4 4.6 2.4 2.4-2.4 4.7-2.4" />
      <path d="M3 16.9c2.3 0 2.3 2.4 4.6 2.4s2.4-2.4 4.7-2.4 2.3 2.4 4.6 2.4 2.4-2.4 4.7-2.4 2.3 2.4 4.6 2.4 2.4-2.4 4.7-2.4" />
      <path d="M3 23.6c2.3 0 2.3 2.4 4.6 2.4s2.4-2.4 4.7-2.4 2.3 2.4 4.6 2.4 2.4-2.4 4.7-2.4 2.3 2.4 4.6 2.4 2.4-2.4 4.7-2.4" />
    </svg>
  );
}

function Logo({ compact = false }) {
  return (
    <Link to="/" className="brand" aria-label="Речные круизы — на главную">
      <span className="brand-mark">
        <WaveMark size={compact ? 30 : 36} />
      </span>
      <span className="brand-text">
        <span className="brand-name">Речные круизы</span>
        <span className="brand-sub">Речные путешествия · Киров</span>
      </span>
    </Link>
  );
}

function Header() {
  const { user, isOperator, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  const { data: notifications } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications'),
    enabled: Boolean(user),
    retry: false
  });

  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Logo />

        <nav className={`main-nav ${open ? 'is-open' : ''}`} aria-label="Основная навигация">
          {NAV.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.end}
              className={({ isActive }) => (isActive ? 'active' : '')}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </NavLink>
          ))}
          {isOperator && (
            <NavLink to="/operator" className={({ isActive }) => (isActive ? 'active' : '')}>
              Оператору
            </NavLink>
          )}
        </nav>

        <div className="header-actions">
          {user ? (
            <>
              <Link to="/account?tab=notifications" className="icon-button" title="Уведомления">
                <Bell size={18} />
                {notifications?.unread > 0 && <span className="dot">{notifications.unread}</span>}
              </Link>
              <div className="user-menu">
                <button
                  type="button"
                  className="user-button"
                  onClick={() => setMenuOpen((value) => !value)}
                >
                  <span className="avatar">{initials(user.fullName)}</span>
                  <ChevronDown size={14} />
                </button>
                {menuOpen && (
                  <div className="dropdown">
                    <div className="dropdown-head">
                      <strong>{user.fullName}</strong>
                      <span>{user.email}</span>
                    </div>
                    {isOperator && (
                      <Link to="/operator" onClick={() => setMenuOpen(false)}>
                        <Ship size={16} /> Кабинет оператора
                      </Link>
                    )}
                    <Link to="/account" onClick={() => setMenuOpen(false)}>
                      <UserRound size={16} /> Личный кабинет
                    </Link>
                    <button type="button" onClick={logout}>
                      <LogOut size={16} /> Выйти
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <Link to="/login" className="text-link">
              Войти
            </Link>
          )}
          <button
            type="button"
            className="icon-button mobile-toggle"
            onClick={() => setOpen((value) => !value)}
            aria-label="Меню"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="footer-top">
          <div className="footer-brand">
            <span className="footer-name">Речные круизы</span>
            <p>Из Кирова — к большим рекам России.</p>
          </div>
          <Link to="/charter" className="footer-link">
            Аренда теплохода <ArrowUpRight size={14} />
          </Link>
          <a href="mailto:help@yandex.ru" className="footer-link">
            Написать в поддержку <ArrowUpRight size={14} />
          </a>
          <span className="footer-contact">Киров · help@yandex.ru</span>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} «Речные круизы»</span>
          <div className="footer-legal">
            <span>Оферта</span>
            <span>Конфиденциальность</span>
            <span>Правила перевозки</span>
          </div>
          <span>Все цены в рублях</span>
        </div>
      </div>
    </footer>
  );
}

export default function Layout() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <Header />
      <main className="site-main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
