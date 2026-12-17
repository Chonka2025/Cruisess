# API «Речные круизы»

Базовый префикс: `/api`. Формат — JSON. Аутентификация — заголовок:

```
Authorization: Bearer <accessToken>
```

Access-токен действует 1 час. Refresh-токен передаётся в httpOnly-cookie `rc_refresh` (путь `/api/auth`) и обновляется через `POST /api/auth/refresh`.

## Ошибки

Единый формат:

```json
{
  "error": "Ошибка валидации данных",
  "details": [
    { "field": "email", "message": "Некорректный e-mail" }
  ]
}
```

| Код | Значение |
| --- | --- |
| 400 | неверный запрос или валидация |
| 401 | нет/истёк токен, неверные учётные данные |
| 403 | недостаточно прав |
| 404 | объект не найден |
| 409 | конфликт (занятая каюта, лимит промокода) |
| 429 | превышен rate limit |
| 500 | внутренняя ошибка |

---

## Аутентификация

| Метод | Путь | Доступ | Описание |
| --- | --- | --- | --- |
| POST | `/auth/register` | публично | регистрация пассажира |
| POST | `/auth/login` | публично | вход, возвращает `user` и `accessToken` |
| POST | `/auth/refresh` | cookie | новый access-токен по refresh-cookie |
| POST | `/auth/logout` | cookie | отзыв refresh-токена и очистка cookie |
| POST | `/auth/forgot-password` | публично | письмо со ссылкой сброса |
| POST | `/auth/reset-password` | публично | смена пароля по токену |
| GET | `/auth/me` | токен | текущий пользователь |

### Регистрация

```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "Password123",
  "fullName": "Иванов Иван Иванович",
  "phone": "+7 900 000-00-00"
}
```

Пароль: 8–72 символа, минимум одна буква и одна цифра.

### Вход

```http
POST /api/auth/login

{ "email": "passenger@example.com", "password": "Passenger123!" }
```

Ответ:

```json
{
  "user": {
    "id": 2,
    "email": "passenger@example.com",
    "fullName": "Пётр Петров",
    "phone": "+7 900 111-22-33",
    "role": "passenger"
  },
  "accessToken": "eyJhbGciOi..."
}
```

---

## Профиль

| Метод | Путь | Доступ | Описание |
| --- | --- | --- | --- |
| PATCH | `/profile` | пассажир | изменить ФИО и телефон |
| POST | `/profile/password` | пассажир | сменить пароль |
| DELETE | `/profile` | пассажир | удалить аккаунт (с подтверждением паролем) |

```http
PATCH /api/profile
{ "fullName": "Новое Имя", "phone": "+7 900 000-00-00" }

POST /api/profile/password
{ "currentPassword": "OldPassword1", "newPassword": "NewPassword2" }

DELETE /api/profile
{ "password": "CurrentPassword1" }
```

---

## Каталог (публичный)

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/cruises` | список рейсов с фильтрами и пагинацией |
| GET | `/cruises/:id` | карточка круиза: палубы, каюты, стоянки, отзывы |
| GET | `/services` | дополнительные услуги |
| GET | `/ships` | теплоходы |
| GET | `/routes` | маршруты |
| GET | `/ports` | порты |
| POST | `/reviews` | отзыв (требуется токен) |
| GET | `/health` | проверка работоспособности |

### Параметры `GET /cruises`

| Параметр | Тип | Описание |
| --- | --- | --- |
| `dateFrom`, `dateTo` | `YYYY-MM-DD` | диапазон дат отправления |
| `maxPrice` | число | максимальная цена |
| `shipClass` | строка | класс теплохода |
| `river` | строка | Волга / Ока |
| `durationMin`, `durationMax` | целое | длительность в днях |
| `q` | строка | поиск по названию теплохода/маршрута |
| `sort` | enum | `date_asc`, `date_desc`, `price_asc`, `price_desc`, `duration_asc` |
| `page` | целое | страница, с 1 |
| `limit` | 1–50 | размер страницы, по умолчанию 9 |

Ответ:

```json
{
  "items": [
    {
      "id": 1,
      "departureDate": "2027-05-12",
      "returnDate": "2027-05-19",
      "durationDays": 7,
      "minPrice": 38200,
      "seatsLeft": 74,
      "ship": { "id": 1, "name": "Александр Пушкин", "shipClass": "Комфорт" },
      "route": { "id": 1, "name": "Москва — Санкт-Петербург", "river": "Волга" }
    }
  ],
  "page": 1,
  "limit": 9,
  "total": 12,
  "pages": 2
}
```

### Карточка `GET /cruises/:id`

Дополнительно возвращает `stops` (координаты для карты), `decks[].cabins[]` (цена, вместимость, доступность) и `reviews`.

---

## Заказы

| Метод | Путь | Доступ | Описание |
| --- | --- | --- | --- |
| POST | `/orders/quote` | публично | расчёт стоимости без создания заказа |
| POST | `/orders` | пассажир | создать бронь (статус `pending`, резерв 30 мин) |
| GET | `/orders/my` | пассажир | список своих заказов |
| GET | `/orders/:id` | автор/оператор | детали заказа |
| POST | `/orders/:id/cancel` | автор/оператор | отмена или возврат |
| POST | `/orders/:id/pay` | пассажир | оплата |
| GET | `/orders/:id/voucher` | автор/оператор | PDF-ваучер |
| POST | `/orders/:id/voucher/send` | автор/оператор | повторная отправка PDF-ваучера на e-mail заказа |

### Расчёт и создание

```http
POST /api/orders/quote
{
  "cruiseId": 1,
  "cabinId": 3,
  "passengers": 2,
  "services": [
    { "serviceId": 1, "quantity": 2 },
    { "serviceId": 5, "quantity": 1 }
  ],
  "promoCode": "VOLGA10"
}
```

`POST /orders` принимает те же поля и создаёт заказ. Промокод применяется один раз и увеличивает счётчик использований.

Ответ `quote`:

```json
{
  "quote": {
    "cabinPrice": 76400,
    "excursionsTotal": 3000,
    "servicesTotal": 1200,
    "feesTotal": 2600,
    "discountTotal": 7640,
    "total": 75560,
    "lines": [
      { "serviceId": 1, "quantity": 2, "unitPrice": 1500, "total": 3000 }
    ],
    "promo": { "code": "VOLGA10", "discountType": "percent", "value": 10 }
  }
}
```

Суммы — в рублях, внутри расчёт ведётся в копейках.

### Оплата

```http
POST /api/orders/3/pay
{
  "cardNumber": "4242 4242 4242 4242",
  "holder": "IVAN IVANOV",
  "expiry": "12/30",
  "cvv": "123"
}
```

Тестовые карты: `4242 4242 4242 4242` — успех, `4000 0000 0000 0002` — отказ. При успехе заказ переходит в `paid`, создаётся платёж, ваучер и уведомление, письмо сохраняется в `server/var/mail/`.

### Отмена

- `pending` → `cancelled`;
- `paid` → `refunded`, платёж помечается возвращённым.

Ваучер доступен после оплаты: `GET /api/orders/:id/voucher` возвращает `application/pdf` с `Content-Disposition`. Маршрут `POST /api/orders/:id/voucher/send` повторно формирует PDF и отправляет его на e-mail владельца заказа, переводит ваучер в статус `sent` и записывает письмо в `server/var/mail/`; ответ — `{ "message": "Ваучер отправлен на почту" }`.

---

## Уведомления

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/notifications?page=1&limit=20` | список уведомлений и число непрочитанных |
| POST | `/notifications/:id/read` | отметить одно прочитанным |
| POST | `/notifications/read-all` | отметить все прочитанными |

---

## Панель оператора

Все эндпоинты требуют роль `operator`.

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/operator/stats` | сводная статистика |
| GET | `/operator/orders?status=&page=&limit=` | заказы всех пользователей |
| PATCH | `/operator/orders/:id/status` | смена статуса: `paid`, `cancelled`, `refunded` |
| GET | `/operator/cruises` | рейсы |
| POST | `/operator/cruises` | создать рейс |
| PATCH | `/operator/cruises/:id` | изменить рейс |
| DELETE | `/operator/cruises/:id` | удалить рейс |
| GET | `/operator/ships` | теплоходы |
| POST | `/operator/ships` | создать теплоход |
| PATCH | `/operator/ships/:id` | изменить теплоход |
| DELETE | `/operator/ships/:id` | удалить теплоход |
| POST | `/operator/uploads` | загрузить изображение (`multipart/form-data`, поле `photo`) |
| GET | `/operator/cabins?shipId=` | каюты теплохода |
| POST | `/operator/cabins` | создать каюту |
| PATCH | `/operator/cabins/:id` | изменить каюту |
| DELETE | `/operator/cabins/:id` | удалить каюту |
| GET | `/operator/routes` | маршруты |
| POST | `/operator/routes` | создать маршрут со стоянками |
| PATCH | `/operator/routes/:id` | изменить маршрут |
| DELETE | `/operator/routes/:id` | удалить маршрут |
| GET | `/operator/services` | услуги |
| POST | `/operator/services` | создать услугу |
| PATCH | `/operator/services/:id` | изменить услугу |
| DELETE | `/operator/services/:id` | удалить услугу |
| GET | `/operator/promos` | промокоды |
| POST | `/operator/promos` | создать промокод |
| PATCH | `/operator/promos/:id` | изменить промокод |
| DELETE | `/operator/promos/:id` | удалить промокод |

### Пример создания рейса

```http
POST /api/operator/cruises
{
  "shipId": 1,
  "routeId": 1,
  "departureDate": "2027-08-01",
  "returnDate": "2027-08-08",
  "priceMultiplier": 1.15,
  "portFeePerPerson": 900,
  "serviceFee": 450,
  "status": "scheduled"
}
```

### Пример маршрута

```http
POST /api/operator/routes
{
  "name": "Москва — Тверь — Москва",
  "river": "Волга",
  "originPortId": 1,
  "destinationPortId": 1,
  "description": "Короткий маршрут выходного дня",
  "stops": [
    { "portId": 1, "stayHours": 0 },
    { "portId": 2, "stayHours": 6 },
    { "portId": 1, "stayHours": 0 }
  ]
}
```

### Пример промокода

```http
POST /api/operator/promos
{
  "code": "VOLGA10",
  "discountType": "percent",
  "value": 10,
  "validFrom": "2026-01-01",
  "validUntil": "2027-12-31",
  "usageLimit": 100,
  "active": true
}
```
