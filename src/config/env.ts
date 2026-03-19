import dotenv from 'dotenv';
dotenv.config();

const env = process.env.FLEXI_ENV ?? 'DEV';

export const config = {
  flexi: {
    env,
    apiKey:       process.env[`FLEXI_API_KEY_${env}`] ?? '',
    apiSecret:    process.env[`FLEXI_API_SECRET_${env}`] ?? '',
    password:     process.env[`FLEXI_PASSWORD_${env}`] ?? '',
    host:         process.env[`FLEXI_HOST_${env}`] ?? '',
    merchantId:   process.env[`FLEXI_MERCHANT_ID_${env}`] ?? '',
    merchantCode: process.env[`FLEXI_MERCHANT_CODE_${env}`] ?? '',
  },
  jwt: {
    secret:           process.env.JWT_SECRET ?? 'erb-payment-service',
    accessExpiresIn:  process.env.JWT_ACCESS_EXPIRES_IN ?? '60m',
  },
  redis: {
    url: process.env.REDIS_URL ?? 'redis://localhost:6379',
  },
  server: {
    port: parseInt(process.env.PORT ?? '8000', 10),
  },
};
