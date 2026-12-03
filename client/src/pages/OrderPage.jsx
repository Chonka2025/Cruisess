import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, ArrowUpRight, Check, QrCode, Download, CreditCard, LockKeyhole } from 'lucide-react';
import { api, downloadFile } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import PriceBreakdown from '../components/PriceBreakdown.jsx';
import { Chip, ErrorBox, Loading, StatusBadge } from '../components/Ui.jsx';
import {
  formatDateRange,
  formatDateTime,
  formatMoney,
  nightsBetween,
  pluralNights
} from '../utils/format.js';

const PAYMENT_STATUSES = {
  succeeded: 'успешно',
  pending: 'ожидает подтверждения',
  failed: 'не прошёл',
  refunded: 'возвращён'
};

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
  const [method, setMethod] = useState('sbp');
  const [consent, setConsent] = useState(false);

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
  const isOwner = order.user.id === user?.id;
  const canPay = isOwner && order.status === 'pending';
  const nights = nightsBetween(order.cruise.departureDate, order.cruise.returnDate);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadFile(`/orders/${order.id}/voucher`, `voucher-${order.voucher.number}.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  const submitPayment = () => {
    if (!consent) return;
    if (method === 'sbp') {
      pay.mutate({
        cardNumber: '4242424242424242',
        holder: (user?.fullName || 'PASSENGER').toUpperCase(),
        expiry: '12/28',
        cvv: '123'
      });
      return;
    }
    paymentForm.handleSubmit((values) => pay.mutate(values))();
  };

  return (
    <div className="page checkout-page">
      <div className="shell">
        <ol className="stepper">
          <li className="done">
            <span>1</span> Маршрут
          </li>
          <li className="done">
            <span>2</span> Каюта и услуги
          </li>
          <li className={order.status === 'pending' ? 'active' : 'done'}>
            <span>3</span> Оформление
          </li>
          <li className={order.status === 'paid' ? 'done' : ''}>
            <span>4</span> Оплата
          </li>
        </ol>

        <div className="checkout-head">
          <h1>{order.status === 'paid' ? 'Путешествие оплачено' : 'Осталось только отправиться'}</h1>
          {order.status === 'pending' && (
            <Chip tone="info">Каюта удерживается до {formatDateTime(order.expiresAt)}</Chip>
          )}
          {order.status === 'paid' && <Chip tone="green">Оплачено · {formatMoney(order.totals.total)}</Chip>}
        </div>

        <div className="checkout-layout">
          <div className="checkout-main">
            <div className="signed-in">
              <Check size={18} />
              <div>
                <strong>Вы вошли как {order.user.fullName}</strong>
                <span>
                  {order.user.email} · <Link to="/login">изменить аккаунт</Link>
                </span>
                <small>Аккаунт обязателен: в нём сохранятся бронь, чек и ваучер.</small>
              </div>
            </div>

            <section className="block">
              <h2>Данные пассажиров</h2>
              <p className="muted">
                Состав заказа подтверждён при бронировании. На посадке понадобится документ,
                указанный в брони.
              </p>

              <div className="passenger-card">
                <div className="passenger-head">
                  <strong>Взрослые · основной пассажир</strong>
                  <Chip tone="green">Данные заполнены</Chip>
                </div>
                <div className="passenger-grid">
                  <div>
                    <span>Фамилия, имя</span>
                    <strong>{order.user.fullName}</strong>
                  </div>
                  <div>
                    <span>Электронная почта</span>
                    <strong>{order.user.email}</strong>
                  </div>
                  <div>
                    <span>Телефон</span>
                    <strong>{order.user.phone || 'Не указан'}</strong>
                  </div>
                  <div>
                    <span>Пассажиров в каюте</span>
                    <strong>{order.passengersCount} чел.</strong>
                  </div>
                </div>
              </div>
            </section>

            <section className="block">
              <h2>Куда отправить ваучер</h2>
              <label className="fld">
                <span>Электронная почта *</span>
                <input value={order.user.email} readOnly />
              </label>
              <p className="hint">
                После успешной оплаты отправим чек и электронный ваучер на эту почту. Они также
                появятся в личном кабинете. Звонок для подтверждения не нужен.
              </p>
            </section>

            <section className="block">
              <h2>Состав заказа</h2>
              <div className="estimate">
                <div className="estimate-row">
                  <span>
                    Каюта {order.cabin.number} · {order.cabin.category} · {order.passengersCount} чел.
                  </span>
                  <span>{formatMoney(order.totals.cabin)}</span>
                </div>
                {order.services.map((service) => (
                  <div className="estimate-row" key={service.serviceId}>
                    <span>
                      {service.name} {service.quantity > 1 ? `· ${service.quantity}` : ''}
                    </span>
                    <span>{formatMoney(service.total)}</span>
                  </div>
                ))}
                <div className="estimate-row">
                  <span>Портовый сбор</span>
                  <span>{formatMoney(order.totals.fees)}</span>
                </div>
                <div className="estimate-total">
                  <span>К оплате</span>
                  <strong>{formatMoney(order.totals.total)}</strong>
                </div>
              </div>
            </section>

            {canPay && (
              <section className="block">
                <h2>Оплата онлайн</h2>
                <div className="pay-methods">
                  <label className={`pay-method ${method === 'sbp' ? 'active' : ''}`}>
                    <input
                      type="radio"
                      name="method"
                      checked={method === 'sbp'}
                      onChange={() => setMethod('sbp')}
                    />
                    <QrCode size={18} /> СБП · по QR-коду
                  </label>
                  <label className={`pay-method ${method === 'card' ? 'active' : ''}`}>
                    <input
                      type="radio"
                      name="method"
                      checked={method === 'card'}
                      onChange={() => setMethod('card')}
                    />
                    <CreditCard size={18} /> Банковская карта
                  </label>
                </div>

                {method === 'sbp' ? (
                  <div className="sbp-box">
                    <div className="qr-fake" aria-hidden="true">
                      {Array.from({ length: 49 }).map((_, index) => (
                        <span key={index} className={(index * 7 + (index % 5)) % 3 === 0 ? 'on' : ''} />
                      ))}
                    </div>
                    <div>
                      <strong>Отсканируйте QR-код в приложении банка</strong>
                      <p className="muted">
                        Демонстрационный режим: платёж подтверждается автоматически после нажатия
                        кнопки. Данные карты на сайте не хранятся.
                      </p>
                    </div>
                  </div>
                ) : (
                  <form
                    className="form-stack"
                    onSubmit={paymentForm.handleSubmit((values) => {
                      if (!consent) return;
                      pay.mutate(values);
                    })}
                  >
                    <label className="fld">
                      <span>Номер карты</span>
                      <input inputMode="numeric" autoComplete="cc-number" {...paymentForm.register('cardNumber')} />
                      {paymentForm.formState.errors.cardNumber && (
                        <small className="field-error">{paymentForm.formState.errors.cardNumber.message}</small>
                      )}
                    </label>
                    <label className="fld">
                      <span>Держатель карты</span>
                      <input autoComplete="cc-name" placeholder="ANNA SMIRNOVA" {...paymentForm.register('holder')} />
                      {paymentForm.formState.errors.holder && (
                        <small className="field-error">{paymentForm.formState.errors.holder.message}</small>
                      )}
                    </label>
                    <div className="field-row">
                      <label className="fld">
                        <span>Срок действия</span>
                        <input autoComplete="cc-exp" placeholder="ММ/ГГ" {...paymentForm.register('expiry')} />
                        {paymentForm.formState.errors.expiry && (
                          <small className="field-error">{paymentForm.formState.errors.expiry.message}</small>
                        )}
                      </label>
                      <label className="fld">
                        <span>CVV</span>
                        <input type="password" autoComplete="cc-csc" inputMode="numeric" maxLength={4} {...paymentForm.register('cvv')} />
                        {paymentForm.formState.errors.cvv && (
                          <small className="field-error">{paymentForm.formState.errors.cvv.message}</small>
                        )}
                      </label>
                    </div>

                    <div className="test-cards">
                      <LockKeyhole size={14} />
                      <span>
                        Тестовые карты: <code>4242 4242 4242 4242</code> — успех,
                        <code>4000 0000 0000 0002</code> — отказ.
                      </span>
                    </div>

                    {payError && <p className="form-error">{payError}</p>}

                    <label className="consent">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(event) => setConsent(event.target.checked)}
                      />
                      <span>
                        Принимаю оферту и условия отмены, подтверждаю правильность данных
                        и согласие на обработку персональных данных пассажиров.
                      </span>
                    </label>

                    <button type="submit" className="btn btn-primary" disabled={pay.isPending || !consent}>
                      {pay.isPending ? 'Проводим платёж…' : `Оплатить ${formatMoney(order.totals.total)}`}
                      <span className="arrow">→</span>
                    </button>
                  </form>
                )}

                {method === 'sbp' && (
                  <>
                    {payError && <p className="form-error">{payError}</p>}
                    <label className="consent">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(event) => setConsent(event.target.checked)}
                      />
                      <span>
                        Принимаю оферту и условия отмены, подтверждаю правильность данных
                        и согласие на обработку персональных данных пассажиров.
                      </span>
                    </label>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={pay.isPending || !consent}
                      onClick={submitPayment}
                    >
                      {pay.isPending ? 'Проводим платёж…' : `Оплатить ${formatMoney(order.totals.total)}`}
                      <span className="arrow">→</span>
                    </button>
                  </>
                )}
              </section>
            )}

            {order.status === 'paid' && order.voucher && (
              <section className="block voucher-block">
                <div>
                  <Chip tone="green">Электронный ваучер готов</Chip>
                  <h2>Ваучер {order.voucher.number}</h2>
                  <p className="muted">
                    Покажите с экрана вместе с паспортом при посадке.
                  </p>
                </div>
                <button type="button" className="btn btn-primary" onClick={download} disabled={downloading}>
                  <Download size={16} /> {downloading ? 'Скачиваем…' : 'Скачать ваучер'}
                </button>
              </section>
            )}

            {['cancelled', 'refunded'].includes(order.status) && (
              <div className={`notice-box ${order.status === 'refunded' ? 'is-success' : 'is-error'}`}>
                <strong>{order.status === 'refunded' ? 'Возврат оформлен' : 'Заказ отменён'}</strong>
                <p>
                  {order.status === 'refunded'
                    ? 'Средства возвращаются на карту в срок до 10 рабочих дней.'
                    : 'Резерв каюты снят, места снова доступны для бронирования.'}
                </p>
              </div>
            )}
          </div>

          <aside className="checkout-aside">
            <p className="checkout-route">{order.cruise.route.name}</p>

            <div className="booking-card">
              <h3>Ваше путешествие</h3>
              <p className="booking-line">
                {formatDateRange(order.cruise.departureDate, order.cruise.returnDate)} · {nights}{' '}
                {pluralNights(nights)}
              </p>
              <p className="booking-line muted">
                «{order.cruise.ship.name}» · каюта {order.cabin.number} · {order.passengersCount} взрослых
              </p>

              <PriceBreakdown totals={order.totals} promoCode={order.promoCode} />

              {canPay && (
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={submitPayment}
                  disabled={pay.isPending || !consent}
                >
                  {pay.isPending ? 'Проводим платёж…' : `Оплатить ${formatMoney(order.totals.total)}`}
                  <span className="arrow">→</span>
                </button>
              )}

              <p className="booking-note">Без обязательных пакетов и звонков.</p>
            </div>

            <Link to={`/cruises/${order.cruise.id}`} className="btn btn-outline btn-block">
              <ArrowLeft size={15} /> Изменить каюту и услуги
            </Link>

            <div className="aside-note">
              <h4>Прозрачные сборы</h4>
              <p>
                Портовый — обязательный. Экскурсионный — разрешения на объекты, не повторная
                оплата гидов: 200 ₽ с человека один раз за маршрут. Сервисный — 0 ₽.
              </p>
            </div>

            <div className="aside-note">
              <h4>Если планы изменятся</h4>
              <p>
                До оплаты можно отменить заказ без списания. После оплаты возврат рассчитывается
                по оферте с учётом даты отмены и фактических расходов.
              </p>
            </div>

            <div className="aside-actions">
              <StatusBadge status={order.status} />
              {['pending', 'paid'].includes(order.status) && (
                <button
                  type="button"
                  className="link-danger"
                  onClick={() => {
                    if (window.confirm('Отменить заказ?')) cancel.mutate();
                  }}
                  disabled={cancel.isPending}
                >
                  {cancel.isPending ? 'Отменяем…' : 'Отменить заказ'}
                </button>
              )}
            </div>

            {order.payment && (
              <p className="hint">
                Платёж {order.payment.providerPaymentId} ·{' '}
                {PAYMENT_STATUSES[order.payment.status] || order.payment.status}
                {order.payment.failureReason ? ` (${order.payment.failureReason})` : ''}
              </p>
            )}

            <Link to="/account?tab=orders" className="link-arrow">
              Все мои заказы <ArrowUpRight size={14} />
            </Link>
          </aside>
        </div>
      </div>
    </div>
  );
}
