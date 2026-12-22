import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/error.js';
import { router } from './routes/index.js';

const clientDist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

export function createApp() {
  const app = express();

  // Behind a host's proxy, this makes rate limiting see the real client IP.
  if (env.nodeEnv === 'production') app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: env.clientOrigin }));
  app.use(express.json({ limit: '20kb' }));
  if (env.nodeEnv === 'development') app.use(morgan('dev'));

  app.use('/api', router);
  app.use('/api', notFound);

  // In production the same server also serves the built React app.
  if (env.nodeEnv === 'production' && existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('/{*path}', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
