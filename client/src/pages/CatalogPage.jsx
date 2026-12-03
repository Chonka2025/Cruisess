import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Filter, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { api } from '../api/client.js';
import CruiseCard from '../components/CruiseCard.jsx';
import { EmptyState, ErrorBox, Loading, Pagination } from '../components/Ui.jsx';

const PRICES = [
  ['', 'Любая'],
  ['40000', 'до 40 000 ₽'],
  ['60000', 'до 60 000 ₽'],
  ['90000', 'до 90 000 ₽'],
  ['150000', 'до 150 000 ₽']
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

    for (const key of ['dateFrom', 'dateTo', 'maxPrice', 'shipClass', 'river', 'q', 'sort']) {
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

  return (
    <div className="page catalog-page">
      <div className="container">
        <div className="page-head">
          <div>
            <span className="eyebrow">Каталог</span>
            <h1>Круизы по Волге и Оке</h1>
            <p className="muted">
              {cruises.data ? `Найдено ${cruises.data.total} круизов` : 'Подбираем подходящие рейсы'}
            </p>
          </div>
          <div className="catalog-toolbar">
            <button
              type="button"
              className="button button-secondary filters-toggle"
              onClick={() => setFiltersOpen((value) => !value)}
            >
              <SlidersHorizontal size={17} /> Фильтры
            </button>
            <label className="sort-select">
              Сортировка:
              <select value={searchParams.get('sort') || 'date_asc'} onChange={changeSort}>
                <option value="date_asc">по дате</option>
                <option value="price_asc">сначала дешевле</option>
                <option value="price_desc">сначала дороже</option>
                <option value="duration_asc">по длительности</option>
              </select>
            </label>
          </div>
        </div>

        <div className="catalog-layout">
          <aside className={`filters-panel ${filtersOpen ? 'is-open' : ''}`}>
            <form key={queryString} onSubmit={applyFilters}>
              <div className="filters-title">
                <Filter size={18} /> Подбор круиза
              </div>

              <label className="field">
                <span>Поиск по названию</span>
                <input
                  name="q"
                  type="search"
                  placeholder="Волга, Казань, теплоход…"
                  defaultValue={searchParams.get('q') || ''}
                />
              </label>

              <div className="field-row">
                <label className="field">
                  <span>Дата с</span>
                  <input name="dateFrom" type="date" defaultValue={searchParams.get('dateFrom') || ''} />
                </label>
                <label className="field">
                  <span>Дата по</span>
                  <input name="dateTo" type="date" defaultValue={searchParams.get('dateTo') || ''} />
                </label>
              </div>

              <label className="field">
                <span>Река</span>
                <select name="river" defaultValue={searchParams.get('river') || ''}>
                  <option value="">Любая</option>
                  <option value="Волга">Волга</option>
                  <option value="Ока">Ока</option>
                </select>
              </label>

              <label className="field">
                <span>Класс теплохода</span>
                <select name="shipClass" defaultValue={searchParams.get('shipClass') || ''}>
                  <option value="">Любой</option>
                  <option value="3*">3*</option>
                  <option value="4*">4*</option>
                  <option value="5*">5*</option>
                </select>
              </label>

              <label className="field">
                <span>Бюджет</span>
                <select name="maxPrice" defaultValue={searchParams.get('maxPrice') || ''}>
                  {PRICES.map(([value, label]) => (
                    <option key={value || 'any'} value={value}>{label}</option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Длительность</span>
                <select name="duration" defaultValue={durationValue}>
                  {DURATIONS.map(([value, label]) => (
                    <option key={value || 'any'} value={value}>{label}</option>
                  ))}
                </select>
              </label>

              <button type="submit" className="button button-primary button-block">
                <Search size={17} /> Показать
              </button>
              <button type="button" className="button button-ghost button-block" onClick={reset}>
                <RotateCcw size={16} /> Сбросить
              </button>
            </form>
          </aside>

          <section className="catalog-results">
            {cruises.isLoading && <Loading label="Ищем круизы…" />}
            {cruises.isError && (
              <ErrorBox error={cruises.error} onRetry={() => cruises.refetch()} />
            )}

            {cruises.data && cruises.data.items.length === 0 && (
              <EmptyState
                icon={<Search size={30} />}
                title="Ничего не нашлось"
                text="Попробуйте изменить даты, бюджет или реку."
                action={
                  <button type="button" className="button button-secondary" onClick={reset}>
                    Сбросить фильтры
                  </button>
                }
              />
            )}

            {cruises.data && cruises.data.items.length > 0 && (
              <>
                <div className="cards-grid cards-grid-2">
                  {cruises.data.items.map((cruise) => (
                    <CruiseCard key={cruise.id} cruise={cruise} />
                  ))}
                </div>
                <Pagination
                  page={cruises.data.page}
                  pages={cruises.data.pages}
                  onChange={changePage}
                />
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
