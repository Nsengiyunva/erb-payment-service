import winston from 'winston';
import path from 'path';

export const logger = winston.createLogger({
  level: 'debug',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(({ level, message, timestamp, ...meta }) => {
      const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
      return `${level.toUpperCase()} ${timestamp} ${message}${metaStr}`;
    }),
  ),
  transports: [
    new winston.transports.File({
      filename: path.join(process.cwd(), 'debug.log'),
    }),
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple(),
      ),
    }),
  ],
});
