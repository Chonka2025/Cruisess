import crypto from 'node:crypto';
import { Router } from 'express';
import { many, one, withTransaction } from '../db/pool.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { audit } from '../utils/audit.js';
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
  paymentRequired
} from '../utils/errors.js';
import { calculatePrice } from '../services/pricing.js';
import { validatePromo } from '../services/promo.js';
import { expireStaleOrders, getBookedSeats } from '../services/availability.js';
import { buildVoucherPdf } from '../services/voucher.js';
import { sendVoucherEmail } from '../services/mailer.js';
import { mockPayment } from '../services/payments.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createOrderSchema,
  idParam,
  paySchema,
  quoteSchema
} from '../validators/schemas.js';

export const ordersRouter = Router();

// Расчёт стоимости доступен до входа в систему, остальные операции — только авторизованным.
ordersRouter.use((req, res, next) => {
  if (req.method === 'POST' && req.path === '/quote') return next();
  return authenticate(req, res, next);
});

const num = (value) => Number(value);

async function getServicesByIds(ids) {
  if (ids.length === 0) return [];
  return many(
    `SELECT id, name, category, price, charge_type
       FROM services
      WHERE id = ANY($1::bigint[]) AND active = true`,
    [ids]
  );
}

async function prepareQuote({ cruiseId, cabinId, passengers, services, promoCode }) {
  const cruise = await one(
    `SELECT id, ship_id, route_id, status, price_multiplier,
            port_fee_per_person, service_fee,
            departure_date >= current_date AS is_future
       FROM cruises WHERE id = $1`,
    [cruiseId]
  );
  if (!cruise) throw notFound('Круиз не найден');
  if (cruise.status !== 'scheduled') throw badRequest('Круиз недоступен для бронирования');
  if (!cruise.is_future) throw badRequest('Круиз уже завершён');

  const cabin = await one(
    `SELECT c.id, c.deck_id, c.number, c.category, c.capacity, c.has_balcony,
            c.base_price, d.ship_id, d.name AS deck_name
       FROM cabins c
       JOIN decks d ON d.id = c.deck_id
      WHERE c.id = $1`,
    [cabinId]
  );
  if (!cabin) throw notFound('Каюта не найдена');
  if (num(cabin.ship_id) !== num(cruise.ship_id)) {
    throw badRequest('Каюта не относится к теплоходу выбранного круиза');
  }

  const merged = new Map();
  for (const item of services) {
    const id = num(item.serviceId);
    const quantity = Math.min(20, (merged.get(id) || 0) + Number(item.quantity || 1));
    merged.set(id, quantity);
  }
  const selectedServices = [...merged.entries()].map(([serviceId, quantity]) => ({
    serviceId,
    quantity
  }));

  const serviceRows = await getServicesByIds([...merged.keys()]);
  if (serviceRows.length !== merged.size) {
    throw badRequest('Одна или несколько услуг недоступны');
  }

  let promo = null;
  if (promoCode) {
    promo = await one(
      `SELECT id, code, discount_type, value, valid_from::text, valid_until::text,
              usage_limit, used_count, active
         FROM promo_codes WHERE code = $1`,
      [promoCode.toUpperCase()]
    );
    if (!promo) throw badRequest('Промокод не найден');
    validatePromo(promo);
  }

  const quote = calculatePrice({
    cruise,
    cabin,
    services: serviceRows,
    selectedServices,
    promo,
    passengers
  });

  return { cruise, cabin, promo, quote, serviceRows };
}

function canAccess(user, order) {
  return user.role === 'operator' || num(order.user_id) === num(user.id);
}

async function loadOrder(orderId) {
  const order = await one(
    `SELECT o.id, o.user_id, o.status, o.passengers_count,
            o.cabin_price, o.excursions_total, o.services_total, o.fees_total,
            o.discount_total, o.total, o.created_at::text AS created_at,
            o.expires_at::text AS expires_at,
            cr.id AS cruise_id, cr.departure_date::text AS departure_date,
            cr.return_date::text AS return_date, cr.status AS cruise_status,
            s.id AS ship_id, s.name AS ship_name, s.ship_class, s.photo_url,
            r.id AS route_id, r.name AS route_name, r.river,
            cab.id AS cabin_id, cab.number AS cabin_number, cab.category AS cabin_category,
            cab.capacity, cab.has_balcony, d.name AS deck_name,
            u.full_name AS user_name, u.email AS user_email, u.phone AS user_phone,
            v.number AS voucher_number, v.status AS voucher_status,
            v.formed_at::text AS voucher_formed_at,
            pc.code AS promo_code
       FROM orders o
       JOIN users u ON u.id = o.user_id
       JOIN cruises cr ON cr.id = o.cruise_id
       JOIN ships s ON s.id = cr.ship_id
       JOIN routes r ON r.id = cr.route_id
       JOIN cabins cab ON cab.id = o.cabin_id
       JOIN decks d ON d.id = cab.deck_id
       LEFT JOIN vouchers v ON v.order_id = o.id
       LEFT JOIN promo_codes pc ON pc.id = o.promo_code_id
      WHERE o.id = $1`,
    [orderId]
  );
  if (!order) return null;

  const services = await many(
    `SELECT os.service_id, os.quantity, os.unit_price, os.total,
            sv.name, sv.category, sv.charge_type
       FROM order_services os
       JOIN services sv ON sv.id = os.service_id
      WHERE os.order_id = $1
      ORDER BY sv.category, sv.name`,
    [orderId]
  );

  const payment = await one(
    `SELECT id, amount, status, provider_payment_id, failure_reason,
            created_at::text AS created_at
       FROM payments
      WHERE order_id = $1
      ORDER BY id DESC
      LIMIT 1`,
    [orderId]
  );

  return { order, services, payment };
}

function mapOrder({ order, services, payment }) {
  return {
    id: num(order.id),
    status: order.status,
    passengersCount: num(order.passengers_count),
    createdAt: order.created_at,
    expiresAt: order.expires_at,
    totals: {
      cabin: num(order.cabin_price),
      excursions: num(order.excursions_total),
      services: num(order.services_total),
      fees: num(order.fees_total),
      discount: num(order.discount_total),
      total: num(order.total)
    },
    user: {
      id: num(order.user_id),
      fullName: order.user_name,
      email: order.user_email,
      phone: order.user_phone
    },
    cruise: {
      id: num(order.cruise_id),
      departureDate: order.departure_date,
      returnDate: order.return_date,
      status: order.cruise_status,
      ship: {
        id: num(order.ship_id),
        name: order.ship_name,
        shipClass: order.ship_class,
        photoUrl: order.photo_url
      },
      route: {
        id: num(order.route_id),
        name: order.route_name,
        river: order.river
      }
    },
    cabin: {
      id: num(order.cabin_id),
      number: order.cabin_number,
      category: order.cabin_category,
      capacity: num(order.capacity),
      hasBalcony: order.has_balcony,
      deck: order.deck_name
    },
    services: services.map((service) => ({
      serviceId: num(service.service_id),
      name: service.name,
      category: service.category,
      chargeType: service.charge_type,
      quantity: num(service.quantity),
      unitPrice: num(service.unit_price),
      total: num(service.total)
    })),
    promoCode: order.promo_code,
    voucher: order.voucher_number
      ? {
          number: order.voucher_number,
          status: order.voucher_status,
          formedAt: order.voucher_formed_at
        }
      : null,
    payment: payment
      ? {
          id: num(payment.id),
          amount: num(payment.amount),
          status: payment.status,
          providerPaymentId: payment.provider_payment_id,
          failureReason: payment.failure_reason,
          createdAt: payment.created_at
        }
      : null
  };
}

async function notify(userId, title, message, type = 'info') {
  await one(
    `INSERT INTO notifications (user_id, title, message, type)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [userId, title, message, type]
  );
}

async function voucherData(orderId) {
  const loaded = await loadOrder(orderId);
  if (!loaded) return null;
  const { order } = loaded;
  const stops = await many(
    `SELECT st.position, st.stay_hours, p.name AS port_name, p.city
       FROM stops st
       JOIN ports p ON p.id = st.port_id
      WHERE st.route_id = $1
      ORDER BY st.position`,
    [order.route_id]
  );
  return {
    loaded,
    stops,
    data: {
      voucher: {
        number: order.voucher_number,
        formed_at: order.voucher_formed_at,
        order_id: order.id
      },
      order,
      user: {
        full_name: order.user_name,
        email: order.user_email,
        phone: order.user_phone
      },
      cruise: {
        departure_date: order.departure_date,
        return_date: order.return_date
      },
      ship: { name: order.ship_name, ship_class: order.ship_class },
      route: { name: order.route_name },
      cabin: {
        number: order.cabin_number,
        category: order.cabin_category,
        has_balcony: order.has_balcony
      },
      deck: { name: order.deck_name },
      stops
    }
  };
}

ordersRouter.post(
  '/quote',
  validate({ body: quoteSchema }),
  asyncHandler(async (req, res) => {
    const { quote } = await prepareQuote(req.body);
    res.json({ quote });
  })
);

ordersRouter.post(
  '/',
  validate({ body: createOrderSchema }),
  asyncHandler(async (req, res) => {
    await expireStaleOrders();
    const prepared = await prepareQuote(req.body);
    const { cruise, cabin, promo, quote } = prepared;

    const orderId = await withTransaction(async (client) => {
      // Блокировка каюты защищает от одновременного двойного бронирования.
      const locked = await client.query(
        'SELECT id, capacity FROM cabins WHERE id = $1 FOR UPDATE',
        [cabin.id]
      );
      if (locked.rows.length === 0) throw notFound('Каюта не найдена');

      const bookedSeats = await getBookedSeats(cruise.id, client);
      const alreadyBooked = bookedSeats.get(num(cabin.id)) || 0;
      if (alreadyBooked + req.body.passengers > num(cabin.capacity)) {
        throw conflict('В каюте недостаточно свободных мест');
      }

      if (promo) {
        const updated = await client.query(
          `UPDATE promo_codes
              SET used_count = used_count + 1
            WHERE id = $1 AND active = true AND used_count < usage_limit
            RETURNING id`,
          [promo.id]
        );
        if (updated.rows.length === 0) {
          throw conflict('Лимит применений промокода исчерпан');
        }
      }

      const inserted = await client.query(
        `INSERT INTO orders
           (user_id, cruise_id, cabin_id, promo_code_id, status, passengers_count,
            cabin_price, excursions_total, services_total, fees_total,
            discount_total, total)
         VALUES ($1, $2, $3, $4, 'pending', $5, $6, $7, $8, $9, $10, $11)
         RETURNING id`,
        [
          req.user.id,
          cruise.id,
          cabin.id,
          promo?.id ?? null,
          req.body.passengers,
          quote.cabinPrice,
          quote.excursionsTotal,
          quote.servicesTotal,
          quote.feesTotal,
          quote.discountTotal,
          quote.total
        ]
      );

      const newOrderId = inserted.rows[0].id;
      for (const line of quote.lines) {
        await client.query(
          `INSERT INTO order_services (order_id, service_id, quantity, unit_price, total)
           VALUES ($1, $2, $3, $4, $5)`,
          [newOrderId, line.serviceId, line.quantity, line.unitPrice, line.total]
        );
      }

      return newOrderId;
    });

    await notify(
      req.user.id,
      'Бронь создана',
      `Заказ №${orderId} ожидает оплаты. Резерв действует 30 минут.`,
      'booking'
    );
    await audit({
      userId: req.user.id,
      action: 'order_created',
      entity: 'order',
      entityId: orderId,
      ip: req.ip,
      details: { cruiseId: cruise.id, cabinId: cabin.id, total: quote.total }
    });

    const loaded = await loadOrder(orderId);
    res.status(201).json({ order: mapOrder(loaded) });
  })
);

ordersRouter.get(
  '/my',
  asyncHandler(async (req, res) => {
    await expireStaleOrders();
    const rows = await many(
      `SELECT o.id, o.status, o.total, o.created_at::text AS created_at,
              o.passengers_count,
              cr.departure_date::text AS departure_date,
              cr.return_date::text AS return_date,
              s.name AS ship_name, s.photo_url,
              r.name AS route_name, r.river,
              cab.number AS cabin_number, cab.category AS cabin_category,
              v.number AS voucher_number, v.status AS voucher_status
         FROM orders o
         JOIN cruises cr ON cr.id = o.cruise_id
         JOIN ships s ON s.id = cr.ship_id
         JOIN routes r ON r.id = cr.route_id
         JOIN cabins cab ON cab.id = o.cabin_id
         LEFT JOIN vouchers v ON v.order_id = o.id
        WHERE o.user_id = $1
        ORDER BY o.created_at DESC`,
      [req.user.id]
    );

    res.json({
      items: rows.map((row) => ({
        id: num(row.id),
        status: row.status,
        total: num(row.total),
        createdAt: row.created_at,
        passengersCount: num(row.passengers_count),
        cruise: {
          departureDate: row.departure_date,
          returnDate: row.return_date,
          shipName: row.ship_name,
          photoUrl: row.photo_url,
          routeName: row.route_name,
          river: row.river
        },
        cabin: { number: row.cabin_number, category: row.cabin_category },
        voucher: row.voucher_number
          ? { number: row.voucher_number, status: row.voucher_status }
          : null
      }))
    });
  })
);

ordersRouter.get(
  '/:id',
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    await expireStaleOrders();
    const loaded = await loadOrder(req.params.id);
    if (!loaded) throw notFound('Заказ не найден');
    if (!canAccess(req.user, loaded.order)) throw forbidden('Заказ принадлежит другому пользователю');
    res.json({ order: mapOrder(loaded) });
  })
);

ordersRouter.post(
  '/:id/cancel',
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    const loaded = await loadOrder(req.params.id);
    if (!loaded) throw notFound('Заказ не найден');
    if (!canAccess(req.user, loaded.order)) throw forbidden('Заказ принадлежит другому пользователю');

    const status = loaded.order.status;
    if (!['pending', 'paid'].includes(status)) {
      throw badRequest('Заказ нельзя отменить в текущем статусе');
    }

    const nextStatus = status === 'paid' ? 'refunded' : 'cancelled';
    await withTransaction(async (client) => {
      await client.query(
        `UPDATE orders SET status = $1, updated_at = now() WHERE id = $2`,
        [nextStatus, req.params.id]
      );
      if (status === 'paid') {
        await client.query(
          `UPDATE payments SET status = 'refunded'
            WHERE order_id = $1 AND status = 'succeeded'`,
          [req.params.id]
        );
      }
    });

    await notify(
      loaded.order.user_id,
      status === 'paid' ? 'Возврат оформлен' : 'Бронь отменена',
      status === 'paid'
        ? `По заказу №${req.params.id} оформлен возврат средств.`
        : `Бронь №${req.params.id} отменена, места освобождены.`,
      'booking'
    );
    await audit({
      userId: req.user.id,
      action: status === 'paid' ? 'order_refunded' : 'order_cancelled',
      entity: 'order',
      entityId: req.params.id,
      ip: req.ip
    });

    const updated = await loadOrder(req.params.id);
    res.json({ order: mapOrder(updated) });
  })
);

ordersRouter.post(
  '/:id/pay',
  validate({ params: idParam, body: paySchema }),
  asyncHandler(async (req, res) => {
    await expireStaleOrders();
    const loaded = await loadOrder(req.params.id);
    if (!loaded) throw notFound('Заказ не найден');
    if (!canAccess(req.user, loaded.order)) throw forbidden('Заказ принадлежит другому пользователю');
    if (loaded.order.status !== 'pending') {
      throw badRequest('Оплатить можно только заказ в статусе ожидания');
    }

    const result = mockPayment({
      cardNumber: req.body.cardNumber,
      expiry: req.body.expiry
    });

    if (!result.success) {
      await one(
        `INSERT INTO payments
           (order_id, amount, status, provider_payment_id, failure_reason)
         VALUES ($1, $2, 'failed', $3, $4) RETURNING id`,
        [
          req.params.id,
          loaded.order.total,
          `mock_failed_${crypto.randomUUID()}`,
          result.reason
        ]
      );
      await notify(
        loaded.order.user_id,
        'Платёж отклонён',
        `Оплата заказа №${req.params.id} не прошла: ${result.reason}`,
        'payment'
      );
      await audit({
        userId: req.user.id,
        action: 'payment_failed',
        entity: 'order',
        entityId: req.params.id,
        ip: req.ip,
        details: { reason: result.reason }
      });
      throw paymentRequired(result.reason);
    }

    const voucher = await withTransaction(async (client) => {
      const locked = await client.query(
        `SELECT id, status FROM orders WHERE id = $1 FOR UPDATE`,
        [req.params.id]
      );
      if (locked.rows.length === 0) throw notFound('Заказ не найден');
      if (locked.rows[0].status !== 'pending') {
        throw conflict('Заказ уже оплачен или отменён');
      }

      await client.query(
        `INSERT INTO payments (order_id, amount, status, provider_payment_id)
         VALUES ($1, $2, 'succeeded', $3)`,
        [req.params.id, loaded.order.total, result.providerPaymentId]
      );
      await client.query(
        `UPDATE orders SET status = 'paid', updated_at = now() WHERE id = $1`,
        [req.params.id]
      );

      const number = `RV-${new Date().getFullYear()}-${String(loaded.order.id).padStart(6, '0')}`;
      const inserted = await client.query(
        `INSERT INTO vouchers (order_id, number)
         VALUES ($1, $2)
         ON CONFLICT (order_id) DO UPDATE SET number = EXCLUDED.number
         RETURNING number, status, formed_at`,
        [req.params.id, number]
      );
      return inserted.rows[0];
    });

    await notify(
      loaded.order.user_id,
      'Оплата получена',
      `Заказ №${req.params.id} оплачен. Ваучер ${voucher.number} сформирован.`,
      'payment'
    );
    await audit({
      userId: req.user.id,
      action: 'payment_succeeded',
      entity: 'order',
      entityId: req.params.id,
      ip: req.ip,
      details: { amount: num(loaded.order.total), providerPaymentId: result.providerPaymentId }
    });

    try {
      const prepared = await voucherData(req.params.id);
      const pdf = await buildVoucherPdf(prepared.data);
      await sendVoucherEmail(
        {
          full_name: prepared.loaded.order.user_name,
          email: prepared.loaded.order.user_email
        },
        { ...voucher, order_id: req.params.id },
        pdf
      );
      await one(
        `UPDATE vouchers SET status = 'sent', sent_at = now() WHERE order_id = $1`,
        [req.params.id]
      );
    } catch (error) {
      console.error('[voucher] не удалось отправить ваучер:', error.message);
    }

    const updated = await loadOrder(req.params.id);
    res.json({ order: mapOrder(updated) });
  })
);

ordersRouter.get(
  '/:id/voucher',
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    const loaded = await loadOrder(req.params.id);
    if (!loaded) throw notFound('Заказ не найден');
    if (!canAccess(req.user, loaded.order)) throw forbidden('Заказ принадлежит другому пользователю');
    if (!loaded.order.voucher_number) throw badRequest('Ваучер ещё не сформирован');

    const prepared = await voucherData(req.params.id);
    const pdf = await buildVoucherPdf(prepared.data);

    await audit({
      userId: req.user.id,
      action: 'voucher_downloaded',
      entity: 'order',
      entityId: req.params.id,
      ip: req.ip
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="voucher-${loaded.order.voucher_number}.pdf"`
    );
    res.send(pdf);
  })
);

ordersRouter.post(
  '/:id/voucher/send',
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    const loaded = await loadOrder(req.params.id);
    if (!loaded) throw notFound('Заказ не найден');
    if (!canAccess(req.user, loaded.order)) throw forbidden('Заказ принадлежит другому пользователю');
    if (!loaded.order.voucher_number) throw badRequest('Ваучер ещё не сформирован');

    const prepared = await voucherData(req.params.id);
    const pdf = await buildVoucherPdf(prepared.data);
    await sendVoucherEmail(
      {
        full_name: prepared.loaded.order.user_name,
        email: prepared.loaded.order.user_email
      },
      {
        ...(prepared.data.voucher || {}),
        number: prepared.loaded.order.voucher_number,
        order_id: req.params.id
      },
      pdf
    );
    await one(
      `UPDATE vouchers SET status = 'sent', sent_at = now() WHERE order_id = $1`,
      [req.params.id]
    );
    await audit({
      userId: req.user.id,
      action: 'voucher_sent',
      entity: 'order',
      entityId: req.params.id,
      ip: req.ip
    });

    res.json({ message: 'Ваучер отправлен на почту' });
  })
);
