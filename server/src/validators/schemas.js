import { z } from 'zod';

export const idParam = z.object({
  id: z.coerce.number().int().positive('Некорректный идентификатор')
});

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(5, 'Укажите e-mail')
  .max(254, 'E-mail слишком длинный')
  .email('Некорректный e-mail');

const password = z
  .string()
  .min(8, 'Пароль должен содержать минимум 8 символов')
  .max(72, 'Пароль слишком длинный')
  .regex(/[A-Za-zА-Яа-я]/, 'Пароль должен содержать хотя бы одну букву')
  .regex(/\d/, 'Пароль должен содержать хотя бы одну цифру');

const phone = z
  .string()
  .trim()
  .max(30, 'Телефон слишком длинный')
  .regex(/^[+\d\s()-]{7,30}$/, 'Некорректный формат телефона')
  .optional()
  .or(z.literal('').transform(() => undefined));

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Дата должна быть в формате ГГГГ-ММ-ДД');

export const registerSchema = z.object({
  email,
  password,
  fullName: z.string().trim().min(3, 'Укажите ФИО').max(120, 'ФИО слишком длинное'),
  phone
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Введите пароль').max(72)
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({
  token: z.string().min(20, 'Некорректный токен'),
  password
});

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(3).max(120).optional(),
    phone
  })
  .refine((data) => data.fullName !== undefined || data.phone !== undefined, {
    message: 'Нет данных для обновления'
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Введите текущий пароль'),
  newPassword: password
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Подтвердите удаление паролем')
});

export const catalogQuerySchema = z.object({
  dateFrom: isoDate.optional(),
  dateTo: isoDate.optional(),
  maxPrice: z.coerce.number().positive().optional(),
  shipClass: z.string().trim().max(20).optional(),
  river: z.string().trim().max(50).optional(),
  durationMin: z.coerce.number().int().min(1).max(30).optional(),
  durationMax: z.coerce.number().int().min(1).max(30).optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(['date_asc', 'date_desc', 'price_asc', 'price_desc', 'duration_asc']).default('date_asc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(9)
});

const selectedService = z.object({
  serviceId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().min(1).max(20).default(1)
});

export const quoteSchema = z.object({
  cruiseId: z.coerce.number().int().positive(),
  cabinId: z.coerce.number().int().positive(),
  passengers: z.coerce.number().int().min(1).max(4),
  services: z.array(selectedService).max(20).default([]),
  promoCode: z.string().trim().max(40).optional().or(z.literal('').transform(() => undefined))
});

export const createOrderSchema = quoteSchema;

export const paySchema = z.object({
  cardNumber: z
    .string()
    .transform((value) => value.replace(/\s+/g, ''))
    .pipe(z.string().regex(/^\d{16}$/, 'Номер карты должен содержать 16 цифр')),
  holder: z.string().trim().min(3, 'Укажите держателя карты').max(80),
  expiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Срок действия в формате ММ/ГГ'),
  cvv: z.string().regex(/^\d{3,4}$/, 'CVV содержит 3–4 цифры')
});

export const reviewSchema = z.object({
  cruiseId: z.coerce.number().int().positive(),
  rating: z.coerce.number().int().min(1).max(5),
  text: z.string().trim().min(10, 'Отзыв должен содержать минимум 10 символов').max(2000)
});

export const operatorCruiseSchema = z
  .object({
    shipId: z.coerce.number().int().positive(),
    routeId: z.coerce.number().int().positive(),
    departureDate: isoDate,
    returnDate: isoDate,
    priceMultiplier: z.coerce.number().min(0.1).max(10),
    portFeePerPerson: z.coerce.number().min(0).max(1_000_000),
    serviceFee: z.coerce.number().min(0).max(1_000_000),
    status: z.enum(['scheduled', 'cancelled', 'completed']).default('scheduled')
  })
  .refine((data) => data.returnDate > data.departureDate, {
    message: 'Дата возвращения должна быть позже даты отправления',
    path: ['returnDate']
  });

export const operatorShipSchema = z.object({
  name: z.string().trim().min(2).max(120),
  shipClass: z.string().trim().min(1).max(20),
  buildYear: z.coerce.number().int().min(1950).max(2100),
  capacity: z.coerce.number().int().min(1).max(2000),
  photoUrl: z.string().trim().max(500).optional().or(z.literal('').transform(() => undefined)),
  description: z.string().trim().max(2000).optional().or(z.literal('').transform(() => undefined))
});

export const operatorRouteSchema = z.object({
  name: z.string().trim().min(3).max(160),
  river: z.string().trim().min(2).max(50),
  originPortId: z.coerce.number().int().positive(),
  destinationPortId: z.coerce.number().int().positive(),
  description: z.string().trim().max(2000).optional(),
  stops: z
    .array(
      z.object({
        portId: z.coerce.number().int().positive(),
        stayHours: z.coerce.number().min(0).max(72)
      })
    )
    .min(2, 'В маршруте должно быть минимум две стоянки')
});

export const operatorServiceSchema = z.object({
  name: z.string().trim().min(2).max(160),
  category: z.enum([
    'excursion', 'meal', 'transfer', 'entertainment',
    'spa', 'internet', 'laundry', 'insurance', 'other'
  ]),
  price: z.coerce.number().min(0).max(1_000_000),
  chargeType: z.enum(['per_person', 'per_order']),
  description: z.string().trim().max(1000).optional(),
  active: z.coerce.boolean().default(true)
});

export const operatorPromoSchema = z
  .object({
    code: z.string().trim().toUpperCase().min(3).max(40).regex(/^[A-Z0-9_-]+$/, 'Только латинские буквы, цифры, _ и -'),
    discountType: z.enum(['percent', 'fixed']),
    value: z.coerce.number().positive().max(1_000_000),
    validFrom: isoDate,
    validUntil: isoDate,
    usageLimit: z.coerce.number().int().min(1).max(1_000_000),
    active: z.coerce.boolean().default(true)
  })
  .refine((data) => data.validUntil >= data.validFrom, {
    message: 'Дата окончания раньше даты начала',
    path: ['validUntil']
  })
  .refine((data) => data.discountType !== 'percent' || data.value <= 100, {
    message: 'Процентная скидка не может превышать 100',
    path: ['value']
  });

export const operatorCabinSchema = z.object({
  deckId: z.coerce.number().int().positive(),
  number: z.string().trim().min(1).max(10),
  category: z.enum(['Стандарт', 'Комфорт', 'Полулюкс', 'Люкс']),
  capacity: z.coerce.number().int().min(1).max(4),
  hasBalcony: z.coerce.boolean().default(false),
  basePrice: z.coerce.number().positive().max(10_000_000),
  description: z.string().trim().max(1000).optional()
});

export const operatorOrderStatusSchema = z.object({
  status: z.enum(['paid', 'cancelled', 'refunded'])
});

export const operatorOrdersQuerySchema = z.object({
  status: z.enum(['pending', 'paid', 'cancelled', 'refunded']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export const operatorCabinsQuerySchema = z.object({
  shipId: z.coerce.number().int().positive()
});
