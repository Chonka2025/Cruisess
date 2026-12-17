import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  BedDouble,
  CalendarPlus,
  Check,
  CircleDollarSign,
  Edit3,
  ImagePlus,
  ListOrdered,
  LogOut,
  MapPinned,
  PackagePlus,
  Plus,
  RefreshCw,
  Route as RouteIcon,
  Ship,
  Tag,
  Ticket,
  Trash2,
  Users,
  X
} from 'lucide-react';
import { api, uploadImage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ErrorBox, Loading, StatusBadge } from '../components/Ui.jsx';
import {
  categoryLabel,
  cruiseStatus,
  formatDate,
  formatDateTime,
  formatMoney,
  initials
} from '../utils/format.js';

const TABS = [
  { id: 'dashboard', label: 'Дашборд', icon: <BarChart3 size={17} /> },
  { id: 'orders', label: 'Заказы', icon: <ListOrdered size={17} /> },
  { id: 'cruises', label: 'Рейсы и расписание', icon: <Ticket size={17} /> },
  { id: 'ships', label: 'Теплоходы и каюты', icon: <Ship size={17} /> },
  { id: 'routes', label: 'Маршруты и стоянки', icon: <RouteIcon size={17} /> },
  { id: 'services', label: 'Услуги и цены', icon: <PackagePlus size={17} /> },
  { id: 'promos', label: 'Промокоды', icon: <Tag size={17} /> }
];

const TAB_LEAD = {
  dashboard: 'Загрузка, продажи и последние бронирования.',
  orders: 'Бронирования, пассажиры и состав стоимости.',
  cruises: 'Даты, загрузка и доступность круизов в продаже.',
  ships: 'Флот, характеристики и структура палуб.',
  routes: 'Маршруты, стоянки и порты.',
  services: 'Необязательные услуги и отдельные сборы.',
  promos: 'Промокоды и скидки для пассажиров.'
};

const ORDER_STATUS_LABELS = {
  pending: 'Ожидает оплаты',
  paid: 'Оплачен',
  cancelled: 'Отменён',
  refunded: 'Возврат'
};

function useOperatorQuery(key, path) {
  return useQuery({
    queryKey: ['operator', key],
    queryFn: () => api.get(path)
  });
}

function SectionHead({ title, subtitle, action }) {
  return (
    <div className="section-head panel-head">
      <div>
        <h2>{title}</h2>
        {subtitle && <p className="muted small">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function StatCard({ icon, label, value, hint, tone }) {
  return (
    <article className={`stat-card ${tone || ''}`}>
      <span className="stat-icon">{icon}</span>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        {hint && <small>{hint}</small>}
      </div>
    </article>
  );
}

function DashboardTab() {
  const stats = useOperatorQuery('stats', '/operator/stats');
  const orders = useOperatorQuery('recent-orders', '/operator/orders?limit=8');

  if (stats.isLoading || orders.isLoading) return <Loading label="Собираем статистику…" />;
  if (stats.isError) return <ErrorBox error={stats.error} onRetry={() => stats.refetch()} />;

  const data = stats.data;

  return (
    <div className="operator-stack">
      <div className="stats-grid">
        <StatCard
          icon={<CircleDollarSign size={22} />}
          label="Выручка оплаченных заказов"
          value={formatMoney(data.revenue)}
          hint={`${data.ordersPaid} оплаченных заказов`}
          tone="accent"
        />
        <StatCard
          icon={<ListOrdered size={22} />}
          label="Всего заказов"
          value={data.ordersTotal}
          hint={`${data.ordersPending} ожидают оплаты`}
        />
        <StatCard
          icon={<Ship size={22} />}
          label="Активные круизы"
          value={data.activeCruises}
          hint="Запланированы на будущие даты"
        />
        <StatCard
          icon={<Users size={22} />}
          label="Пассажиры"
          value={data.passengers}
          hint="Зарегистрированные учётные записи"
        />
      </div>

      <section className="panel">
        <SectionHead title="Последние заказы" subtitle="Обновляются в реальном времени" />
        {orders.isError && <ErrorBox error={orders.error} onRetry={() => orders.refetch()} />}
        <OrdersTable items={orders.data?.items ?? []} compact />
      </section>
    </div>
  );
}

function OrdersTable({ items, compact = false, onChangeStatus }) {
  if (!items.length) return <p className="muted">Заказов пока нет.</p>;

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>№</th>
            <th>Пассажир</th>
            <th>Круиз</th>
            {!compact && <th>Каюта</th>}
            <th>Сумма</th>
            <th>Статус</th>
            {!compact && <th>Создан</th>}
            {onChangeStatus && <th>Действия</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((order) => (
            <tr key={order.id}>
              <td>#{order.id}</td>
              <td>
                <strong>{order.user.fullName}</strong>
                <small className="muted table-sub">{order.user.email}</small>
              </td>
              <td>
                <strong>{order.cruise.routeName}</strong>
                <small className="muted table-sub">
                  {order.cruise.shipName} · {formatDate(order.cruise.departureDate)}
                </small>
              </td>
              {!compact && <td>{order.cabinNumber}</td>}
              <td><strong>{formatMoney(order.total)}</strong></td>
              <td><StatusBadge status={order.status} /></td>
              {!compact && <td className="muted small">{formatDateTime(order.createdAt)}</td>}
              {onChangeStatus && (
                <td>
                  <div className="table-actions">
                    {order.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          className="button button-success button-xs"
                          onClick={() => onChangeStatus(order, 'paid')}
                        >
                          <Check size={13} /> Оплатить
                        </button>
                        <button
                          type="button"
                          className="button button-ghost button-xs"
                          onClick={() => onChangeStatus(order, 'cancelled')}
                        >
                          Отменить
                        </button>
                      </>
                    )}
                    {order.status === 'paid' && (
                      <button
                        type="button"
                        className="button button-ghost button-xs"
                        onClick={() => onChangeStatus(order, 'refunded')}
                      >
                        Возврат
                      </button>
                    )}
                    {['cancelled', 'refunded'].includes(order.status) && (
                      <span className="muted small">Завершён</span>
                    )}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OrdersTab() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const path = `/operator/orders?limit=15&page=${page}${status ? `&status=${status}` : ''}`;
  const orders = useQuery({
    queryKey: ['operator', 'orders', status, page],
    queryFn: () => api.get(path)
  });

  const changeStatus = useMutation({
    mutationFn: ({ id, next }) => api.patch(`/operator/orders/${id}/status`, { status: next }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['operator'] })
  });

  const onChangeStatus = (order, next) => {
    const label = ORDER_STATUS_LABELS[next] || next;
    if (window.confirm(`Сменить статус заказа #${order.id} на «${label}»?`)) {
      changeStatus.mutate({ id: order.id, next });
    }
  };

  return (
    <div className="operator-stack">
      <section className="panel">
        <SectionHead
          title="Заказы"
          subtitle={orders.data ? `Всего: ${orders.data.total}` : 'Загрузка…'}
          action={
            <label className="inline-field">
              Статус:
              <select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Все</option>
                {Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
          }
        />
        {changeStatus.isError && <p className="form-error">{changeStatus.error.message}</p>}
        {orders.isLoading && <Loading label="Загружаем заказы…" />}
        {orders.isError && <ErrorBox error={orders.error} onRetry={() => orders.refetch()} />}
        {orders.data && (
          <>
            <OrdersTable
              items={orders.data.items}
              onChangeStatus={onChangeStatus}
            />
            {orders.data.pages > 1 && (
              <div className="pager-row">
                <button
                  type="button"
                  className="button button-secondary button-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((value) => value - 1)}
                >
                  Назад
                </button>
                <span className="muted">Страница {page} из {orders.data.pages}</span>
                <button
                  type="button"
                  className="button button-secondary button-sm"
                  disabled={page >= orders.data.pages}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Вперёд
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function CruiseForm({ initial, ships, routes, onClose, onSaved }) {
  const [values, setValues] = useState({
    shipId: initial?.ship?.id ?? ships[0]?.id ?? '',
    routeId: initial?.route?.id ?? routes[0]?.id ?? '',
    departureDate: initial?.departureDate ?? '',
    returnDate: initial?.returnDate ?? '',
    status: initial?.status ?? 'scheduled',
    priceMultiplier: initial?.priceMultiplier ?? 1,
    portFeePerPerson: initial?.portFeePerPerson ?? 0,
    serviceFee: initial?.serviceFee ?? 0
  });
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: () =>
      initial
        ? api.patch(`/operator/cruises/${initial.id}`, values)
        : api.post('/operator/cruises', values),
    onSuccess: () => {
      onSaved();
      onClose();
    },
    onError: (err) => setError(err.message)
  });

  const update = (key) => (event) =>
    setValues((current) => ({ ...current, [key]: event.target.value }));

  return (
    <form
      className="entity-form"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div className="form-grid">
        <label className="field">
          <span>Теплоход</span>
          <select value={values.shipId} onChange={update('shipId')} required>
            {ships.map((ship) => (
              <option key={ship.id} value={ship.id}>{ship.name}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Маршрут</span>
          <select value={values.routeId} onChange={update('routeId')} required>
            {routes.map((route) => (
              <option key={route.id} value={route.id}>{route.name}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Дата отправления</span>
          <input type="date" value={values.departureDate} onChange={update('departureDate')} required />
        </label>
        <label className="field">
          <span>Дата возвращения</span>
          <input type="date" value={values.returnDate} onChange={update('returnDate')} required />
        </label>
        <label className="field">
          <span>Сезонный коэффициент</span>
          <input type="number" step="0.01" min="0.1" max="10" value={values.priceMultiplier} onChange={update('priceMultiplier')} required />
        </label>
        <label className="field">
          <span>Порт-сбор, ₽/чел.</span>
          <input type="number" min="0" value={values.portFeePerPerson} onChange={update('portFeePerPerson')} required />
        </label>
        <label className="field">
          <span>Сервисный сбор, ₽</span>
          <input type="number" min="0" value={values.serviceFee} onChange={update('serviceFee')} required />
        </label>
        <label className="field">
          <span>Статус</span>
          <select value={values.status} onChange={update('status')}>
            <option value="scheduled">Запланирован</option>
            <option value="cancelled">Отменён</option>
            <option value="completed">Завершён</option>
          </select>
        </label>
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="button-row">
        <button type="submit" className="button button-primary" disabled={save.isPending}>
          {save.isPending ? 'Сохраняем…' : initial ? 'Сохранить круиз' : 'Создать круиз'}
        </button>
        <button type="button" className="button button-ghost" onClick={onClose}>Отмена</button>
      </div>
    </form>
  );
}

function CruisesTab() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const cruises = useOperatorQuery('cruises', '/operator/cruises');
  const ships = useOperatorQuery('ships', '/operator/ships');
  const routes = useOperatorQuery('routes', '/operator/routes');

  const remove = useMutation({
    mutationFn: (id) => api.delete(`/operator/cruises/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['operator'] })
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['operator'] });

  if (cruises.isLoading) return <Loading label="Загружаем круизы…" />;
  if (cruises.isError) return <ErrorBox error={cruises.error} onRetry={() => cruises.refetch()} />;

  return (
    <div className="operator-stack">
      <section className="panel">
        <SectionHead
          title="Расписание круизов"
          subtitle={`${cruises.data.items.length} рейсов`}
          action={
            <button type="button" className="button button-primary button-sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
              <CalendarPlus size={16} /> Новый круиз
            </button>
          }
        />
        {formOpen && (
          <CruiseForm
            initial={editing}
            ships={ships.data?.items ?? []}
            routes={routes.data?.items ?? []}
            onClose={() => setFormOpen(false)}
            onSaved={refresh}
          />
        )}
        {remove.isError && <p className="form-error">{remove.error.message}</p>}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Дата</th>
                <th>Теплоход</th>
                <th>Маршрут</th>
                <th>Цена ×</th>
                <th>Сборы</th>
                <th>Заказы</th>
                <th>Статус</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {cruises.data.items.map((cruise) => (
                <tr key={cruise.id}>
                  <td>
                    <strong>{formatDate(cruise.departureDate)}</strong>
                    <small className="muted table-sub">— {formatDate(cruise.returnDate)}</small>
                  </td>
                  <td>{cruise.ship.name}</td>
                  <td>{cruise.route.name}</td>
                  <td>×{cruise.priceMultiplier}</td>
                  <td className="muted small">
                    {formatMoney(cruise.portFeePerPerson)} / чел.<br />
                    {formatMoney(cruise.serviceFee)} сервис
                  </td>
                  <td>{cruise.ordersCount}</td>
                  <td><span className={`status status-${cruise.status === 'scheduled' ? 'success' : 'muted'}`}>{cruiseStatus(cruise.status)}</span></td>
                  <td>
                    <div className="table-actions">
                      <button type="button" className="icon-button" title="�?зменить" onClick={() => { setEditing(cruise); setFormOpen(true); }}>
                        <Edit3 size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-button danger"
                        title="Удалить"
                        onClick={() => {
                          if (window.confirm(`Удалить круиз #${cruise.id}?`)) remove.mutate(cruise.id);
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function ShipForm({ initial, onClose, onSaved }) {
  const [values, setValues] = useState({
    name: initial?.name ?? '',
    shipClass: initial?.shipClass ?? '4*',
    buildYear: initial?.buildYear ?? 2015,
    capacity: initial?.capacity ?? 100,
    photoUrl: initial?.photoUrl ?? '',
    description: initial?.description ?? ''
  });
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  const save = useMutation({
    mutationFn: () =>
      initial
        ? api.patch(`/operator/ships/${initial.id}`, values)
        : api.post('/operator/ships', values),
    onSuccess: () => {
      onSaved();
      onClose();
    },
    onError: (err) => setError(err.message)
  });

  const update = (key) => (event) =>
    setValues((current) => ({ ...current, [key]: event.target.value }));

  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const data = await uploadImage(file);
      setValues((current) => ({ ...current, photoUrl: data.url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <form
      className="entity-form"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div className="form-grid">
        <label className="field">
          <span>Название</span>
          <input value={values.name} onChange={update('name')} required />
        </label>
        <label className="field">
          <span>Класс</span>
          <input value={values.shipClass} onChange={update('shipClass')} required />
        </label>
        <label className="field">
          <span>Год постройки</span>
          <input type="number" value={values.buildYear} onChange={update('buildYear')} required />
        </label>
        <label className="field">
          <span>Вместимость</span>
          <input type="number" value={values.capacity} onChange={update('capacity')} required />
        </label>
      </div>
      <label className="field">
        <span>Фото</span>
        <div className="upload-row">
          <input value={values.photoUrl} onChange={update('photoUrl')} placeholder="/uploads/photo.jpg" />
          <label className="button button-secondary button-sm">
            <ImagePlus size={15} /> {uploading ? 'Загрузка…' : 'Загрузить'}
            <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={upload} />
          </label>
        </div>
      </label>
      <label className="field">
        <span>Описание</span>
        <textarea rows={3} value={values.description} onChange={update('description')} />
      </label>
      {error && <p className="form-error">{error}</p>}
      <div className="button-row">
        <button type="submit" className="button button-primary" disabled={save.isPending}>
          {save.isPending ? 'Сохраняем…' : initial ? 'Сохранить теплоход' : 'Добавить теплоход'}
        </button>
        <button type="button" className="button button-ghost" onClick={onClose}>Отмена</button>
      </div>
    </form>
  );
}

function CabinForm({ ship, initial, onClose, onSaved }) {
  const decks = ship.decks ?? [];
  const [values, setValues] = useState({
    deckId: initial?.deckId ?? decks[0]?.id ?? '',
    number: initial?.number ?? '',
    category: initial?.category ?? 'Стандарт',
    capacity: initial?.capacity ?? 2,
    hasBalcony: initial?.hasBalcony ?? false,
    basePrice: initial?.basePrice ?? 40000,
    description: initial?.description ?? ''
  });
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: () =>
      initial
        ? api.patch(`/operator/cabins/${initial.id}`, values)
        : api.post('/operator/cabins', values),
    onSuccess: () => {
      onSaved();
      onClose();
    },
    onError: (err) => setError(err.message)
  });

  const update = (key) => (event) => setValues((current) => ({ ...current, [key]: event.target.value }));

  return (
    <form
      className="entity-form entity-form-inline"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div className="form-grid">
        <label className="field">
          <span>Палуба</span>
          <select value={values.deckId} onChange={update('deckId')} required>
            {decks.map((deck) => (
              <option key={deck.id} value={deck.id}>{deck.name}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Номер</span>
          <input value={values.number} onChange={update('number')} required />
        </label>
        <label className="field">
          <span>Категория</span>
          <select value={values.category} onChange={update('category')}>
            <option>Стандарт</option>
            <option>Комфорт</option>
            <option>Полулюкс</option>
            <option>Люкс</option>
          </select>
        </label>
        <label className="field">
          <span>Вместимость</span>
          <input type="number" min="1" max="4" value={values.capacity} onChange={update('capacity')} required />
        </label>
        <label className="field">
          <span>Базовая цена, ₽</span>
          <input type="number" min="1" value={values.basePrice} onChange={update('basePrice')} required />
        </label>
        <label className="field checkbox-field">
          <span>Балкон</span>
          <input
            type="checkbox"
            checked={Boolean(values.hasBalcony)}
            onChange={(event) => setValues((current) => ({ ...current, hasBalcony: event.target.checked }))}
          />
        </label>
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="button-row">
        <button type="submit" className="button button-primary button-sm" disabled={save.isPending}>
          Сохранить каюту
        </button>
        <button type="button" className="button button-ghost button-sm" onClick={onClose}>Отмена</button>
      </div>
    </form>
  );
}

function ShipCabinPanel({ ship, onSaved }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const remove = useMutation({
    mutationFn: (id) => api.delete(`/operator/cabins/${id}`),
    onSuccess: onSaved
  });

  return (
    <div className="cabin-admin">
      <div className="cabin-admin-head">
        <strong>Каюты теплохода «{ship.name}»</strong>
        <button type="button" className="button button-secondary button-sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
          <Plus size={15} /> Каюта
        </button>
      </div>
      {formOpen && (
        <CabinForm ship={ship} initial={editing} onClose={() => setFormOpen(false)} onSaved={onSaved} />
      )}
      {remove.isError && <p className="form-error">{remove.error.message}</p>}
      <div className="table-wrap">
        <table className="data-table compact-table">
          <thead>
            <tr><th>Палуба</th><th>Номер</th><th>Категория</th><th>Мест</th><th>Цена</th><th /></tr>
          </thead>
          <tbody>
            {ship.decks.flatMap((deck) =>
              deck.cabins.map((cabin) => (
                <tr key={cabin.id}>
                  <td>{deck.name}</td>
                  <td>{cabin.number}</td>
                  <td>{cabin.category}{cabin.hasBalcony ? ' · балкон' : ''}</td>
                  <td>{cabin.capacity}</td>
                  <td>{formatMoney(cabin.basePrice)}</td>
                  <td>
                    <div className="table-actions">
                      <button type="button" className="icon-button" onClick={() => { setEditing({ ...cabin, deckId: deck.id }); setFormOpen(true); }}>
                        <Edit3 size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-button danger"
                        onClick={() => {
                          if (window.confirm(`Удалить каюту ${cabin.number}?`)) remove.mutate(cabin.id);
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ShipsTab() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const ships = useOperatorQuery('ships', '/operator/ships');

  const remove = useMutation({
    mutationFn: (id) => api.delete(`/operator/ships/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['operator'] })
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['operator'] });

  if (ships.isLoading) return <Loading label="Загружаем флот…" />;
  if (ships.isError) return <ErrorBox error={ships.error} onRetry={() => ships.refetch()} />;

  return (
    <div className="operator-stack">
      <section className="panel">
        <SectionHead
          title="Флот"
          subtitle={`${ships.data.items.length} теплоходов`}
          action={
            <button type="button" className="button button-primary button-sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus size={16} /> Новый теплоход
            </button>
          }
        />
        {formOpen && (
          <ShipForm initial={editing} onClose={() => setFormOpen(false)} onSaved={refresh} />
        )}
        {remove.isError && <p className="form-error">{remove.error.message}</p>}
        <div className="ship-admin-list">
          {ships.data.items.map((ship) => (
            <article key={ship.id} className="ship-admin-card">
              <img
                src={ship.photoUrl || '/images/hero-volga.jpg'}
                alt={ship.name}
                onError={(event) => { event.currentTarget.src = '/images/hero-volga.jpg'; }}
              />
              <div className="ship-admin-copy">
                <div className="ship-admin-head">
                  <div>
                    <h3>{ship.name}</h3>
                    <span className="muted">{ship.shipClass} · {ship.buildYear} · до {ship.capacity} чел.</span>
                  </div>
                  <div className="table-actions">
                    <button type="button" className="button button-secondary button-xs" onClick={() => setExpanded(expanded === ship.id ? null : ship.id)}>
                      <BedDouble size={14} /> Каюты
                    </button>
                    <button type="button" className="icon-button" onClick={() => { setEditing(ship); setFormOpen(true); }}><Edit3 size={16} /></button>
                    <button
                      type="button"
                      className="icon-button danger"
                      onClick={() => {
                        if (window.confirm(`Удалить теплоход «${ship.name}»?`)) remove.mutate(ship.id);
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <p className="muted small">{ship.description}</p>
              </div>
              {expanded === ship.id && <ShipCabinPanel ship={ship} onSaved={refresh} />}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function RouteForm({ initial, ports, onClose, onSaved }) {
  const initialIntermediate = (initial?.stops ?? [])
    .filter((stop) => stop.portId !== initial?.originPortId && stop.portId !== initial?.destinationPortId)
    .map((stop) => String(stop.portId));

  const [values, setValues] = useState({
    name: initial?.name ?? '',
    river: initial?.river ?? 'Волга',
    originPortId: initial?.originPortId ?? ports[0]?.id ?? '',
    destinationPortId: initial?.destinationPortId ?? ports[1]?.id ?? '',
    description: initial?.description ?? ''
  });
  const [intermediate, setIntermediate] = useState(initialIntermediate);
  const [error, setError] = useState('');

  const togglePort = (id) => {
    setIntermediate((current) =>
      current.includes(String(id)) ? current.filter((item) => item !== String(id)) : [...current, String(id)]
    );
  };

  const save = useMutation({
    mutationFn: () => {
      const origin = Number(values.originPortId);
      const destination = Number(values.destinationPortId);
      const middle = intermediate.map(Number).filter((id) => id !== origin && id !== destination);
      const payload = {
        ...values,
        originPortId: origin,
        destinationPortId: destination,
        stops: [
          { portId: origin, stayHours: 0 },
          ...middle.map((portId) => ({ portId, stayHours: 4 })),
          { portId: destination, stayHours: 0 }
        ]
      };
      return initial
        ? api.patch(`/operator/routes/${initial.id}`, payload)
        : api.post('/operator/routes', payload);
    },
    onSuccess: () => {
      onSaved();
      onClose();
    },
    onError: (err) => setError(err.message)
  });

  const update = (key) => (event) => setValues((current) => ({ ...current, [key]: event.target.value }));

  return (
    <form
      className="entity-form"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div className="form-grid">
        <label className="field">
          <span>Название</span>
          <input value={values.name} onChange={update('name')} required />
        </label>
        <label className="field">
          <span>Река</span>
          <select value={values.river} onChange={update('river')}>
            <option>Волга</option>
            <option>Ока</option>
            <option>Кама</option>
            <option>Дон</option>
          </select>
        </label>
        <label className="field">
          <span>Порт отправления</span>
          <select value={values.originPortId} onChange={update('originPortId')} required>
            {ports.map((port) => <option key={port.id} value={port.id}>{port.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Порт назначения</span>
          <select value={values.destinationPortId} onChange={update('destinationPortId')} required>
            {ports.map((port) => <option key={port.id} value={port.id}>{port.name}</option>)}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Описание</span>
        <textarea rows={2} value={values.description} onChange={update('description')} />
      </label>
      <div className="field">
        <span>Промежуточные стоянки</span>
        <div className="port-checkboxes">
          {ports
            .filter((port) => String(port.id) !== String(values.originPortId) && String(port.id) !== String(values.destinationPortId))
            .map((port) => (
              <label key={port.id} className={intermediate.includes(String(port.id)) ? 'checked' : ''}>
                <input
                  type="checkbox"
                  checked={intermediate.includes(String(port.id))}
                  onChange={() => togglePort(port.id)}
                />
                {port.name}
              </label>
            ))}
        </div>
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="button-row">
        <button type="submit" className="button button-primary" disabled={save.isPending}>
          {save.isPending ? 'Сохраняем…' : initial ? 'Сохранить маршрут' : 'Создать маршрут'}
        </button>
        <button type="button" className="button button-ghost" onClick={onClose}>Отмена</button>
      </div>
    </form>
  );
}

function RoutesTab() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const routes = useOperatorQuery('routes', '/operator/routes');
  const ports = useOperatorQuery('ports', '/ports');

  const remove = useMutation({
    mutationFn: (id) => api.delete(`/operator/routes/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['operator'] })
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['operator'] });
  const portName = useMemo(() => {
    const map = new Map((ports.data?.items ?? []).map((port) => [port.id, port.name]));
    return (id) => map.get(id) || `#${id}`;
  }, [ports.data]);

  if (routes.isLoading) return <Loading label="Загружаем маршруты…" />;
  if (routes.isError) return <ErrorBox error={routes.error} onRetry={() => routes.refetch()} />;

  return (
    <div className="operator-stack">
      <section className="panel">
        <SectionHead
          title="Маршруты"
          subtitle={`${routes.data.items.length} маршрутов`}
          action={
            <button type="button" className="button button-primary button-sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus size={16} /> Новый маршрут
            </button>
          }
        />
        {formOpen && (
          <RouteForm
            initial={editing}
            ports={ports.data?.items ?? []}
            onClose={() => setFormOpen(false)}
            onSaved={refresh}
          />
        )}
        {remove.isError && <p className="form-error">{remove.error.message}</p>}
        <div className="route-admin-list">
          {routes.data.items.map((route) => (
            <article key={route.id} className="route-admin-card">
              <div className="route-admin-head">
                <div>
                  <h3>{route.name}</h3>
                  <span className="muted small">{route.river} · {portName(route.originPortId)} → {portName(route.destinationPortId)}</span>
                </div>
                <div className="table-actions">
                  <button type="button" className="icon-button" onClick={() => { setEditing(route); setFormOpen(true); }}><Edit3 size={16} /></button>
                  <button
                    type="button"
                    className="icon-button danger"
                    onClick={() => {
                      if (window.confirm(`Удалить маршрут «${route.name}»?`)) remove.mutate(route.id);
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <ol className="mini-stops">
                {route.stops.map((stop) => (
                  <li key={`${route.id}-${stop.position}`}>
                    <span>{stop.position}</span>
                    {portName(stop.portId)}
                    {stop.stayHours > 0 && <small className="muted"> · {stop.stayHours} ч</small>}
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function ServiceForm({ initial, onClose, onSaved }) {
  const [values, setValues] = useState({
    name: initial?.name ?? '',
    category: initial?.category ?? 'excursion',
    price: initial?.price ?? 1000,
    chargeType: initial?.chargeType ?? 'per_person',
    description: initial?.description ?? '',
    active: initial?.active ?? true
  });
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: () =>
      initial
        ? api.patch(`/operator/services/${initial.id}`, values)
        : api.post('/operator/services', values),
    onSuccess: () => {
      onSaved();
      onClose();
    },
    onError: (err) => setError(err.message)
  });

  const update = (key) => (event) => setValues((current) => ({ ...current, [key]: event.target.value }));

  return (
    <form
      className="entity-form"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div className="form-grid">
        <label className="field">
          <span>Название</span>
          <input value={values.name} onChange={update('name')} required />
        </label>
        <label className="field">
          <span>Категория</span>
          <select value={values.category} onChange={update('category')}>
            {Object.entries({
              excursion: 'Экскурсии', meal: 'Питание', transfer: 'Трансфер',
              entertainment: 'Развлечения', spa: 'Спа', internet: '�?нтернет',
              laundry: 'Прачечная', insurance: 'Страхование', other: 'Прочее'
            }).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Цена, ₽</span>
          <input type="number" min="0" value={values.price} onChange={update('price')} required />
        </label>
        <label className="field">
          <span>Тип начисления</span>
          <select value={values.chargeType} onChange={update('chargeType')}>
            <option value="per_person">За человека</option>
            <option value="per_order">За заказ</option>
          </select>
        </label>
      </div>
      <label className="field">
        <span>Описание</span>
        <textarea rows={2} value={values.description} onChange={update('description')} />
      </label>
      <label className="checkbox-line">
        <input
          type="checkbox"
          checked={Boolean(values.active)}
          onChange={(event) => setValues((current) => ({ ...current, active: event.target.checked }))}
        />
        Доступна для бронирования
      </label>
      {error && <p className="form-error">{error}</p>}
      <div className="button-row">
        <button type="submit" className="button button-primary" disabled={save.isPending}>
          {initial ? 'Сохранить услугу' : 'Добавить услугу'}
        </button>
        <button type="button" className="button button-ghost" onClick={onClose}>Отмена</button>
      </div>
    </form>
  );
}

function ServicesTab() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const services = useOperatorQuery('services', '/operator/services');
  const remove = useMutation({
    mutationFn: (id) => api.delete(`/operator/services/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['operator'] })
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['operator'] });

  if (services.isLoading) return <Loading label="Загружаем услуги…" />;
  if (services.isError) return <ErrorBox error={services.error} onRetry={() => services.refetch()} />;

  return (
    <div className="operator-stack">
      <section className="panel">
        <SectionHead
          title="Дополнительные услуги"
          subtitle={`${services.data.items.length} услуг`}
          action={
            <button type="button" className="button button-primary button-sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus size={16} /> Новая услуга
            </button>
          }
        />
        {formOpen && <ServiceForm initial={editing} onClose={() => setFormOpen(false)} onSaved={refresh} />}
        {remove.isError && <p className="form-error">{remove.error.message}</p>}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Название</th><th>Категория</th><th>Цена</th><th>Начисление</th><th>Статус</th><th /></tr>
            </thead>
            <tbody>
              {services.data.items.map((service) => (
                <tr key={service.id}>
                  <td><strong>{service.name}</strong><small className="muted table-sub">{service.description}</small></td>
                  <td>{categoryLabel(service.category)}</td>
                  <td>{formatMoney(service.price)}</td>
                  <td>{service.chargeType === 'per_person' ? 'за человека' : 'за заказ'}</td>
                  <td><span className={`status status-${service.active ? 'success' : 'muted'}`}>{service.active ? 'Активна' : 'Скрыта'}</span></td>
                  <td>
                    <div className="table-actions">
                      <button type="button" className="icon-button" onClick={() => { setEditing(service); setFormOpen(true); }}><Edit3 size={15} /></button>
                      <button type="button" className="icon-button danger" onClick={() => { if (window.confirm(`Удалить услугу «${service.name}»?`)) remove.mutate(service.id); }}><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function PromoForm({ initial, onClose, onSaved }) {
  const [values, setValues] = useState({
    code: initial?.code ?? '',
    discountType: initial?.discountType ?? 'percent',
    value: initial?.value ?? 10,
    validFrom: initial?.validFrom?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
    validUntil: initial?.validUntil?.slice(0, 10) ?? '2027-12-31',
    usageLimit: initial?.usageLimit ?? 100,
    active: initial?.active ?? true
  });
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: () =>
      initial
        ? api.patch(`/operator/promos/${initial.id}`, values)
        : api.post('/operator/promos', values),
    onSuccess: () => {
      onSaved();
      onClose();
    },
    onError: (err) => setError(err.message)
  });

  const update = (key) => (event) => setValues((current) => ({ ...current, [key]: event.target.value }));

  return (
    <form
      className="entity-form"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div className="form-grid">
        <label className="field">
          <span>Код</span>
          <input value={values.code} onChange={update('code')} placeholder="RIVER10" required />
        </label>
        <label className="field">
          <span>Тип скидки</span>
          <select value={values.discountType} onChange={update('discountType')}>
            <option value="percent">Процент</option>
            <option value="fixed">Фиксированная сумма</option>
          </select>
        </label>
        <label className="field">
          <span>Значение</span>
          <input type="number" min="0.01" value={values.value} onChange={update('value')} required />
        </label>
        <label className="field">
          <span>Лимит применений</span>
          <input type="number" min="1" value={values.usageLimit} onChange={update('usageLimit')} required />
        </label>
        <label className="field">
          <span>Действует с</span>
          <input type="date" value={values.validFrom} onChange={update('validFrom')} required />
        </label>
        <label className="field">
          <span>Действует по</span>
          <input type="date" value={values.validUntil} onChange={update('validUntil')} required />
        </label>
      </div>
      <label className="checkbox-line">
        <input
          type="checkbox"
          checked={Boolean(values.active)}
          onChange={(event) => setValues((current) => ({ ...current, active: event.target.checked }))}
        />
        Промокод активен
      </label>
      {error && <p className="form-error">{error}</p>}
      <div className="button-row">
        <button type="submit" className="button button-primary" disabled={save.isPending}>
          {initial ? 'Сохранить промокод' : 'Создать промокод'}
        </button>
        <button type="button" className="button button-ghost" onClick={onClose}>Отмена</button>
      </div>
    </form>
  );
}

function PromosTab() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const promos = useOperatorQuery('promos', '/operator/promos');
  const remove = useMutation({
    mutationFn: (id) => api.delete(`/operator/promos/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['operator'] })
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['operator'] });

  if (promos.isLoading) return <Loading label="Загружаем промокоды…" />;
  if (promos.isError) return <ErrorBox error={promos.error} onRetry={() => promos.refetch()} />;

  return (
    <div className="operator-stack">
      <section className="panel">
        <SectionHead
          title="Промокоды"
          subtitle={`${promos.data.items.length} кодов`}
          action={
            <button type="button" className="button button-primary button-sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus size={16} /> Новый промокод
            </button>
          }
        />
        {formOpen && <PromoForm initial={editing} onClose={() => setFormOpen(false)} onSaved={refresh} />}
        {remove.isError && <p className="form-error">{remove.error.message}</p>}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Код</th><th>Скидка</th><th>Период</th><th>�?спользовано</th><th>Статус</th><th /></tr>
            </thead>
            <tbody>
              {promos.data.items.map((promo) => (
                <tr key={promo.id}>
                  <td><strong>{promo.code}</strong></td>
                  <td>{promo.discountType === 'percent' ? `${promo.value}%` : formatMoney(promo.value)}</td>
                  <td className="muted small">{formatDate(promo.validFrom)} — {formatDate(promo.validUntil)}</td>
                  <td>{promo.usedCount} / {promo.usageLimit}</td>
                  <td><span className={`status status-${promo.active ? 'success' : 'muted'}`}>{promo.active ? 'Активен' : 'Выключен'}</span></td>
                  <td>
                    <div className="table-actions">
                      <button type="button" className="icon-button" onClick={() => { setEditing(promo); setFormOpen(true); }}><Edit3 size={15} /></button>
                      <button type="button" className="icon-button danger" onClick={() => { if (window.confirm(`Удалить промокод ${promo.code}?`)) remove.mutate(promo.id); }}><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function OperatorPage() {
  const [tab, setTab] = useState('dashboard');
  const queryClient = useQueryClient();
  const { user, logout } = useAuth();

  const active = TABS.find((item) => item.id === tab) || TABS[0];

  const content = {
    dashboard: <DashboardTab />,
    orders: <OrdersTab />,
    cruises: <CruisesTab />,
    ships: <ShipsTab />,
    routes: <RoutesTab />,
    services: <ServicesTab />,
    promos: <PromosTab />
  }[tab];

  const today = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(new Date());

  return (
    <div className="op-shell">
      <aside className="op-side">
        <Link to="/" className="op-brand" aria-label="Речные круизы — на сайт">
          <span className="op-brand-name">Речные круизы</span>
          <span className="op-brand-sub">Кабинет оператора</span>
        </Link>

        <nav className="op-nav" aria-label="Разделы кабинета">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={tab === item.id ? 'active' : ''}
              onClick={() => setTab(item.id)}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </nav>

        <div className="op-season">
          <span className="kicker">Текущий сезон</span>
          <strong>Навигация 2027</strong>
          <span>Волга и Ока</span>
          <Link to="/">
            Открыть сайт <span aria-hidden="true">↗</span>
          </Link>
        </div>

        <div className="op-user">
          <span className="op-avatar">{initials(user?.fullName || 'Оператор')}</span>
          <div>
            <strong>{user?.fullName || 'Оператор'}</strong>
            <span>Оператор</span>
            <button type="button" onClick={logout}>
              <LogOut size={13} /> Выйти
            </button>
          </div>
        </div>
      </aside>

      <div className="op-main">
        <header className="op-top">
          <div>
            <span className="eyebrow">Кабинет оператора · {active.label}</span>
            <h1>{active.label}</h1>
            <p className="muted">{TAB_LEAD[tab]}</p>
          </div>
          <div className="op-top-actions">
            <span className="op-clock">{today} · МСК</span>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => queryClient.invalidateQueries({ queryKey: ['operator'] })}
            >
              <RefreshCw size={15} /> Обновить
            </button>
          </div>
        </header>

        {content}

        <p className="op-foot">Все цены в рублях · МСК · изменения сохраняются в журнале действий оператора</p>
      </div>
    </div>
  );
}
