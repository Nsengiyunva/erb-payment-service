import 'dotenv/config';
import express from 'express';
import { router } from './payments/views';
import { logger } from './config/logger';
import { config } from './config/env';

const app = express();


app.use('/flexi/callback', express.raw({ type: 'application/json' }));

// Standard JSON parsing for all other routes
app.use(express.json());

// Mount all routes
app.use('/', router);

// 404 handler
app.use((_req: express.Request, res: express.Response) => {
  res.status(404).json({ detail: 'Not found.' });
});

// Global error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error(`Unhandled error: ${err.message}`);
  res.status(500).json({ detail: 'Internal server error.' });
});

app.listen(config.server.port, () => {
  logger.info(`ERB Payments server running on port ${config.server.port}`);
});

export default app;
