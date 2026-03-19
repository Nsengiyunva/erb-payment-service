// Equivalent of payments/payments/tasks.py (Celery -> BullMQ)
import { Queue, Worker } from 'bullmq';
import axios from 'axios';
import { logger } from '../config/logger';
import { config } from '../config/env';

const connection = { url: config.redis.url };

export const notifyQueue = new Queue('notify', { connection });

// Worker processes jobs from the queue (equivalent of Celery worker)
export const notifyWorker = new Worker(
  'notify',
  async (job) => {
    const { url, payload } = job.data as { url: string; payload: unknown };
    try {
      const response = await axios.post(url, payload, { timeout: 10_000 });
      return response.data;
    } catch (err) {
      logger.error(`Notification error for job ${job.id}: ${err}`);
      throw err; // BullMQ will retry based on job options
    }
  },
  { connection },
);

notifyWorker.on('failed', (job, err) => {
  logger.error(`Notify job ${job?.id} failed: ${err.message}`);
});

/** Enqueue a callback notification (replaces notify_task.delay()) */
export async function enqueueNotify(url: string, payload: unknown): Promise<void> {
  await notifyQueue.add('notify', { url, payload }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
  });
}
