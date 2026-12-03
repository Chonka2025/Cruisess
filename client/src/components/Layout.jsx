import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  ChevronDown,
  LifeBuoy,
  LogOut,
  Menu,
  Ship,
  UserRound,
  Waves,
  X
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { initials } from '../utils/format.js';

const NAV = [
  { to: '/', label: 'Главная', end: true },
  { to: '/cruises', label: 'Круизы' },
  { to: '/cruises?sort=date_asc', label: 'Расписание' },
  { to: '/account', label: 'Личный кабинет' },
  { to: '/help', label: 'Помощь' },
  { to: '/about', label: 'О проекте' }
];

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
      <div className="container header-inner">
        <Link to="/" className="logo" aria-label="Речные круизы — на главную">
          <span className="logo-mark">
            <Waves size={22} />
          </span>
          <span className="logo-text">
            <strong>Речные круизы</strong>
            <small>Волга и Ока</small>
          </span>
        </Link>

        <nav className={`main-nav ${open ? 'is-open' : ''}`}>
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
              Панель оператора
            </NavLink>
          )}
        </nav>

        <div className="header-actions">
          {user ? (
            <>
              <Link to="/account?tab=notifications" className="icon-button" title="Уведомления">
                <Bell size={20} />
                {notifications?.unread > 0 && (
                  <span className="badge-dot">{notifications.unread}</span>
                )}
              </Link>
              <div className="user-menu">
                <button
                  type="button"
                  className="user-button"
                  onClick={() => setMenuOpen((value) => !value)}
                >
                  <span className="avatar">{initials(user.fullName)}</span>
                  <span className="user-name">{user.fullName.split(' ').slice(0, 2).join(' ')}</span>
                  <ChevronDown size={16} />
                </button>
                {menuOpen && (
                  <div className="dropdown">
                    {isOperator && (
                      <Link to="/operator" onClick={() => setMenuOpen(false)}>
                        <Ship size={16} /> Панель оператора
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
            <>
              <Link to="/login" className="button button-ghost button-sm">
                Войти
              </Link>
              <Link to="/register" className="button button-primary button-sm">
                Регистрация
              </Link>
            </>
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
      <div className="container footer-grid">
        <div>
          <div className="footer-logo">
            <Waves size={22} /> Речные круизы
          </div>
          <p>
            Информационная система подбора, бронирования и сопровождения речных
            круизов по Волге и Оке.
          </p>
        </div>
        <div>
          <h4>Путешественникам</h4>
          <Link to="/cruises">Каталог круизов</Link>
          <Link to="/account">Личный кабинет</Link>
          <Link to="/help">Помощь и возврат</Link>
        </div>
        <div>
          <h4>Контакты</h4>
          <span>+7 (800) 000-00-00</span>
          <span>info@river-cruises.ru</span>
          <span>Москва, Московский речной порт</span>
        </div>
        <div>
          <h4>Документы</h4>
          <Link to="/about">О проекте</Link>
          <span>Политика обработки ПДн</span>
          <span>Правила перевозки</span>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} ИС «Речные круизы». Учебный проект.</span>
        <span className="footer-help">
          <LifeBuoy size={14} /> Поддержка 24/7
        </span>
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
