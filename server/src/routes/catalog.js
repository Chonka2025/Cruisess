import { Router } from 'express';
import { many, one, query } from '../db/pool.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notFound } from '../utils/errors.js';
import { expireStaleOrders } from '../services/availability.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { catalogQuerySchema, idParam, reviewSchema } from '../validators/schemas.js';
import { audit } from '../utils/audit.js';

export const catalogRouter = Router();

const SORT_SQL = {
  date_asc: 'c.departure_date ASC, c.id ASC',
  date_desc: 'c.departure_date DESC, c.id DESC',
  price_asc: 'min_price ASC NULLS LAST, c.departure_date ASC',
  price_desc: 'min_price DESC NULLS LAST, c.departure_date ASC',
  duration_asc: 'duration_days ASC, c.departure_date ASC'
};

const CRUISE_FIELDS = `
  c.id,
  c.departure_date::text AS departure_date,
  c.return_date::text AS return_date,
  (c.return_date - c.departure_date)::int AS duration_days,
  c.status,
  c.price_multiplier,
  c.port_fee_per_person,
  c.service_fee,
  s.id AS ship_id,
  s.name AS ship_name,
  s.ship_class,
  s.photo_url,
  s.description AS ship_description,
  r.id AS route_id,
  r.name AS route_name,
  r.river,
  op.name AS origin_name,
  dp.name AS destination_name
`;

const CRUISE_JOINS = `
  FROM cruises c
  JOIN ships s ON s.id = c.ship_id
  JOIN routes r ON r.id = c.route_id
  JOIN ports op ON op.id = r.origin_port_id
  JOIN ports dp ON dp.id = r.destination_port_id
`;

function mapCruise(row) {
  return {
    id: Number(row.id),
    departureDate: row.departure_date,
    returnDate: row.return_date,
    durationDays: Number(row.duration_days),
    status: row.status,
    priceMultiplier: Number(row.price_multiplier),
    portFeePerPerson: Number(row.port_fee_per_person),
    serviceFee: Number(row.service_fee),
    minPrice: row.min_price === undefined || row.min_price === null ? null : Number(row.min_price),
    seatsLeft: row.seats_left === undefined ? null : Number(row.seats_left),
    ship: {
      id: Number(row.ship_id),
      name: row.ship_name,
      shipClass: row.ship_class,
      photoUrl: row.photo_url,
      description: row.ship_description
    },
    route: {
      id: Number(row.route_id),
      name: row.route_name,
      river: row.river,
      origin: row.origin_name,
      destination: row.destination_name
    }
  };
}

catalogRouter.get(
  '/cruises',
  validate({ query: catalogQuerySchema }),
  asyncHandler(async (req, res) => {
    const q = req.query;
    const where = ["c.status = 'scheduled'", 'c.departure_date >= current_date'];
    const params = [];

    const add = (sql, value) => {
      params.push(value);
      where.push(sql.replace('$?', `$${params.length}`));
    };

    if (q.dateFrom) add('c.departure_date >= $?', q.dateFrom);
    if (q.dateTo) add('c.departure_date <= $?', q.dateTo);
    if (q.shipClass) add('s.ship_class = $?', q.shipClass);
    if (q.river) add('r.river = $?', q.river);
    if (q.q) {
      params.push(`%${q.q}%`);
      where.push(`(s.name ILIKE $${params.length} OR r.name ILIKE $${params.length})`);
    }
    if (q.durationMin) add('(c.return_date - c.departure_date) >= $?', q.durationMin);
    if (q.durationMax) add('(c.return_date - c.departure_date) <= $?', q.durationMax);

    let having = '';
    if (q.maxPrice) {
      params.push(q.maxPrice);
      having = `HAVING min(cab.base_price * c.price_multiplier) <= $${params.length}`;
    }

    const offset = (q.page - 1) * q.limit;
    params.push(q.limit, offset);

    const sql = `
      WITH booked AS (
        SELECT cruise_id, cabin_id, sum(passengers_count)::int AS booked
          FROM orders
         WHERE status IN ('pending', 'paid')
           AND (status = 'paid' OR expires_at > now())
         GROUP BY cruise_id, cabin_id
      ),
      agg AS (
        SELECT c.id AS cruise_id,
               min(cab.base_price * c.price_multiplier) AS min_price,
               sum(GREATEST(cab.capacity - COALESCE(b.booked, 0), 0))::int AS seats_left
          FROM cruises c
          JOIN decks d ON d.ship_id = c.ship_id
          JOIN cabins cab ON cab.deck_id = d.id
          LEFT JOIN booked b ON b.cruise_id = c.id AND b.cabin_id = cab.id
         GROUP BY c.id
         ${having}
      )
      SELECT ${CRUISE_FIELDS},
             agg.min_price,
             agg.seats_left,
             count(*) OVER()::int AS total_count
        ${CRUISE_JOINS}
        JOIN agg ON agg.cruise_id = c.id
       WHERE ${where.join(' AND ')}
       ORDER BY ${SORT_SQL[q.sort]}
       LIMIT $${params.length - 1} OFFSET $${params.length}
    `;

    const rows = await many(sql, params);
    const total = rows[0]?.total_count ?? 0;

    res.json({
      items: rows.map((row) => ({
        ...mapCruise(row)
      })),
      page: q.page,
      limit: q.limit,
      total: Number(total),
      pages: Math.max(1, Math.ceil(Number(total) / q.limit))
    });
  })
);

catalogRouter.get(
  '/cruises/:id',
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    await expireStaleOrders();
    const cruise = await one(`SELECT ${CRUISE_FIELDS} ${CRUISE_JOINS} WHERE c.id = $1`, [
      req.params.id
    ]);
    if (!cruise) throw notFound('Круиз не найден');

    const cabins = await many(
      `WITH booked AS (
         SELECT cabin_id, sum(passengers_count)::int AS booked
           FROM orders
          WHERE cruise_id = $1
            AND status IN ('pending', 'paid')
            AND (status = 'paid' OR expires_at > now())
          GROUP BY cabin_id
       )
       SELECT d.id AS deck_id, d.name AS deck_name, d.position AS deck_position,
              cab.id, cab.number, cab.category, cab.capacity, cab.has_balcony,
              cab.base_price, cab.description,
              round(cab.base_price * $2, 2) AS price,
              GREATEST(cab.capacity - COALESCE(b.booked, 0), 0)::int AS available
         FROM decks d
         JOIN cabins cab ON cab.deck_id = d.id
         LEFT JOIN booked b ON b.cabin_id = cab.id
        WHERE d.ship_id = $3
        ORDER BY d.position, cab.number`,
      [req.params.id, cruise.price_multiplier, cruise.ship_id]
    );

    const stops = await many(
      `SELECT st.position, st.stay_hours, p.id AS port_id, p.name AS port_name,
              p.city, p.lat, p.lon
         FROM stops st
         JOIN ports p ON p.id = st.port_id
        WHERE st.route_id = $1
        ORDER BY st.position`,
      [cruise.route_id]
    );

    const reviews = await many(
      `SELECT r.id, r.rating, r.text, r.created_at::text AS created_at,
              u.full_name
         FROM reviews r
         JOIN users u ON u.id = r.user_id
        WHERE r.cruise_id = $1 AND r.moderation_status = 'approved'
        ORDER BY r.created_at DESC
        LIMIT 20`,
      [req.params.id]
    );

    const decksMap = new Map();
    for (const cabin of cabins) {
      const deckId = Number(cabin.deck_id);
      if (!decksMap.has(deckId)) {
        decksMap.set(deckId, {
          id: deckId,
          name: cabin.deck_name,
          position: Number(cabin.deck_position),
          cabins: []
        });
      }
      decksMap.get(deckId).cabins.push({
        id: Number(cabin.id),
        number: cabin.number,
        category: cabin.category,
        capacity: Number(cabin.capacity),
        hasBalcony: cabin.has_balcony,
        basePrice: Number(cabin.base_price),
        price: Number(cabin.price),
        available: Number(cabin.available),
        description: cabin.description
      });
    }

    const deckList = [...decksMap.values()].sort((a, b) => a.position - b.position);
    const allCabins = deckList.flatMap((deck) => deck.cabins);
    const seatsLeft = allCabins.reduce((sum, cabin) => sum + cabin.available, 0);
    const minPrice = allCabins.length
      ? Math.min(...allCabins.map((cabin) => Number(cabin.price)))
      : null;

    res.json({
      cruise: {
        ...mapCruise(cruise),
        minPrice,
        seatsLeft,
        stops: stops.map((stop) => ({
          position: Number(stop.position),
          stayHours: Number(stop.stay_hours),
          portId: Number(stop.port_id),
          portName: stop.port_name,
          city: stop.city,
          lat: Number(stop.lat),
          lon: Number(stop.lon)
        })),
        decks: [...decksMap.values()].sort((a, b) => a.position - b.position),
        reviews: reviews.map((review) => ({
          id: Number(review.id),
          rating: Number(review.rating),
          text: review.text,
          createdAt: review.created_at,
          author: review.full_name
        }))
      }
    });
  })
);

catalogRouter.get(
  '/services',
  asyncHandler(async (_req, res) => {
    const rows = await many(
      `SELECT id, name, category, price, charge_type, description
         FROM services
        WHERE active = true
        ORDER BY category, name`
    );
    res.json({
      items: rows.map((row) => ({
        id: Number(row.id),
        name: row.name,
        category: row.category,
        price: Number(row.price),
        chargeType: row.charge_type,
        description: row.description
      }))
    });
  })
);

catalogRouter.get(
  '/ships',
  asyncHandler(async (_req, res) => {
    const rows = await many(
      `SELECT s.id, s.name, s.ship_class, s.build_year, s.capacity, s.photo_url,
              s.description,
              (SELECT count(*) FROM decks d WHERE d.ship_id = s.id)::int AS decks_count
         FROM ships s
        ORDER BY s.name`
    );
    res.json({
      items: rows.map((row) => ({
        id: Number(row.id),
        name: row.name,
        shipClass: row.ship_class,
        buildYear: Number(row.build_year),
        capacity: Number(row.capacity),
        photoUrl: row.photo_url,
        description: row.description,
        decksCount: Number(row.decks_count)
      }))
    });
  })
);

catalogRouter.get(
  '/routes',
  asyncHandler(async (_req, res) => {
    const routes = await many(
      `SELECT r.id, r.name, r.river, r.description,
              op.id AS origin_id, op.name AS origin_name,
              dp.id AS destination_id, dp.name AS destination_name
         FROM routes r
         JOIN ports op ON op.id = r.origin_port_id
         JOIN ports dp ON dp.id = r.destination_port_id
        ORDER BY r.name`
    );
    const stops = await many(
      `SELECT st.route_id, st.position, st.stay_hours, p.id AS port_id,
              p.name AS port_name, p.city
         FROM stops st JOIN ports p ON p.id = st.port_id
        ORDER BY st.route_id, st.position`
    );

    res.json({
      items: routes.map((route) => ({
        id: Number(route.id),
        name: route.name,
        river: route.river,
        description: route.description,
        origin: { id: Number(route.origin_id), name: route.origin_name },
        destination: { id: Number(route.destination_id), name: route.destination_name },
        stops: stops
          .filter((stop) => Number(stop.route_id) === Number(route.id))
          .map((stop) => ({
            position: Number(stop.position),
            stayHours: Number(stop.stay_hours),
            portId: Number(stop.port_id),
            portName: stop.port_name,
            city: stop.city
          }))
      }))
    });
  })
);

catalogRouter.get(
  '/ports',
  asyncHandler(async (_req, res) => {
    const rows = await many('SELECT id, name, city, lat, lon FROM ports ORDER BY name');
    res.json({
      items: rows.map((row) => ({
        id: Number(row.id),
        name: row.name,
        city: row.city,
        lat: Number(row.lat),
        lon: Number(row.lon)
      }))
    });
  })
);

catalogRouter.post(
  '/reviews',
  authenticate,
  validate({ body: reviewSchema }),
  asyncHandler(async (req, res) => {
    const { cruiseId, rating, text } = req.body;
    const paid = await one(
      `SELECT 1 FROM orders
        WHERE user_id = $1 AND cruise_id = $2 AND status = 'paid'
        LIMIT 1`,
      [req.user.id, cruiseId]
    );
    if (!paid) {
      return res.status(403).json({
        error: 'Отзыв можно оставить только после оплаты круиза'
      });
    }

    const review = await one(
      `INSERT INTO reviews (user_id, cruise_id, rating, text, moderation_status)
       VALUES ($1, $2, $3, $4, 'approved')
       ON CONFLICT (user_id, cruise_id)
       DO UPDATE SET rating = EXCLUDED.rating, text = EXCLUDED.text,
                     moderation_status = 'approved', created_at = now()
       RETURNING id`,
      [req.user.id, cruiseId, rating, text]
    );

    await audit({
      userId: req.user.id,
      action: 'review_published',
      entity: 'review',
      entityId: review.id,
      ip: req.ip
    });

    res.status(201).json({ message: 'Отзыв опубликован', id: Number(review.id) });
  })
);

catalogRouter.get(
  '/health',
  optionalAuth,
  asyncHandler(async (_req, res) => {
    const row = await query('SELECT now() AS now');
    res.json({ status: 'ok', time: row.rows[0].now });
  })
);
