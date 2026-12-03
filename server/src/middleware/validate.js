import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';

function zodDetails(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message
  }));
}

/**
 * Валидация body/query/params на сервере — независимо от клиента.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    try {
      if (schemas.params) req.params = schemas.params.parse(req.params);
      if (schemas.query) req.query = schemas.query.parse(req.query);
      if (schemas.body) req.body = schemas.body.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(new AppError(400, 'Ошибка валидации данных', zodDetails(error)));
      } else {
        next(error);
      }
    }
  };
}
