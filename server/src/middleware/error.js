import { HttpError } from '../utils/httpError.js';

export function notFound(req, _res, next) {
  next(new HttpError(404, `No route for ${req.method} ${req.originalUrl}`));
}

/** Turns every error into the same JSON shape: { error, details? } */
// Express recognises error handlers by their four arguments.
export function errorHandler(err, _req, res, _next) {
  let status = err.status ?? 500;
  let message = err.message;

  if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid id';
  } else if (err.code === 11000) {
    status = 409;
    message = `That ${Object.keys(err.keyValue ?? { value: 1 })[0]} is already in use`;
  } else if (err.name === 'VersionError') {
    status = 409;
    message = 'Someone else just changed this incident. Reload and try again';
  } else if (err.type === 'entity.parse.failed') {
    message = 'The request body is not valid JSON';
  }

  if (status >= 500) {
    console.error(err);
    message = 'Something went wrong on the server';
  }

  res.status(status).json({ error: message, details: err.details });
}
