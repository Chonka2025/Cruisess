import fs from 'node:fs';
import { Router } from 'express';
import { many, one, query, withTransaction } from '../db/pool.js';
import { config } from '../config.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { audit } from '../utils/audit.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadImage } from '../middleware/upload.js';
import {
  idParam,
  operatorCabinsQuerySchema,
  operatorCruiseSchema,
  operatorCabinSchema,
  operatorOrderStatusSchema,
  operatorOrdersQuerySchema,
  operatorPromoSchema,
  operatorRouteSchema,
  operatorServiceSchema,
  operatorShipSchema
} from '../validators/schemas.js';

fs.mkdirSync(config.uploadsDir, { recursive: true });

export const operatorRouter = Router();
operatorRouter.use(authenticate, requireRole('operator'));

const num = (value) => Number(value);

operatorRouter.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const row = await one(
      `SELECT
         (SELECT count(*) FROM cruises WHERE status = 'scheduled' AND departure_date >= current_date)::int AS active_cruises,
         (SELECT count(*) FROM orders)::int AS orders_total,
         (SELECT count(*) FROM orders WHERE status = 'paid')::int AS orders_paid,
         (SELECT count(*) FROM orders WHERE status = 'pending')::int AS orders_pending,
         (SELECT COALESCE(sum(total), 0) FROM orders WHERE status = 'paid') AS revenue,
         (SELECT count(*) FROM users WHERE role = 'passenger')::int AS passengers`
    );
    res.json({
      activeCruises: row.active_cruises,
      ordersTotal: row.orders_total,
      ordersPaid: row.orders_paid,
      ordersPending: row.orders_pending,
      revenue: num(row.revenue),
      passengers: row.passengers
    });
  })
);

operatorRouter.get(
  '/orders',
  validate({ query: operatorOrdersQuerySchema }),
  asyncHandler(async (req, res) => {
    const { status, page, limit } = req.query;
    const params = [];
    let where = '';
    if (status) {
      params.push(status);
      where = `WHERE o.status = $${params.length}`;
    }
    const offset = (page - 1) * limit;
    params.push(limit, offset);

    const rows = await many(
      `SELECT o.id, o.status, o.total, o.passengers_count,
              o.created_at::text AS created_at,
              u.full_name AS user_name, u.email AS user_email,
              cr.departure_date::text AS departure_date,
              cr.return_date::text AS return_date,
              s.name AS ship_name, r.name AS route_name,
              cab.number AS cabin_number,
              v.number AS voucher_number,
              count(*) OVER()::int AS total_count
         FROM orders o
         JOIN users u ON u.id = o.user_id
         JOIN cruises cr ON cr.id = o.cruise_id
         JOIN ships s ON s.id = cr.ship_id
         JOIN routes r ON r.id = cr.route_id
         JOIN cabins cab ON cab.id = o.cabin_id
         LEFT JOIN vouchers v ON v.order_id = o.id
         ${where}
        ORDER BY o.created_at DESC
        LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({
      items: rows.map((row) => ({
        id: num(row.id),
        status: row.status,
        total: num(row.total),
        passengersCount: num(row.passengers_count),
        createdAt: row.created_at,
        user: { fullName: row.user_name, email: row.user_email },
        cruise: {
          departureDate: row.departure_date,
          returnDate: row.return_date,
          shipName: row.ship_name,
          routeName: row.route_name
        },
        cabinNumber: row.cabin_number,
        voucherNumber: row.voucher_number
      })),
      page,
      limit,
      total: rows[0]?.total_count ?? 0,
      pages: Math.max(1, Math.ceil((rows[0]?.total_count ?? 0) / limit))
    });
  })
);

operatorRouter.patch(
  '/orders/:id/status',
  validate({ params: idParam, body: operatorOrderStatusSchema }),
  asyncHandler(async (req, res) => {
    const order = await one('SELECT id, user_id, status FROM orders WHERE id = $1', [
      req.params.id
    ]);
    if (!order) throw notFound('Заказ не найден');

    const allowed = {
      pending: ['paid', 'cancelled'],
      paid: ['refunded'],
      cancelled: [],
      refunded: []
    };
    if (!allowed[order.status].includes(req.body.status)) {
      throw badRequest(`Нельзя сменить статус «${order.status}» на «${req.body.status}»`);
    }

    await withTransaction(async (client) => {
      await client.query('UPDATE orders SET status = $1 WHERE id = $2', [
        req.body.status,
        req.params.id
      ]);
      if (req.body.status === 'refunded') {
        await client.query(
          `UPDATE payments SET status = 'refunded'
            WHERE order_id = $1 AND status = 'succeeded'`,
          [req.params.id]
        );
      }
    });

    await one(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES ($1, $2, $3, 'booking') RETURNING id`,
      [
        order.user_id,
        'Статус заказа изменён',
        `Статус заказа №${req.params.id}: ${req.body.status}.`,
      ]
    );
    await audit({
      userId: req.user.id,
      action: 'order_status_changed',
      entity: 'order',
      entityId: req.params.id,
      ip: req.ip,
      details: { from: order.status, to: req.body.status }
    });

    res.json({ message: 'Статус обновлён' });
  })
);

/* ------------------------------ Круизы ------------------------------ */

operatorRouter.get(
  '/cruises',
  asyncHandler(async (_req, res) => {
    const rows = await many(
      `SELECT c.id, c.departure_date::text AS departure_date,
              c.return_date::text AS return_date, c.status,
              c.price_multiplier, c.port_fee_per_person, c.service_fee,
              s.id AS ship_id, s.name AS ship_name,
              r.id AS route_id, r.name AS route_name,
              (SELECT count(*) FROM orders o WHERE o.cruise_id = c.id)::int AS orders_count
         FROM cruises c
         JOIN ships s ON s.id = c.ship_id
         JOIN routes r ON r.id = c.route_id
        ORDER BY c.departure_date DESC`
    );
    res.json({
      items: rows.map((row) => ({
        id: num(row.id),
        departureDate: row.departure_date,
        returnDate: row.return_date,
        status: row.status,
        priceMultiplier: num(row.price_multiplier),
        portFeePerPerson: num(row.port_fee_per_person),
        serviceFee: num(row.service_fee),
        ship: { id: num(row.ship_id), name: row.ship_name },
        route: { id: num(row.route_id), name: row.route_name },
        ordersCount: num(row.orders_count)
      }))
    });
  })
);

operatorRouter.post(
  '/cruises',
  validate({ body: operatorCruiseSchema }),
  asyncHandler(async (req, res) => {
    const body = req.body;
    const row = await one(
      `INSERT INTO cruises
         (ship_id, route_id, departure_date, return_date, status,
          price_multiplier, port_fee_per_person, service_fee)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id`,
      [
        body.shipId,
        body.routeId,
        body.departureDate,
        body.returnDate,
        body.status,
        body.priceMultiplier,
        body.portFeePerPerson,
        body.serviceFee
      ]
    );
    await audit({
      userId: req.user.id,
      action: 'cruise_created',
      entity: 'cruise',
      entityId: row.id,
      ip: req.ip
    });
    res.status(201).json({ id: num(row.id) });
  })
);

operatorRouter.patch(
  '/cruises/:id',
  validate({ params: idParam, body: operatorCruiseSchema }),
  asyncHandler(async (req, res) => {
    const body = req.body;
    const row = await one(
      `UPDATE cruises
          SET ship_id = $1, route_id = $2, departure_date = $3, return_date = $4,
              status = $5, price_multiplier = $6, port_fee_per_person = $7,
              service_fee = $8
        WHERE id = $9
        RETURNING id`,
      [
        body.shipId,
        body.routeId,
        body.departureDate,
        body.returnDate,
        body.status,
        body.priceMultiplier,
        body.portFeePerPerson,
        body.serviceFee,
        req.params.id
      ]
    );
    if (!row) throw notFound('Круиз не найден');
    await audit({
      userId: req.user.id,
      action: 'cruise_updated',
      entity: 'cruise',
      entityId: req.params.id,
      ip: req.ip
    });
    res.json({ message: 'Круиз обновлён' });
  })
);

operatorRouter.delete(
  '/cruises/:id',
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    const used = await one('SELECT 1 FROM orders WHERE cruise_id = $1 LIMIT 1', [
      req.params.id
    ]);
    if (used) throw conflict('По круизу уже есть заказы, удаление невозможно');
    const row = await one('DELETE FROM cruises WHERE id = $1 RETURNING id', [
      req.params.id
    ]);
    if (!row) throw notFound('Круиз не найден');
    await audit({
      userId: req.user.id,
      action: 'cruise_deleted',
      entity: 'cruise',
      entityId: req.params.id,
      ip: req.ip
    });
    res.status(204).end();
  })
);

/* ------------------------------ Теплоходы ------------------------------ */

operatorRouter.get(
  '/ships',
  asyncHandler(async (_req, res) => {
    const ships = await many(
      `SELECT id, name, ship_class, build_year, capacity, photo_url, description
         FROM ships ORDER BY name`
    );
    const decks = await many(
      `SELECT id, ship_id, name, position FROM decks ORDER BY ship_id, position`
    );
    const cabins = await many(
      `SELECT id, deck_id, number, category, capacity, has_balcony, base_price, description
         FROM cabins ORDER BY deck_id, number`
    );

    res.json({
      items: ships.map((ship) => ({
        id: num(ship.id),
        name: ship.name,
        shipClass: ship.ship_class,
        buildYear: num(ship.build_year),
        capacity: num(ship.capacity),
        photoUrl: ship.photo_url,
        description: ship.description,
        decks: decks
          .filter((deck) => num(deck.ship_id) === num(ship.id))
          .map((deck) => ({
            id: num(deck.id),
            name: deck.name,
            position: num(deck.position),
            cabins: cabins
              .filter((cabin) => num(cabin.deck_id) === num(deck.id))
              .map((cabin) => ({
                id: num(cabin.id),
                number: cabin.number,
                category: cabin.category,
                capacity: num(cabin.capacity),
                hasBalcony: cabin.has_balcony,
                basePrice: num(cabin.base_price),
                description: cabin.description
              }))
          }))
      }))
    });
  })
);

operatorRouter.post(
  '/ships',
  validate({ body: operatorShipSchema }),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const row = await one(
      `INSERT INTO ships (name, ship_class, build_year, capacity, photo_url, description)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [b.name, b.shipClass, b.buildYear, b.capacity, b.photoUrl ?? null, b.description ?? null]
    );
    await audit({
      userId: req.user.id,
      action: 'ship_created',
      entity: 'ship',
      entityId: row.id,
      ip: req.ip
    });
    res.status(201).json({ id: num(row.id) });
  })
);

operatorRouter.patch(
  '/ships/:id',
  validate({ params: idParam, body: operatorShipSchema }),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const row = await one(
      `UPDATE ships
          SET name = $1, ship_class = $2, build_year = $3, capacity = $4,
              photo_url = $5, description = $6
        WHERE id = $7 RETURNING id`,
      [b.name, b.shipClass, b.buildYear, b.capacity, b.photoUrl ?? null, b.description ?? null, req.params.id]
    );
    if (!row) throw notFound('Теплоход не найден');
    await audit({
      userId: req.user.id,
      action: 'ship_updated',
      entity: 'ship',
      entityId: req.params.id,
      ip: req.ip
    });
    res.json({ message: 'Теплоход обновлён' });
  })
);

operatorRouter.delete(
  '/ships/:id',
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    const used = await one('SELECT 1 FROM cruises WHERE ship_id = $1 LIMIT 1', [
      req.params.id
    ]);
    if (used) throw conflict('Теплоход используется в круизах, удаление невозможно');
    const row = await one('DELETE FROM ships WHERE id = $1 RETURNING id', [req.params.id]);
    if (!row) throw notFound('Теплоход не найден');
    await audit({
      userId: req.user.id,
      action: 'ship_deleted',
      entity: 'ship',
      entityId: req.params.id,
      ip: req.ip
    });
    res.status(204).end();
  })
);

operatorRouter.post(
  '/uploads',
  uploadImage.single('photo'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('Файл не передан');
    await audit({
      userId: req.user.id,
      action: 'file_uploaded',
      entity: 'upload',
      entityId: req.file.filename,
      ip: req.ip,
      details: { size: req.file.size, mimetype: req.file.mimetype }
    });
    res.status(201).json({ url: `/uploads/${req.file.filename}` });
  })
);

/* ------------------------------ Каюты ------------------------------ */

operatorRouter.get(
  '/cabins',
  validate({ query: operatorCabinsQuerySchema }),
  asyncHandler(async (req, res) => {
    const rows = await many(
      `SELECT c.id, c.deck_id, c.number, c.category, c.capacity, c.has_balcony,
              c.base_price, c.description, d.name AS deck_name, d.position
         FROM cabins c
         JOIN decks d ON d.id = c.deck_id
         JOIN ships s ON s.id = d.ship_id
        WHERE s.id = $1
        ORDER BY d.position, c.number`,
      [req.query.shipId]
    );
    res.json({
      items: rows.map((row) => ({
        id: num(row.id),
        deckId: num(row.deck_id),
        deckName: row.deck_name,
        deckPosition: num(row.position),
        number: row.number,
        category: row.category,
        capacity: num(row.capacity),
        hasBalcony: row.has_balcony,
        basePrice: num(row.base_price),
        description: row.description
      }))
    });
  })
);

operatorRouter.post(
  '/cabins',
  validate({ body: operatorCabinSchema }),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const row = await one(
      `INSERT INTO cabins
         (deck_id, number, category, capacity, has_balcony, base_price, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [b.deckId, b.number, b.category, b.capacity, b.hasBalcony, b.basePrice, b.description ?? null]
    );
    await audit({
      userId: req.user.id,
      action: 'cabin_created',
      entity: 'cabin',
      entityId: row.id,
      ip: req.ip
    });
    res.status(201).json({ id: num(row.id) });
  })
);

operatorRouter.patch(
  '/cabins/:id',
  validate({ params: idParam, body: operatorCabinSchema }),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const row = await one(
      `UPDATE cabins
          SET deck_id = $1, number = $2, category = $3, capacity = $4,
              has_balcony = $5, base_price = $6, description = $7
        WHERE id = $8 RETURNING id`,
      [b.deckId, b.number, b.category, b.capacity, b.hasBalcony, b.basePrice, b.description ?? null, req.params.id]
    );
    if (!row) throw notFound('Каюта не найдена');
    await audit({
      userId: req.user.id,
      action: 'cabin_updated',
      entity: 'cabin',
      entityId: req.params.id,
      ip: req.ip
    });
    res.json({ message: 'Каюта обновлена' });
  })
);

operatorRouter.delete(
  '/cabins/:id',
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    const used = await one('SELECT 1 FROM orders WHERE cabin_id = $1 LIMIT 1', [
      req.params.id
    ]);
    if (used) throw conflict('Каюта используется в заказах, удаление невозможно');
    const row = await one('DELETE FROM cabins WHERE id = $1 RETURNING id', [
      req.params.id
    ]);
    if (!row) throw notFound('Каюта не найдена');
    await audit({
      userId: req.user.id,
      action: 'cabin_deleted',
      entity: 'cabin',
      entityId: req.params.id,
      ip: req.ip
    });
    res.status(204).end();
  })
);

/* ------------------------------ Маршруты ------------------------------ */

async function replaceStops(client, routeId, stops) {
  await client.query('DELETE FROM stops WHERE route_id = $1', [routeId]);
  for (let i = 0; i < stops.length; i += 1) {
    await client.query(
      `INSERT INTO stops (route_id, port_id, position, stay_hours)
       VALUES ($1, $2, $3, $4)`,
      [routeId, stops[i].portId, i + 1, stops[i].stayHours]
    );
  }
}

operatorRouter.get(
  '/routes',
  asyncHandler(async (_req, res) => {
    const routes = await many(
      `SELECT r.id, r.name, r.river, r.description, r.origin_port_id, r.destination_port_id
         FROM routes r ORDER BY r.name`
    );
    const stops = await many(
      `SELECT route_id, port_id, position, stay_hours FROM stops ORDER BY route_id, position`
    );
    res.json({
      items: routes.map((route) => ({
        id: num(route.id),
        name: route.name,
        river: route.river,
        description: route.description,
        originPortId: num(route.origin_port_id),
        destinationPortId: num(route.destination_port_id),
        stops: stops
          .filter((stop) => num(stop.route_id) === num(route.id))
          .map((stop) => ({
            portId: num(stop.port_id),
            position: num(stop.position),
            stayHours: num(stop.stay_hours)
          }))
      }))
    });
  })
);

operatorRouter.post(
  '/routes',
  validate({ body: operatorRouteSchema }),
  asyncHandler(async (req, res) => {
    if (req.body.originPortId === req.body.destinationPortId) {
      throw badRequest('Порты отправления и назначения должны различаться');
    }
    const id = await withTransaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO routes (name, river, origin_port_id, destination_port_id, description)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [
          req.body.name,
          req.body.river,
          req.body.originPortId,
          req.body.destinationPortId,
          req.body.description ?? null
        ]
      );
      const routeId = inserted.rows[0].id;
      await replaceStops(client, routeId, req.body.stops);
      return routeId;
    });
    await audit({
      userId: req.user.id,
      action: 'route_created',
      entity: 'route',
      entityId: id,
      ip: req.ip
    });
    res.status(201).json({ id: num(id) });
  })
);

operatorRouter.patch(
  '/routes/:id',
  validate({ params: idParam, body: operatorRouteSchema }),
  asyncHandler(async (req, res) => {
    if (req.body.originPortId === req.body.destinationPortId) {
      throw badRequest('Порты отправления и назначения должны различаться');
    }
    const updated = await withTransaction(async (client) => {
      const row = await client.query(
        `UPDATE routes
            SET name = $1, river = $2, origin_port_id = $3,
                destination_port_id = $4, description = $5
          WHERE id = $6 RETURNING id`,
        [
          req.body.name,
          req.body.river,
          req.body.originPortId,
          req.body.destinationPortId,
          req.body.description ?? null,
          req.params.id
        ]
      );
      if (row.rows.length === 0) return false;
      await replaceStops(client, req.params.id, req.body.stops);
      return true;
    });
    if (!updated) throw notFound('Маршрут не найден');
    await audit({
      userId: req.user.id,
      action: 'route_updated',
      entity: 'route',
      entityId: req.params.id,
      ip: req.ip
    });
    res.json({ message: 'Маршрут обновлён' });
  })
);

operatorRouter.delete(
  '/routes/:id',
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    const used = await one('SELECT 1 FROM cruises WHERE route_id = $1 LIMIT 1', [
      req.params.id
    ]);
    if (used) throw conflict('Маршрут используется в круизах, удаление невозможно');
    const row = await one('DELETE FROM routes WHERE id = $1 RETURNING id', [
      req.params.id
    ]);
    if (!row) throw notFound('Маршрут не найден');
    await audit({
      userId: req.user.id,
      action: 'route_deleted',
      entity: 'route',
      entityId: req.params.id,
      ip: req.ip
    });
    res.status(204).end();
  })
);

/* ------------------------------ Услуги ------------------------------ */

operatorRouter.get(
  '/services',
  asyncHandler(async (_req, res) => {
    const rows = await many(
      `SELECT id, name, category, price, charge_type, description, active
         FROM services ORDER BY category, name`
    );
    res.json({
      items: rows.map((row) => ({
        id: num(row.id),
        name: row.name,
        category: row.category,
        price: num(row.price),
        chargeType: row.charge_type,
        description: row.description,
        active: row.active
      }))
    });
  })
);

operatorRouter.post(
  '/services',
  validate({ body: operatorServiceSchema }),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const row = await one(
      `INSERT INTO services (name, category, price, charge_type, description, active)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [b.name, b.category, b.price, b.chargeType, b.description ?? null, b.active]
    );
    await audit({
      userId: req.user.id,
      action: 'service_created',
      entity: 'service',
      entityId: row.id,
      ip: req.ip
    });
    res.status(201).json({ id: num(row.id) });
  })
);

operatorRouter.patch(
  '/services/:id',
  validate({ params: idParam, body: operatorServiceSchema }),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const row = await one(
      `UPDATE services
          SET name = $1, category = $2, price = $3, charge_type = $4,
              description = $5, active = $6
        WHERE id = $7 RETURNING id`,
      [b.name, b.category, b.price, b.chargeType, b.description ?? null, b.active, req.params.id]
    );
    if (!row) throw notFound('Услуга не найдена');
    await audit({
      userId: req.user.id,
      action: 'service_updated',
      entity: 'service',
      entityId: req.params.id,
      ip: req.ip
    });
    res.json({ message: 'Услуга обновлена' });
  })
);

operatorRouter.delete(
  '/services/:id',
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    const used = await one('SELECT 1 FROM order_services WHERE service_id = $1 LIMIT 1', [
      req.params.id
    ]);
    if (used) throw conflict('Услуга используется в заказах, удаление невозможно');
    const row = await one('DELETE FROM services WHERE id = $1 RETURNING id', [
      req.params.id
    ]);
    if (!row) throw notFound('Услуга не найдена');
    await audit({
      userId: req.user.id,
      action: 'service_deleted',
      entity: 'service',
      entityId: req.params.id,
      ip: req.ip
    });
    res.status(204).end();
  })
);

/* ------------------------------ Промокоды ------------------------------ */

operatorRouter.get(
  '/promos',
  asyncHandler(async (_req, res) => {
    const rows = await many(
      `SELECT id, code, discount_type, value, valid_from::text AS valid_from,
              valid_until::text AS valid_until, usage_limit, used_count, active
         FROM promo_codes ORDER BY code`
    );
    res.json({
      items: rows.map((row) => ({
        id: num(row.id),
        code: row.code,
        discountType: row.discount_type,
        value: num(row.value),
        validFrom: row.valid_from,
        validUntil: row.valid_until,
        usageLimit: num(row.usage_limit),
        usedCount: num(row.used_count),
        active: row.active
      }))
    });
  })
);

operatorRouter.post(
  '/promos',
  validate({ body: operatorPromoSchema }),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const row = await one(
      `INSERT INTO promo_codes
         (code, discount_type, value, valid_from, valid_until, usage_limit, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [b.code, b.discountType, b.value, b.validFrom, b.validUntil, b.usageLimit, b.active]
    );
    await audit({
      userId: req.user.id,
      action: 'promo_created',
      entity: 'promo',
      entityId: row.id,
      ip: req.ip
    });
    res.status(201).json({ id: num(row.id) });
  })
);

operatorRouter.patch(
  '/promos/:id',
  validate({ params: idParam, body: operatorPromoSchema }),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const row = await one(
      `UPDATE promo_codes
          SET code = $1, discount_type = $2, value = $3, valid_from = $4,
              valid_until = $5, usage_limit = $6, active = $7
        WHERE id = $8 RETURNING id`,
      [b.code, b.discountType, b.value, b.validFrom, b.validUntil, b.usageLimit, b.active, req.params.id]
    );
    if (!row) throw notFound('Промокод не найден');
    await audit({
      userId: req.user.id,
      action: 'promo_updated',
      entity: 'promo',
      entityId: req.params.id,
      ip: req.ip
    });
    res.json({ message: 'Промокод обновлён' });
  })
);

operatorRouter.delete(
  '/promos/:id',
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    const used = await one('SELECT 1 FROM orders WHERE promo_code_id = $1 LIMIT 1', [
      req.params.id
    ]);
    if (used) throw conflict('Промокод использован в заказах, удаление невозможно');
    const row = await one('DELETE FROM promo_codes WHERE id = $1 RETURNING id', [
      req.params.id
    ]);
    if (!row) throw notFound('Промокод не найден');
    await audit({
      userId: req.user.id,
      action: 'promo_deleted',
      entity: 'promo',
      entityId: req.params.id,
      ip: req.ip
    });
    res.status(204).end();
  })
);
