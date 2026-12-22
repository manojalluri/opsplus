import { HttpError } from '../utils/httpError.js';

/**
 * Checks req.body or req.query against a zod schema. The cleaned result is
 * stored on req.valid, so controllers only ever see checked data.
 */
export const validate =
  (schema, source = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new HttpError(400, details[0].message, details));
    }

    req.valid = result.data;
    return next();
  };
