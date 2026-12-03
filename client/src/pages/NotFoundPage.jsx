import { Link } from 'react-router-dom';
import { Compass, Home, Search } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="page notfound-page">
      <div className="container narrow">
        <div className="notfound-card">
          <span className="notfound-code">404</span>
          <Compass size={54} />
          <h1>Страница ушла в плавание</h1>
          <p className="muted">
            Такой страницы нет или она была перемещена. Вернитесь на главную
            или подберите круиз в каталоге.
          </p>
          <div className="button-row">
            <Link to="/" className="button button-primary">
              <Home size={17} /> На главную
            </Link>
            <Link to="/cruises" className="button button-secondary">
              <Search size={17} /> Найти круиз
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
