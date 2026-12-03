import { AppError } from '../utils/errors.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Маршрут ${req.method} ${req.path} не найден` });
}

const PG_ERRORS = {
  23505: [409, 'Запись с такими данными уже существует'],
  23503: [409, 'Связанная запись не найдена или ещё используется'],
  23514: [400, 'Данные нарушают ограничения базы данных'],
  '22P02': [400, 'Некорректный формат данных'],
  '22007': [400, 'Некорректная дата'],
  '22003': [400, 'Числовое значение вне допустимого диапазона']
};

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, _next) {
  if (error instanceof AppError) {
    return res.status(error.status).json({
      error: error.message,
      ...(error.details ? { details: error.details } : {})
    });
  }

  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Некорректный JSON в теле запроса' });
  }

  if (error?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Файл превышает допустимый размер (2 МБ)' });
  }

  if (error?.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ error: 'Неожиданное поле с файлом' });
  }

  const pg = PG_ERRORS[error?.code];
  if (pg) {
    return res.status(pg[0]).json({ error: pg[1] });
  }

  console.error('[error]', req.method, req.originalUrl, error);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
}
