import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Bell,
  CalendarDays,
  Download,
  KeyRound,
  ListOrdered,
  LockKeyhole,
  Mail,
  Ship,
  Trash2,
  UserRound
} from 'lucide-react';
import { api, downloadFile } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { EmptyState, ErrorBox, Loading, StatusBadge } from '../components/Ui.jsx';
import {
  formatDateRange,
  formatDateTime,
  formatMoney,
  initials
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
      .regex(/[A-Za-zА-Яа-я]/, 'Добавьте букву')
      .regex(/\d/, 'Добавьте цифру'),
    confirm: z.string()
  })
  .refine((data) => data.newPassword === data.confirm, {
    message: 'Пароли не совпадают',
    path: ['confirm']
  });

function ProfileTab() {
  const { user, updateUser } = useAuth();
  const [profileMessage, setProfileMessage] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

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

  const deleteAccount = useMutation({
    mutationFn: (values) => api.delete('/profile', values),
    onSuccess: () => window.location.assign('/')
  });

  return (
    <div className="account-grid">
      <section className="panel">
        <h2>Профиль</h2>
        <form
          className="form-stack"
          onSubmit={profileForm.handleSubmit((values) => saveProfile.mutate(values))}
        >
          <label className="field">
            <span>ФИО</span>
            <input {...profileForm.register('fullName')} />
            {profileForm.formState.errors.fullName && (
              <small className="field-error">{profileForm.formState.errors.fullName.message}</small>
            )}
          </label>
          <label className="field">
            <span>E-mail</span>
            <input value={user.email} disabled />
            <small className="muted">E-mail изменяется через поддержку</small>
          </label>
          <label className="field">
            <span>Телефон</span>
            <input placeholder="+7 900 000-00-00" {...profileForm.register('phone')} />
          </label>
          {saveProfile.isError && <p className="form-error">{saveProfile.error.message}</p>}
          {profileMessage && <p className="form-success">{profileMessage}</p>}
          <button type="submit" className="button button-primary" disabled={saveProfile.isPending}>
            Сохранить профиль
          </button>
        </form>
      </section>

      <section className="panel">
        <h2><KeyRound size={19} /> Смена пароля</h2>
        <form
          className="form-stack"
          onSubmit={passwordForm.handleSubmit((values) => changePassword.mutate(values))}
        >
          <label className="field">
            <span>Текущий пароль</span>
            <input type="password" autoComplete="current-password" {...passwordForm.register('currentPassword')} />
            {passwordForm.formState.errors.currentPassword && (
              <small className="field-error">{passwordForm.formState.errors.currentPassword.message}</small>
            )}
          </label>
          <label className="field">
            <span>Новый пароль</span>
            <input type="password" autoComplete="new-password" {...passwordForm.register('newPassword')} />
            {passwordForm.formState.errors.newPassword && (
              <small className="field-error">{passwordForm.formState.errors.newPassword.message}</small>
            )}
          </label>
          <label className="field">
            <span>Повторите новый пароль</span>
            <input type="password" autoComplete="new-password" {...passwordForm.register('confirm')} />
            {passwordForm.formState.errors.confirm && (
              <small className="field-error">{passwordForm.formState.errors.confirm.message}</small>
            )}
          </label>
          {changePassword.isError && <p className="form-error">{changePassword.error.message}</p>}
          {passwordMessage && <p className="form-success">{passwordMessage}</p>}
          <button type="submit" className="button button-secondary" disabled={changePassword.isPending}>
            Изменить пароль
          </button>
        </form>
      </section>

      <section className="panel panel-danger">
        <h2><Trash2 size={18} /> Удаление учётной записи</h2>
        <p className="muted">
          Учётная запись и связанные персональные данные будут удалены безвозвратно
          в соответствии с требованиями 152-ФЗ.
        </p>
        {!deleteOpen ? (
          <button type="button" className="button button-danger-ghost" onClick={() => setDeleteOpen(true)}>
            Удалить учётную запись
          </button>
        ) : (
          <DeleteAccountForm
            pending={deleteAccount.isPending}
            error={deleteAccount.error}
            onCancel={() => setDeleteOpen(false)}
            onSubmit={(password) => deleteAccount.mutate({ password })}
          />
        )}
      </section>
    </div>
  );
}

function DeleteAccountForm({ pending, error, onCancel, onSubmit }) {
  const [password, setPassword] = useState('');
  return (
    <form
      className="form-stack"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(password);
      }}
    >
      <label className="field">
        <span>Подтвердите паролем</span>
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </label>
      {error && <p className="form-error">{error.message}</p>}
      <div className="button-row">
        <button type="submit" className="button button-danger" disabled={pending}>
          Удалить безвозвратно
        </button>
        <button type="button" className="button button-ghost" onClick={onCancel}>
          Отмена
        </button>
      </div>
    </form>
  );
}

function OrdersTab() {
  const queryClient = useQueryClient();
  const [downloading, setDownloading] = useState(null);
  const orders = useQuery({
    queryKey: ['orders', 'my'],
    queryFn: () => api.get('/orders/my')
  });

  const cancel = useMutation({
    mutationFn: (id) => api.post(`/orders/${id}/cancel`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['orders'] })
  });

  const download = async (order) => {
    setDownloading(order.id);
    try {
      await downloadFile(`/orders/${order.id}/voucher`, `voucher-${order.voucher.number}.pdf`);
    } finally {
      setDownloading(null);
    }
  };

  if (orders.isLoading) return <Loading label="Загружаем заказы…" />;
  if (orders.isError) return <ErrorBox error={orders.error} onRetry={() => orders.refetch()} />;

  if (!orders.data?.items.length) {
    return (
      <EmptyState
        icon={<ListOrdered size={30} />}
        title="Заказов пока нет"
        text="Выберите круиз в каталоге и забронируйте каюту."
        action={<Link to="/cruises" className="button button-primary">Перейти в каталог</Link>}
      />
    );
  }

  return (
    <div className="orders-list">
      {orders.data.items.map((order) => (
        <article key={order.id} className="order-row">
          <div className="order-row-media">
            <img
              src={order.cruise.photoUrl || '/images/hero-volga.jpg'}
              alt={order.cruise.shipName}
              onError={(event) => {
                event.currentTarget.src = '/images/hero-volga.jpg';
              }}
            />
          </div>
          <div className="order-row-main">
            <div className="order-row-head">
              <span className="muted">Заказ №{order.id}</span>
              <StatusBadge status={order.status} />
            </div>
            <h3>{order.cruise.routeName}</h3>
            <div className="order-meta">
              <span><Ship size={14} /> {order.cruise.shipName}</span>
              <span><CalendarDays size={14} /> {formatDateRange(order.cruise.departureDate, order.cruise.returnDate)}</span>
              <span>Каюта {order.cabin.number} · {order.passengersCount} чел.</span>
            </div>
          </div>
          <div className="order-row-side">
            <strong>{formatMoney(order.total)}</strong>
            <div className="order-actions">
              <Link to={`/orders/${order.id}`} className="button button-secondary button-sm">
                Детали
              </Link>
              {order.voucher && (
                <button
                  type="button"
                  className="button button-ghost button-sm"
                  onClick={() => download(order)}
                  disabled={downloading === order.id}
                >
                  <Download size={15} /> Ваучер
                </button>
              )}
              {['pending', 'paid'].includes(order.status) && (
                <button
                  type="button"
                  className="button button-ghost button-sm"
                  onClick={() => {
                    if (window.confirm('Отменить заказ?')) cancel.mutate(order.id);
                  }}
                >
                  Отменить
                </button>
              )}
            </div>
          </div>
        </article>
      ))}
    </div>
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
    return <EmptyState icon={<Bell size={30} />} title="Уведомлений нет" text="Здесь появятся статусы заказов и расписания." />;
  }

  return (
    <div className="notifications-list">
      <div className="notifications-head">
        <span>Непрочитанных: {notifications.data.unread}</span>
        <button type="button" className="button button-ghost button-sm" onClick={() => readAll.mutate()}>
          Прочитать все
        </button>
      </div>
      {notifications.data.items.map((item) => (
        <article key={item.id} className={`notification ${item.read ? '' : 'unread'}`}>
          <span className="notification-icon">
            {item.type === 'payment' ? <LockKeyhole size={18} /> : <Bell size={18} />}
          </span>
          <div className="notification-copy">
            <strong>{item.title}</strong>
            <p>{item.message}</p>
            <small>{formatDateTime(item.createdAt)}</small>
          </div>
          {!item.read && (
            <button type="button" className="button button-ghost button-sm" onClick={() => read.mutate(item.id)}>
              Прочитано
            </button>
          )}
        </article>
      ))}
    </div>
  );
}

const TABS = [
  { id: 'orders', label: 'Заказы', icon: <ListOrdered size={17} /> },
  { id: 'profile', label: 'Профиль', icon: <UserRound size={17} /> },
  { id: 'notifications', label: 'Уведомления', icon: <Bell size={17} /> }
];

export default function AccountPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((item) => item.id === params.get('tab')) ? params.get('tab') : 'orders';

  const setTab = (id) => {
    const next = new URLSearchParams(params);
    next.set('tab', id);
    setParams(next);
  };

  return (
    <div className="page account-page">
      <div className="container">
        <div className="account-header">
          <div className="account-identity">
            <span className="avatar avatar-lg">{initials(user.fullName)}</span>
            <div>
              <span className="eyebrow">Личный кабинет</span>
              <h1>{user.fullName}</h1>
              <p className="muted">
                <Mail size={14} /> {user.email} · {user.role === 'operator' ? 'Оператор' : 'Пассажир'}
              </p>
            </div>
          </div>
          {user.role === 'operator' && (
            <Link to="/operator" className="button button-secondary">Панель оператора</Link>
          )}
        </div>

        <div className="tabs">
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
        </div>

        {tab === 'orders' && <OrdersTab />}
        {tab === 'profile' && <ProfileTab />}
        {tab === 'notifications' && <NotificationsTab />}
      </div>
    </div>
  );
}
