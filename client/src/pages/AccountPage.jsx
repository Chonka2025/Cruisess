import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  Download,
  KeyRound,
  ListOrdered,
  Mail,
  Send,
  Ship,
  Trash2,
  UserRound
} from 'lucide-react';
import { api, downloadFile } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Chip, EmptyState, ErrorBox, Loading, StatusBadge } from '../components/Ui.jsx';
import {
  formatDate,
  formatDateRange,
  formatDateTime,
  formatMoney,
  pluralNights
} from '../utils/format.js';

const profileSchema = z.object({
  fullName: z.string().trim().min(3, 'Укажите ФИО').max(120),
  phone: z.string().trim().max(30).optional().or(z.literal(''))
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Введите текущий пароль'),
    newPassword: z
      .string()
      .min(8, 'Минимум 8 символов')
      .regex(/[A-Za-zА-Яа-я]/, 'Добавьте букву'),
    confirm: z.string()
  })
  .refine((data) => data.newPassword === data.confirm, {
    message: 'Пароли не совпадают',
    path: ['confirm']
  });

function nightsOf(order) {
  const from = new Date(order.cruise.departureDate);
  const to = new Date(order.cruise.returnDate);
  return Math.max(0, Math.round((to - from) / 86400000));
}

function TravelCard({ order }) {
  const [downloading, setDownloading] = useState(false);
  const [sent, setSent] = useState(false);
  const nights = nightsOf(order);

  const send = useMutation({
    mutationFn: () => api.post(`/orders/${order.id}/voucher/send`),
    onSuccess: () => setSent(true)
  });

  const download = async () => {
    setDownloading(true);
    try {
      await downloadFile(`/orders/${order.id}/voucher`, `voucher-${order.voucher.number}.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <article className="travel-card">
      <div className="travel-head">
        <div className="travel-media">
          <img
            src={order.cruise.photoUrl || '/images/hero-volga.jpg'}
            alt={order.cruise.shipName}
            onError={(event) => {
              event.currentTarget.src = '/images/hero-volga.jpg';
            }}
          />
        </div>
        <div className="travel-info">
          <Chip tone="green">Оплачено · {formatMoney(order.total)}</Chip>
          <h3>
            <Link to={`/orders/${order.id}`}>{order.cruise.routeName}</Link>
          </h3>
          <p className="travel-dates">
            {formatDateRange(order.cruise.departureDate, order.cruise.returnDate)} · {nights}{' '}
            {pluralNights(nights)}
          </p>
          <p className="travel-ship">
            «{order.cruise.shipName}» · каюта {order.cabin.number} · {order.cabin.category}
          </p>
          <p className="travel-guests">{order.passengersCount} взрослых</p>
        </div>
        <span className="travel-number">
          Бронь ТХ-{String(order.id).padStart(6, '0')}-{order.cabin.number}
        </span>
      </div>

      <div className="voucher-row">
        <div>
          <h4>{order.voucher ? 'Электронный ваучер готов' : 'Ваучер формируется'}</h4>
          <p className="muted">
            {sent
              ? 'Ваучер отправлен на вашу почту.'
              : 'Покажите с экрана вместе с паспортом при посадке.'}
          </p>
        </div>
        {order.voucher && (
          <div className="voucher-actions">
            <button type="button" className="btn btn-primary" onClick={download} disabled={downloading}>
              <Download size={15} /> {downloading ? 'Скачиваем…' : 'Скачать ваучер'}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => send.mutate()}
              disabled={send.isPending}
            >
              <Send size={15} /> {send.isPending ? 'Отправляем…' : 'Отправить на почту'}
            </button>
          </div>
        )}
      </div>

      <div className="boarding-strip">
        <div>
          <span className="kicker">Посадка</span>
          <strong>{formatDate(order.cruise.departureDate)} · 16:00–17:30</strong>
        </div>
        <div>
          <span className="kicker">Порт отправления</span>
          <strong>Речной вокзал</strong>
        </div>
        <p className="muted">
          Номер причала появится в ваучере за 3 дня до отправления; пришлём уведомление на почту.
        </p>
      </div>

      <div className="paid-block">
        <h4>Что оплачено</h4>
        <div className="estimate">
          <div className="estimate-row">
            <span>Каюта {order.cabin.number} · {order.passengersCount} взрослых</span>
            <span>{formatMoney(order.total)}</span>
          </div>
          <div className="estimate-row">
            <span>Сборы и дополнительные услуги</span>
            <span>включены</span>
          </div>
        </div>
        <div className="paid-total">
          <span>Оплачено онлайн</span>
          <strong>{formatMoney(order.total)}</strong>
        </div>
        <div className="paid-links">
          <Link to={`/orders/${order.id}`} className="link-arrow">
            Открыть заказ <ArrowUpRight size={14} />
          </Link>
          <span className="hint">Чек и договор — в заказе</span>
          <Link to={`/orders/${order.id}`} className="link-arrow">
            Рассчитать возврат <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </article>
  );
}

function DraftCard({ order }) {
  return (
    <article className="draft-card">
      <div>
        <span className="kicker">Черновик · не оплачен · каюта не забронирована</span>
        <h3>{order.cruise.routeName}</h3>
        <p className="muted">
          {formatDateRange(order.cruise.departureDate, order.cruise.returnDate)} ·{' '}
          {order.passengersCount} взрослых · от {formatMoney(order.total)}
        </p>
      </div>
      <Link to={`/orders/${order.id}`} className="btn btn-outline">
        Продолжить выбор <span className="arrow">→</span>
      </Link>
    </article>
  );
}

function TripsTab() {
  const orders = useQuery({
    queryKey: ['orders', 'my'],
    queryFn: () => api.get('/orders/my')
  });

  if (orders.isLoading) return <Loading label="Загружаем заказы…" />;
  if (orders.isError) return <ErrorBox error={orders.error} onRetry={() => orders.refetch()} />;

  const paid = orders.data.items.filter((order) => order.status === 'paid');
  const pending = orders.data.items.filter((order) => order.status === 'pending');

  return (
    <div className="trips">
      <div className="trips-head">
        <h2>Предстоящее путешествие</h2>
      </div>

      {paid.length === 0 && pending.length === 0 && (
        <EmptyState
          icon={<ListOrdered size={26} />}
          title="Пока нет бронирований"
          text="Выберите круиз в каталоге и забронируйте каюту."
          action={
            <Link to="/cruises" className="btn btn-primary">
              Перейти в каталог
            </Link>
          }
        />
      )}

      {paid.map((order) => (
        <TravelCard key={order.id} order={order} />
      ))}

      {pending.map((order) => (
        <DraftCard key={order.id} order={order} />
      ))}
    </div>
  );
}

function DraftsTab() {
  const orders = useQuery({
    queryKey: ['orders', 'my'],
    queryFn: () => api.get('/orders/my')
  });

  if (orders.isLoading) return <Loading label="Загружаем черновики…" />;
  if (orders.isError) return <ErrorBox error={orders.error} onRetry={() => orders.refetch()} />;

  const pending = orders.data.items.filter((order) => order.status === 'pending');
  if (pending.length === 0) {
    return (
      <EmptyState
        icon={<ListOrdered size={26} />}
        title="Черновиков нет"
        text="Неоплаченные брони появляются здесь и действуют 30 минут."
        action={
          <Link to="/cruises" className="btn btn-outline">
            Выбрать круиз
          </Link>
        }
      />
    );
  }

  return (
    <div className="trips">
      <div className="trips-head">
        <h2>Черновики</h2>
        <span className="hint">Каюта удерживается 30 минут после оформления</span>
      </div>
      {pending.map((order) => (
        <DraftCard key={order.id} order={order} />
      ))}
    </div>
  );
}

function ProfileTab() {
  const { user, updateUser } = useAuth();
  const [profileMessage, setProfileMessage] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: user.fullName, phone: user.phone || '' }
  });

  const passwordForm = useForm({ resolver: zodResolver(passwordSchema) });

  const saveProfile = useMutation({
    mutationFn: (values) => api.patch('/profile', values),
    onSuccess: (data) => {
      updateUser(data.user);
      setProfileMessage('Профиль обновлён');
      setTimeout(() => setProfileMessage(''), 3000);
    }
  });

  const changePassword = useMutation({
    mutationFn: (values) =>
      api.post('/profile/password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword
      }),
    onSuccess: () => {
      passwordForm.reset();
      setPasswordMessage('Пароль изменён, остальные сессии завершены');
      setTimeout(() => setPasswordMessage(''), 4000);
    }
  });

  return (
    <div className="account-panels">
      <div className="trips-head">
        <h2>Личные данные</h2>
      </div>

      <section className="panel">
        <h3>Профиль</h3>
        <form
          className="form-stack"
          onSubmit={profileForm.handleSubmit((values) => saveProfile.mutate(values))}
        >
          <label className="fld">
            <span>ФИО</span>
            <input {...profileForm.register('fullName')} />
            {profileForm.formState.errors.fullName && (
              <small className="field-error">{profileForm.formState.errors.fullName.message}</small>
            )}
          </label>
          <label className="fld">
            <span>E-mail</span>
            <input value={user.email} disabled />
            <small className="hint">E-mail изменяется через поддержку</small>
          </label>
          <label className="fld">
            <span>Телефон</span>
            <input placeholder="+7 900 000-00-00" {...profileForm.register('phone')} />
          </label>
          {saveProfile.isError && <p className="form-error">{saveProfile.error.message}</p>}
          {profileMessage && <p className="form-success">{profileMessage}</p>}
          <button type="submit" className="btn btn-primary" disabled={saveProfile.isPending}>
            Сохранить профиль
          </button>
        </form>
      </section>

      <section className="panel">
        <h3>
          <KeyRound size={17} /> Смена пароля
        </h3>
        <form
          className="form-stack"
          onSubmit={passwordForm.handleSubmit((values) => changePassword.mutate(values))}
        >
          <label className="fld">
            <span>Текущий пароль</span>
            <input type="password" autoComplete="current-password" {...passwordForm.register('currentPassword')} />
            {passwordForm.formState.errors.currentPassword && (
              <small className="field-error">{passwordForm.formState.errors.currentPassword.message}</small>
            )}
          </label>
          <label className="fld">
            <span>Новый пароль</span>
            <input type="password" autoComplete="new-password" {...passwordForm.register('newPassword')} />
            {passwordForm.formState.errors.newPassword && (
              <small className="field-error">{passwordForm.formState.errors.newPassword.message}</small>
            )}
          </label>
          <label className="fld">
            <span>Повторите новый пароль</span>
            <input type="password" autoComplete="new-password" {...passwordForm.register('confirm')} />
            {passwordForm.formState.errors.confirm && (
              <small className="field-error">{passwordForm.formState.errors.confirm.message}</small>
            )}
          </label>
          {changePassword.isError && <p className="form-error">{changePassword.error.message}</p>}
          {passwordMessage && <p className="form-success">{passwordMessage}</p>}
          <button type="submit" className="btn btn-outline" disabled={changePassword.isPending}>
            Изменить пароль
          </button>
        </form>
      </section>

      <DeleteAccountPanel />
    </div>
  );
}

function DeleteAccountPanel() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const remove = useMutation({
    mutationFn: () => api.delete('/profile', { password }),
    onSuccess: () => window.location.assign('/')
  });

  return (
    <section className="panel panel-danger">
      <h3>
        <Trash2 size={17} /> Удаление учётной записи
      </h3>
      <p className="muted">
        Учётная запись и связанные персональные данные будут удалены безвозвратно
        в соответствии с требованиями 152-ФЗ.
      </p>
      {!open ? (
        <button type="button" className="btn btn-danger-ghost" onClick={() => setOpen(true)}>
          Удалить учётную запись
        </button>
      ) : (
        <form
          className="form-stack"
          onSubmit={(event) => {
            event.preventDefault();
            remove.mutate();
          }}
        >
          <label className="fld">
            <span>Подтвердите паролем</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          {remove.isError && <p className="form-error">{remove.error.message}</p>}
          <div className="button-row">
            <button type="submit" className="btn btn-danger" disabled={remove.isPending}>
              Удалить безвозвратно
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              Отмена
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function NotificationsTab() {
  const queryClient = useQueryClient();
  const notifications = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications')
  });

  const read = useMutation({
    mutationFn: (id) => api.post(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] })
  });

  const readAll = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] })
  });

  if (notifications.isLoading) return <Loading label="Загружаем уведомления…" />;
  if (notifications.isError) {
    return <ErrorBox error={notifications.error} onRetry={() => notifications.refetch()} />;
  }
  if (!notifications.data?.items.length) {
    return (
      <EmptyState
        icon={<Bell size={26} />}
        title="Уведомлений нет"
        text="Здесь появятся статусы заказов и изменения расписания."
      />
    );
  }

  return (
    <div className="notifications">
      <div className="trips-head">
        <h2>Уведомления</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => readAll.mutate()}>
          Прочитать все
        </button>
      </div>
      {notifications.data.items.map((item) => (
        <article key={item.id} className={`notification ${item.read ? '' : 'unread'}`}>
          <span className="notification-icon">
            <Bell size={16} />
          </span>
          <div className="notification-copy">
            <strong>{item.title}</strong>
            <p>{item.message}</p>
            <small>{formatDateTime(item.createdAt)}</small>
          </div>
          {!item.read && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => read.mutate(item.id)}>
              Прочитано
            </button>
          )}
        </article>
      ))}
    </div>
  );
}

export default function AccountPage() {
  const { user, logout } = useAuth();
  const [params, setParams] = useSearchParams();
  const orders = useQuery({
    queryKey: ['orders', 'my'],
    queryFn: () => api.get('/orders/my'),
    retry: false
  });

  const paidCount = orders.data?.items.filter((order) => order.status === 'paid').length ?? 0;
  const draftCount = orders.data?.items.filter((order) => order.status === 'pending').length ?? 0;

  const TABS = [
    { id: 'trips', label: 'Мои поездки', count: paidCount },
    { id: 'drafts', label: 'Черновики', count: draftCount },
    { id: 'notifications', label: 'Уведомления', icon: <Bell size={16} /> },
    { id: 'profile', label: 'Личные данные' },
    { id: 'security', label: 'Безопасность' }
  ];

  const tab = TABS.some((item) => item.id === params.get('tab')) ? params.get('tab') : 'trips';

  const setTab = (id) => {
    const next = new URLSearchParams(params);
    next.set('tab', id);
    setParams(next);
  };

  const firstName = String(user.fullName || '').split(' ')[1] || String(user.fullName || '').split(' ')[0];

  return (
    <div className="page account-page">
      <div className="shell">
        <header className="account-head">
          <div>
            <span className="eyebrow">Личный кабинет</span>
            <h1>{firstName}, река ждёт</h1>
            <p className="lead">Ваши бронирования, документы и планы.</p>
          </div>
          <button type="button" className="btn btn-outline" onClick={logout}>
            Выйти
          </button>
        </header>

        <div className="account-layout">
          <aside className="account-nav">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={tab === item.id ? 'active' : ''}
                onClick={() => setTab(item.id)}
              >
                {item.icon} {item.label}
                {item.count > 0 && <span className="count">{item.count}</span>}
              </button>
            ))}

            <div className="account-mail">
              <span>{user.email}</span>
              <small>
                Почта подтверждена <span className="ok">✓</span>
              </small>
            </div>

            {user.role === 'operator' && (
              <Link to="/operator" className="btn btn-outline btn-sm btn-block">
                <Ship size={15} /> Кабинет оператора
              </Link>
            )}
          </aside>

          <div className="account-content">
            {(tab === 'trips' || tab === 'drafts') && tab === 'trips' && <TripsTab />}
            {tab === 'drafts' && <DraftsTab />}
            {tab === 'profile' && <ProfileTab />}
            {tab === 'security' && (
              <div className="account-panels">
                <div className="trips-head">
                  <h2>Безопасность</h2>
                </div>
                <SecurityPanel />
              </div>
            )}
            {tab === 'notifications' && <NotificationsTab />}
          </div>
        </div>
      </div>
    </div>
  );
}

function SecurityPanel() {
  const { user } = useAuth();
  return (
    <>
      <section className="panel">
        <h3>Учётная запись</h3>
        <div className="estimate">
          <div className="estimate-row">
            <span>Электронная почта</span>
            <span>{user.email}</span>
          </div>
          <div className="estimate-row">
            <span>Роль</span>
            <span>{user.role === 'operator' ? 'Оператор' : 'Пассажир'}</span>
          </div>
          <div className="estimate-row">
            <span>Защита пароля</span>
            <span>Argon2id</span>
          </div>
        </div>
      </section>
      <ProfileTab />
    </>
  );
}
