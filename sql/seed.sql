-- Демонстрационные данные ИС «Речные круизы»
-- Файл сгенерирован из server/migrations. Не редактировать вручную.

-- ============================================================
-- Демонстрационные данные ИС «Речные круизы»
-- Пароли демо-учётных записей указаны в README.md
-- ============================================================

INSERT INTO users (id, email, password_hash, full_name, phone, role) VALUES
(1, 'operator@river.ru', '$argon2id$v=19$m=19456,t=2,p=1$SBEeBETKh1fnkzkAmOa7RQ$fiNnG7aIfywimxIMY2cJrkGxqIqbWvvMFZYTF2yEX3E',
 'Орлова Мария Сергеевна', '+7 900 100-20-30', 'operator'),
(2, 'passenger@example.com', '$argon2id$v=19$m=19456,t=2,p=1$LAIKzpq/QdVisi16bKwrew$NySeW0opt9nnBwKzNkQZd7GU1uz/HAuL7umuzujCXT0',
 'Иванов Пётр Алексеевич', '+7 900 200-30-40', 'passenger'),
(3, 'demo@example.com', '$argon2id$v=19$m=19456,t=2,p=1$yVZ8etKYOhz5EASxzeEYrg$v8yzhNp/GgsCMPr81wwdxQaGvaDiZ7xhPasrmByXh/U',
 'Смирнова Анна Викторовна', '+7 900 300-40-50', 'passenger');

INSERT INTO ships (id, name, ship_class, build_year, capacity, photo_url, description) VALUES
(1, 'Александр Пушкин', '4*', 2019, 180, '/images/ship-pushkin.jpg',
 'Четырёхпалубный теплоход проекта PV300. Просторные каюты с панорамными окнами, ресторан русской кухни, панорамный бар и солнечная палуба.'),
(2, 'Василий Суриков', '4*', 2018, 160, '/images/ship-surikov.jpg',
 'Теплоход комфорт-класса для путешествий по Волге и Оке. Уютные каюты, фитнес-зона и вечерние развлекательные программы.'),
(3, 'Константин Коротков', '5*', 2021, 120, '/images/ship-korotkov.jpg',
 'Флагман флота: каюты люкс с балконами, спа-центр, авторская кухня и индивидуальное обслуживание.'),
(4, 'Октябрьская революция', '3*', 2010, 200, '/images/ship-october.jpg',
 'Классический теплоход для семейного отдыха. Доступные цены, просторные палубы и насыщенная экскурсионная программа.'),
(5, 'Семён Будённый', '4*', 2017, 150, '/images/ship-budenny.jpg',
 'Современный теплоход с панорамным лаунжем. Подходит для длительных круизов по Волге с остановками в старинных городах.');

INSERT INTO decks (id, ship_id, name, position) VALUES
(1, 1, 'Палуба 1', 1), (2, 1, 'Палуба 2', 2), (3, 1, 'Палуба 3', 3),
(4, 2, 'Палуба 1', 1), (5, 2, 'Палуба 2', 2), (6, 2, 'Палуба 3', 3),
(7, 3, 'Палуба 1', 1), (8, 3, 'Палуба 2', 2), (9, 3, 'Палуба 3', 3),
(10, 4, 'Палуба 1', 1), (11, 4, 'Палуба 2', 2), (12, 4, 'Палуба 3', 3),
(13, 5, 'Палуба 1', 1), (14, 5, 'Палуба 2', 2), (15, 5, 'Палуба 3', 3);

-- Каюты генерируются для каждой палубы: 6 кают с разными категориями
INSERT INTO cabins (deck_id, number, category, capacity, has_balcony, base_price, description)
SELECT d.id,
       (d.position * 100 + n)::text,
       CASE WHEN n <= 3 THEN 'Стандарт' WHEN n = 4 THEN 'Комфорт' WHEN n = 5 THEN 'Полулюкс' ELSE 'Люкс' END,
       CASE WHEN n = 6 THEN 2 ELSE 2 END,
       (n >= 4),
       22000 + (s.build_year - 2010) * 800 + d.position * 3500 + n * 5500,
       CASE
           WHEN n <= 3 THEN 'Двухместная каюта с окном, кондиционером и собственной ванной комнатой.'
           WHEN n = 4 THEN 'Двухместная каюта с балконом, панорамным окном и зоной отдыха.'
           WHEN n = 5 THEN 'Полулюкс с балконом, гостиной зоной и увеличенной площадью.'
           ELSE 'Люкс с балконом, гостиной, мини-баром и панорамным остеклением.'
       END
FROM decks d
JOIN ships s ON s.id = d.ship_id
CROSS JOIN generate_series(1, 6) AS n;

INSERT INTO ports (id, name, city, lat, lon) VALUES
(1, 'Московский речной порт', 'Москва', 55.755800, 37.617300),
(2, 'Речной порт Твери', 'Тверь', 56.858700, 35.917600),
(3, 'Причал Углича', 'Углич', 57.527500, 38.331700),
(4, 'Речной порт Ярославля', 'Ярославль', 57.626100, 39.884500),
(5, 'Речной порт Костромы', 'Кострома', 57.766500, 40.926900),
(6, 'Нижегородский речной порт', 'Нижний Новгород', 56.326900, 44.005900),
(7, 'Речной порт Казани', 'Казань', 55.796300, 49.108800),
(8, 'Самарский речной порт', 'Самара', 53.195900, 50.100200),
(9, 'Волгоградский речной порт', 'Волгоград', 48.708000, 44.513300),
(10, 'Астраханский речной порт', 'Астрахань', 46.349700, 48.040800),
(11, 'Причал Рязани', 'Рязань', 54.626900, 39.691600),
(12, 'Коломенский причал', 'Коломна', 55.079400, 38.778300),
(13, 'Причал Мурома', 'Муром', 55.574400, 42.052200),
(14, 'Причал Плёса', 'Плёс', 57.460600, 41.515400),
(15, 'Причал Мышкина', 'Мышкин', 57.733300, 38.450000),
(16, 'Чебоксарский речной порт', 'Чебоксары', 56.143900, 47.248900),
(17, 'Ульяновский речной порт', 'Ульяновск', 54.314200, 48.403100),
(18, 'Саратовский речной порт', 'Саратов', 51.533600, 46.034300);

INSERT INTO routes (id, name, river, origin_port_id, destination_port_id, description) VALUES
(1, 'Волга: Москва — Казань', 'Волга', 1, 7,
 'Семидневный круиз по Волге с остановками в Твери, Угличе, Ярославле, Костроме и Чебоксарах.'),
(2, 'Ока: Москва — Нижний Новгород', 'Ока', 1, 6,
 'Пятидневный круиз по Оке через Коломну, Рязань и Муром.'),
(3, 'Волга: Москва — Астрахань', 'Волга', 1, 10,
 'Двухнедельный круиз от Москвы до Астрахани с посещением Казани, Самары, Саратова и Волгограда.'),
(4, 'Волга: Казань — Волгоград', 'Волга', 7, 9,
 'Пятидневный круиз по среднему и нижнему течению Волги.'),
(5, 'Ока: Москва — Муром', 'Ока', 1, 13,
 'Короткий круиз выходного дня по Оке с остановками в Коломне и Рязани.'),
(6, 'Волга: Москва — Углич — Ярославль', 'Волга', 1, 4,
 'Четырёхдневный круиз по малым городам Золотого кольца.');

INSERT INTO stops (route_id, port_id, position, stay_hours) VALUES
(1, 1, 1, 0), (1, 2, 2, 3.0), (1, 3, 3, 4.0), (1, 4, 4, 5.0),
(1, 5, 5, 4.0), (1, 6, 6, 6.0), (1, 16, 7, 3.0), (1, 7, 8, 0),
(2, 1, 1, 0), (2, 12, 2, 3.0), (2, 11, 3, 4.0), (2, 13, 4, 3.0), (2, 6, 5, 0),
(3, 1, 1, 0), (3, 2, 2, 3.0), (3, 3, 3, 4.0), (3, 4, 4, 5.0), (3, 5, 5, 4.0),
(3, 6, 6, 6.0), (3, 7, 7, 8.0), (3, 8, 8, 6.0), (3, 18, 9, 5.0), (3, 9, 10, 6.0), (3, 10, 11, 0),
(4, 7, 1, 0), (4, 17, 2, 5.0), (4, 8, 3, 7.0), (4, 18, 4, 6.0), (4, 9, 5, 0),
(5, 1, 1, 0), (5, 12, 2, 3.0), (5, 11, 3, 4.0), (5, 13, 4, 0),
(6, 1, 1, 0), (6, 3, 2, 5.0), (6, 4, 3, 6.0), (6, 14, 4, 3.0), (6, 5, 5, 4.0);

INSERT INTO cruises (id, ship_id, route_id, departure_date, return_date, status, price_multiplier, port_fee_per_person, service_fee) VALUES
(1, 1, 1, '2027-05-12', '2027-05-19', 'scheduled', 1.00, 1200, 900),
(2, 2, 2, '2027-05-20', '2027-05-25', 'scheduled', 1.05, 1000, 800),
(3, 3, 3, '2027-06-02', '2027-06-16', 'scheduled', 1.25, 1800, 1500),
(4, 4, 4, '2027-06-10', '2027-06-15', 'scheduled', 0.95, 900, 700),
(5, 5, 5, '2027-06-18', '2027-06-22', 'scheduled', 1.00, 800, 600),
(6, 1, 6, '2027-07-01', '2027-07-05', 'scheduled', 1.10, 900, 700),
(7, 2, 1, '2027-07-10', '2027-07-17', 'scheduled', 1.15, 1200, 900),
(8, 3, 2, '2027-07-20', '2027-07-25', 'scheduled', 1.20, 1100, 900),
(9, 4, 3, '2027-08-01', '2027-08-15', 'scheduled', 1.10, 1800, 1500),
(10, 5, 4, '2027-08-10', '2027-08-15', 'scheduled', 1.05, 900, 700),
(11, 1, 5, '2027-08-20', '2027-08-24', 'scheduled', 1.10, 800, 600),
(12, 3, 6, '2027-09-01', '2027-09-05', 'scheduled', 1.15, 900, 700);

INSERT INTO services (id, name, category, price, charge_type, description) VALUES
(1, 'Экскурсия по Московскому Кремлю', 'excursion', 1800, 'per_person', 'Групповая экскурсия с гидом, 3 часа.'),
(2, 'Автобусная обзорная экскурсия', 'excursion', 1200, 'per_person', 'Обзорная поездка по историческому центру города.'),
(3, 'Пешеходная экскурсия по городу', 'excursion', 900, 'per_person', 'Прогулка с гидом по главным достопримечательностям.'),
(4, 'Пакет «Полный пансион»', 'meal', 4800, 'per_person', 'Завтрак, обед и ужин в ресторане на борту.'),
(5, 'Кофе-брейк на палубе', 'meal', 650, 'per_person', 'Чай, кофе и выпечка во время стоянки.'),
(6, 'Трансфер с вокзала', 'transfer', 1200, 'per_person', 'Групповой трансфер к теплоходу и обратно.'),
(7, 'Индивидуальный трансфер', 'transfer', 3500, 'per_order', 'Автомобиль с водителем на всю группу.'),
(8, 'Вечерняя развлекательная программа', 'entertainment', 800, 'per_person', 'Концерт, викторина или тематический вечер.'),
(9, 'Спа-процедуры', 'spa', 2600, 'per_person', 'Массаж или спа-ритуал по выбору.'),
(10, 'Wi-Fi премиум на весь рейс', 'internet', 500, 'per_order', 'Высокоскоростной интернет без ограничений.'),
(11, 'Услуги прачечной', 'laundry', 700, 'per_order', 'Стирка и глажка одежды на борту.'),
(12, 'Страхование путешественника', 'insurance', 950, 'per_person', 'Расширенная страховка на время круиза.'),
(13, 'Фотосъёмка на борту', 'other', 2200, 'per_order', 'Профессиональная фотосессия на палубе.');

INSERT INTO promo_codes (id, code, discount_type, value, valid_from, valid_until, usage_limit, used_count, active) VALUES
(1, 'RIVER10', 'percent', 10, '2026-01-01', '2027-12-31', 1000, 0, true),
(2, 'VOLGA2027', 'fixed', 5000, '2026-01-01', '2027-12-31', 500, 0, true),
(3, 'EARLY15', 'percent', 15, '2026-01-01', '2027-03-31', 100, 0, true);

-- Демонстрационный оплаченный заказ
INSERT INTO orders (id, user_id, cruise_id, cabin_id, status, passengers_count,
                    cabin_price, excursions_total, services_total, fees_total,
                    discount_total, total, created_at, expires_at)
SELECT 1, 2, 1, c.id, 'paid', 2,
       round(c.base_price * cr.price_multiplier, 2),
       3600, 0,
       cr.port_fee_per_person * 2 + cr.service_fee,
       0,
       round(c.base_price * cr.price_multiplier, 2) + 3600
           + cr.port_fee_per_person * 2 + cr.service_fee,
       now() - interval '2 days', now() + interval '1 day'
FROM cabins c
JOIN decks d ON d.id = c.deck_id
JOIN cruises cr ON cr.id = 1
WHERE d.ship_id = 1 AND d.position = 2 AND c.number = '204';

INSERT INTO order_services (order_id, service_id, quantity, unit_price, total)
VALUES (1, 1, 1, 1800, 3600);

INSERT INTO payments (id, order_id, amount, status, provider_payment_id, created_at)
SELECT 1, 1, total, 'succeeded', 'mock_seed_payment_1', now() - interval '2 days'
FROM orders WHERE id = 1;

INSERT INTO vouchers (id, order_id, number, status, formed_at, sent_at)
VALUES (1, 1, 'RV-2027-000001', 'sent', now() - interval '2 days', now() - interval '2 days');

-- Демонстрационный заказ в статусе ожидания оплаты
INSERT INTO orders (id, user_id, cruise_id, cabin_id, status, passengers_count,
                    cabin_price, excursions_total, services_total, fees_total,
                    discount_total, total, created_at, expires_at)
SELECT 2, 3, 6, c.id, 'pending', 1,
       round(c.base_price * cr.price_multiplier, 2),
       0, 0,
       cr.port_fee_per_person + cr.service_fee,
       0,
       round(c.base_price * cr.price_multiplier, 2)
           + cr.port_fee_per_person + cr.service_fee,
       now(), now() + interval '30 minutes'
FROM cabins c
JOIN decks d ON d.id = c.deck_id
JOIN cruises cr ON cr.id = 6
WHERE d.ship_id = 1 AND d.position = 1 AND c.number = '103';

INSERT INTO notifications (id, user_id, title, message, type, read_at, created_at) VALUES
(1, 2, 'Оплата получена', 'Заказ №1 оплачен. Электронный ваучер сформирован и отправлен на e-mail.', 'payment', now() - interval '1 day', now() - interval '2 days'),
(2, 2, 'Ваучер отправлен', 'Ваучер RV-2027-000001 отправлен на passenger@example.com.', 'voucher', NULL, now() - interval '2 days'),
(3, 3, 'Бронь создана', 'Заказ №2 ожидает оплаты. Резерв действует 30 минут.', 'booking', NULL, now());

INSERT INTO reviews (id, user_id, cruise_id, rating, text, moderation_status, created_at) VALUES
(1, 2, 1, 5, 'Отличный круиз: удобная каюта, интересные экскурсии и очень внимательный экипаж.', 'approved', now() - interval '10 days'),
(2, 3, 3, 4, 'Понравился маршрут и питание. Хотелось бы больше свободного времени в Казани.', 'approved', now() - interval '5 days');

-- Синхронизация последовательностей после вставки явных id
SELECT setval(pg_get_serial_sequence('users', 'id'), (SELECT max(id) FROM users));
SELECT setval(pg_get_serial_sequence('ships', 'id'), (SELECT max(id) FROM ships));
SELECT setval(pg_get_serial_sequence('decks', 'id'), (SELECT max(id) FROM decks));
SELECT setval(pg_get_serial_sequence('ports', 'id'), (SELECT max(id) FROM ports));
SELECT setval(pg_get_serial_sequence('routes', 'id'), (SELECT max(id) FROM routes));
SELECT setval(pg_get_serial_sequence('cruises', 'id'), (SELECT max(id) FROM cruises));
SELECT setval(pg_get_serial_sequence('services', 'id'), (SELECT max(id) FROM services));
SELECT setval(pg_get_serial_sequence('promo_codes', 'id'), (SELECT max(id) FROM promo_codes));
SELECT setval(pg_get_serial_sequence('orders', 'id'), (SELECT max(id) FROM orders));
SELECT setval(pg_get_serial_sequence('payments', 'id'), (SELECT max(id) FROM payments));
SELECT setval(pg_get_serial_sequence('vouchers', 'id'), (SELECT max(id) FROM vouchers));
SELECT setval(pg_get_serial_sequence('notifications', 'id'), (SELECT max(id) FROM notifications));
SELECT setval(pg_get_serial_sequence('reviews', 'id'), (SELECT max(id) FROM reviews));
