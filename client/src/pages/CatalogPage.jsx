import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import { api } from '../api/client.js';
import CruiseCard from '../components/CruiseCard.jsx';
import { EmptyState, ErrorBox, Loading, Pagination } from '../components/Ui.jsx';
import { pluralRu } from '../utils/format.js';

const PRICES = [
  ['', 'Любой'],
  ['40000', 'До 40 000 ₽'],
  ['60000', 'До 60 000 ₽'],
  ['90000', 'До 90 000 ₽'],
  ['150000', 'До 150 000 ₽']
];

const DURATIONS = [
  ['', 'Любая'],
  ['3-5', '3–5 дней'],
  ['6-8', '6–8 дней'],
  ['9-30', '9 дней и больше']
];

export default function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const queryString = searchParams.toString();
  const cruises = useQuery({
    queryKey: ['cruises', queryString],
    queryFn: () => api.publicGet(`/cruises?${queryString}`)
  });

  const applyFilters = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams();

    for (const key of ['dateFrom', 'dateTo', 'maxPrice', 'shipClass', 'river', 'sort']) {
      const value = form.get(key);
      if (value) next.set(key, value);
    }

    const duration = form.get('duration');
    if (duration) {
      const [min, max] = duration.split('-');
      next.set('durationMin', min);
      next.set('durationMax', max);
    }

    next.set('page', '1');
    setSearchParams(next);
    setFiltersOpen(false);
  };

  const changeSort = (event) => {
    const next = new URLSearchParams(searchParams);
    next.set('sort', event.target.value);
    next.set('page', '1');
    setSearchParams(next);
  };

  const changePage = (page) => {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(page));
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const reset = () => {
    setSearchParams({});
    setFiltersOpen(false);
  };

  const durationValue = (() => {
    const min = searchParams.get('durationMin');
    const max = searchParams.get('durationMax');
    if (!min || !max) return '';
    return `${min}-${max}`;
  })();

  const total = cruises.data?.total;

  return (
    <div className="page catalog-page">
      <div className="shell">
        <header className="page-head">
          <span className="eyebrow">Выбор путешествия</span>
          <h1>Куда поведёт река?</h1>
          <p className="lead narrow">
            Волга и Ока, знакомые города и новые берега. Цена включает каюту и обязательный
            портовый сбор — без навязанных услуг.
          </p>
        </header>

        <div className="catalog-layout">
          <aside className={`filters-panel ${filtersOpen ? 'is-open' : ''}`}>
            <form key={queryString} onSubmit={applyFilters}>
              <div className="filters-head">
                <strong>Фильтры</strong>
                <button type="button" className="link-reset" onClick={reset}>
                  Сбросить
                </button>
              </div>

              <label className="fld">
                <span>Дата с</span>
                <input name="dateFrom" type="date" defaultValue={searchParams.get('dateFrom') || ''} />
              </label>
              <label className="fld">
                <span>Дата по</span>
                <input name="dateTo" type="date" defaultValue={searchParams.get('dateTo') || ''} />
              </label>

              <label className="fld">
                <span>Бюджет на человека</span>
                <select name="maxPrice" defaultValue={searchParams.get('maxPrice') || ''}>
                  {PRICES.map(([value, label]) => (
                    <option key={value || 'any'} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="fld">
                <span>Класс теплохода</span>
                <select name="shipClass" defaultValue={searchParams.get('shipClass') || ''}>
                  <option value="">Все классы</option>
                  <option value="3*">3*</option>
                  <option value="4*">4*</option>
                  <option value="5*">5*</option>
                </select>
              </label>

              <label className="fld">
                <span>Регион</span>
                <select name="river" defaultValue={searchParams.get('river') || ''}>
                  <option value="">Волга и Ока</option>
                  <option value="Волга">Волга</option>
                  <option value="Ока">Ока</option>
                </select>
              </label>

              <label className="fld">
                <span>Длительность</span>
                <select name="duration" defaultValue={durationValue}>
                  {DURATIONS.map(([value, label]) => (
                    <option key={value || 'any'} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <button type="submit" className="btn btn-primary btn-block">
                {total ? `Показать ${total} ${pluralRu(total, ['круиз', 'круиза', 'круизов'])}` : 'Показать круизы'}
              </button>

              <p className="filters-note">
                Бюджет — за место при двухместном размещении, с портовым сбором.
              </p>

              <button
                type="button"
                className="filters-toggle"
                onClick={() => setFiltersOpen((value) => !value)}
              >
                {filtersOpen ? 'Свернуть фильтры' : 'Фильтры'}
              </button>
            </form>
          </aside>

          <section className="catalog-results">
            <div className="results-head">
              <span>
                {cruises.data
                  ? `Найдено ${cruises.data.total} ${pluralRu(cruises.data.total, ['круиз', 'круиза', 'круизов'])}`
                  : 'Подбираем рейсы'}
              </span>
              <label className="sort-select">
                <span>По дате отправления</span>
                <select value={searchParams.get('sort') || 'date_asc'} onChange={changeSort}>
                  <option value="date_asc">по дате</option>
                  <option value="price_asc">сначала дешевле</option>
                  <option value="price_desc">сначала дороже</option>
                  <option value="duration_asc">по длительности</option>
                </select>
              </label>
            </div>

            {cruises.isLoading && <Loading label="Ищем круизы…" />}
            {cruises.isError && <ErrorBox error={cruises.error} onRetry={() => cruises.refetch()} />}

            {cruises.data && cruises.data.items.length === 0 && (
              <EmptyState
                icon={<RotateCcw size={26} />}
                title="Ничего не нашлось"
                text="Попробуйте изменить даты, бюджет или реку."
                action={
                  <button type="button" className="btn btn-outline" onClick={reset}>
                    Сбросить фильтры
                  </button>
                }
              />
            )}

            {cruises.data && cruises.data.items.length > 0 && (
              <>
                <div className="ccards">
                  {cruises.data.items.map((cruise) => (
                    <CruiseCard key={cruise.id} cruise={cruise} />
                  ))}
                </div>
                <Pagination
                  page={cruises.data.page}
                  pages={cruises.data.pages}
                  onChange={changePage}
                />
                <p className="results-note">
                  Вы видите все отправления по выбранным фильтрам. Питание, экскурсии и другие
                  услуги можно добавить отдельно.
                </p>
              </>
            )}
          </section>
        </div>

        <div className="band-cta">
          <div>
            <h2>Не знаете, с чего начать?</h2>
            <p>Рассказываем о палубах, каютах и жизни на борту — без звонков.</p>
          </div>
          <Link to="/help" className="btn btn-outline">
            Открыть помощь <span className="arrow">↗</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
