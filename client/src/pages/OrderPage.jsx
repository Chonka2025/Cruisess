import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  CalendarDays,
  CreditCard,
  Download,
  LockKeyhole,
  MapPin,
  Ship,
  Ticket,
  Users
} from 'lucide-react';
import { api, downloadFile } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import PriceBreakdown from '../components/PriceBreakdown.jsx';
import { ErrorBox, Loading, StatusBadge } from '../components/Ui.jsx';
import {
  formatDateRange,
  formatDateTime,
  formatMoney,
  orderStatus
} from '../utils/format.js';

const paySchema = z.object({
  cardNumber: z
    .string()
    .transform((value) => value.replace(/\s+/g, ''))
    .pipe(z.string().regex(/^\d{16}$/, 'Введите 16 цифр карты')),
  holder: z.string().trim().min(3, 'Укажите держателя карты'),
  expiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Формат ММ/ГГ'),
  cvv: z.string().regex(/^\d{3,4}$/, 'CVV: 3–4 цифры')
});

export default function OrderPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [downloading, setDownloading] = useState(false);
  const [payError, setPayError] = useState('');

  const orderQuery = useQuery({
    queryKey: ['order', id],
    queryFn: () => api.get(`/orders/${id}`)
  });

  const paymentForm = useForm({
    resolver: zodResolver(paySchema),
    defaultValues: {
      cardNumber: '4242 4242 4242 4242',
      holder: user?.fullName?.toUpperCase() || '',
      expiry: '12/28',
      cvv: '123'
    }
  });

  const pay = useMutation({
    mutationFn: (values) => api.post(`/orders/${id}/pay`, values),
    onSuccess: (data) => {
      setPayError('');
      queryClient.setQueryData(['order', id], data);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (error) => setPayError(error.message)
  });

  const cancel = useMutation({
    mutationFn: () => api.post(`/orders/${id}/cancel`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    }
  });

  if (orderQuery.isLoading) return <Loading label="Загружаем заказ…" />;
  if (orderQuery.isError) {
    return <ErrorBox error={orderQuery.error} onRetry={() => orderQuery.refetch()} />;
  }

  const order = orderQuery.data.order;
  const status = orderStatus(order.status);
  const isOwner = order.user.id === user?.id;
  const canPay = isOwner && order.status === 'pending';

  const download = async () => {
    setDownloading(true);
    try {
      await downloadFile(`/orders/${order.id}/voucher`, `voucher-${order.voucher.number}.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="page order-page">
      <div className="container">
        <Link to="/account?tab=orders" className="back-link">
          <ArrowLeft size={16} /> К моим заказам
        </Link>

        <div className="order-header">
          <div>
            <span className="eyebrow">Заказ №{order.id} от {formatDateTime(order.createdAt)}</span>
            <h1>{order.cruise.route.name}</h1>
            <div className="order-meta">
              <span><Ship size={15} /> {order.cruise.ship.name} · {order.cruise.ship.shipClass}</span>
              <span><CalendarDays size={15} /> {formatDateRange(order.cruise.departureDate, order.cruise.returnDate)}</span>
              <span><MapPin size={15} /> {order.cruise.route.river}</span>
              <span><Users size={15} /> {order.passengersCount} чел.</span>
            </div>
          </div>
          <StatusBadge status={order.status} />
        </div>

        <div className="order-layout">
          <div className="order-main">
            <section className="panel">
              <h2>Состав заказа</h2>
              <div className="order-cabin">
                <div>
                  <span className="muted">Каюта</span>
                  <strong>№ {order.cabin.number} · {order.cabin.category}</strong>
                  <span>{order.cabin.deck} · {order.cabin.hasBalcony ? 'с балконом' : 'без балкона'} · до {order.cabin.capacity} чел.</span>
                </div>
                <div>
                  <span className="muted">Пассажиры</span>
                  <strong>{order.passengersCount} чел.</strong>
                </div>
              </div>

              {order.services.length > 0 && (
                <table className="services-table">
                  <thead>
                    <tr>
                      <th>Услуга</th>
                      <th>Кол-во</th>
                      <th>Цена</th>
                      <th>Сумма</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.services.map((service) => (
                      <tr key={service.serviceId}>
                        <td>{service.name}</td>
                        <td>{service.quantity}</td>
                        <td>{formatMoney(service.unitPrice)}</td>
                        <td>{formatMoney(service.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            {canPay && (
              <section className="panel payment-panel">
                <div className="panel-head">
                  <h2><CreditCard size={20} /> Оплата</h2>
                  <span className="status status-warning">Резерв до {formatDateTime(order.expiresAt)}</span>
                </div>
                <p className="muted">
                  Реквизиты карты обрабатываются платёжным шлюзом и не сохраняются
                  на сервере приложения.
                </p>

                <form
                  className="form-stack"
                  onSubmit={paymentForm.handleSubmit((values) => pay.mutate(values))}
                >
                  <label className="field">
                    <span>Номер карты</span>
                    <input inputMode="numeric" autoComplete="cc-number" {...paymentForm.register('cardNumber')} />
                    {paymentForm.formState.errors.cardNumber && (
                      <small className="field-error">{paymentForm.formState.errors.cardNumber.message}</small>
                    )}
                  </label>
                  <label className="field">
                    <span>Держатель карты</span>
                    <input autoComplete="cc-name" placeholder="IVAN IVANOV" {...paymentForm.register('holder')} />
                    {paymentForm.formState.errors.holder && (
                      <small className="field-error">{paymentForm.formState.errors.holder.message}</small>
                    )}
                  </label>
                  <div className="field-row">
                    <label className="field">
                      <span>Срок действия</span>
                      <input autoComplete="cc-exp" placeholder="ММ/ГГ" {...paymentForm.register('expiry')} />
                      {paymentForm.formState.errors.expiry && (
                        <small className="field-error">{paymentForm.formState.errors.expiry.message}</small>
                      )}
                    </label>
                    <label className="field">
                      <span>CVV</span>
                      <input type="password" autoComplete="cc-csc" inputMode="numeric" maxLength={4} {...paymentForm.register('cvv')} />
                      {paymentForm.formState.errors.cvv && (
                        <small className="field-error">{paymentForm.formState.errors.cvv.message}</small>
                      )}
                    </label>
                  </div>

                  <div className="test-cards">
                    <LockKeyhole size={15} />
                    <span>
                      Тестовые карты: <code>4242 4242 4242 4242</code> — успех,
                      <code>4000 0000 0000 0002</code> — отказ.
                    </span>
                  </div>

                  {payError && <p className="form-error">{payError}</p>}

                  <button type="submit" className="button button-primary button-lg" disabled={pay.isPending}>
                    {pay.isPending ? 'Проводим платёж…' : `Оплатить ${formatMoney(order.totals.total)}`}
                  </button>
                </form>
              </section>
            )}

            {order.status === 'paid' && order.voucher && (
              <section className="panel voucher-panel">
                <Ticket size={28} />
                <div>
                  <h2>Электронный ваучер</h2>
                  <p>
                    Ваучер <strong>{order.voucher.number}</strong> сформирован
                    {order.voucher.status === 'sent' ? ' и отправлен на e-mail.' : '.'}
                  </p>
                  <button type="button" className="button button-primary" onClick={download} disabled={downloading}>
                    <Download size={17} /> {downloading ? 'Скачиваем…' : 'Скачать PDF'}
                  </button>
                </div>
              </section>
            )}

            {['cancelled', 'refunded'].includes(order.status) && (
              <section className={`notice ${order.status === 'refunded' ? 'notice-success' : 'notice-error'}`}>
                <div>
                  <strong>{order.status === 'refunded' ? 'Возврат оформлен' : 'Заказ отменён'}</strong>
                  <p>
                    {order.status === 'refunded'
                      ? 'Средства возвращаются на карту в срок до 10 рабочих дней.'
                      : 'Резерв каюты снят, места снова доступны для бронирования.'}
                  </p>
                </div>
              </section>
            )}
          </div>

          <aside className="order-aside">
            <section className="panel">
              <h2>Стоимость</h2>
              <PriceBreakdown totals={order.totals} promoCode={order.promoCode} />
            </section>

            <section className="panel">
              <h2>Статус</h2>
              <p className={`status-line status-${status.tone}`}>{status.label}</p>
              {order.payment && (
                <p className="muted small">
                  Платёж {order.payment.providerPaymentId} · {order.payment.status}
                  {order.payment.failureReason ? ` (${order.payment.failureReason})` : ''}
                </p>
              )}
              {['pending', 'paid'].includes(order.status) && (
                <button
                  type="button"
                  className="button button-ghost button-block"
                  onClick={() => {
                    if (window.confirm('Отменить заказ?')) cancel.mutate();
                  }}
                  disabled={cancel.isPending}
                >
                  {cancel.isPending ? 'Отменяем…' : 'Отменить заказ'}
                </button>
              )}
            </section>

            <section className="panel">
              <h2>Пассажир</h2>
              <p><strong>{order.user.fullName}</strong></p>
              <p className="muted">{order.user.email}</p>
              <p className="muted">{order.user.phone || 'Телефон не указан'}</p>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
