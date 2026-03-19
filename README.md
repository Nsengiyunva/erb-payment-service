# erb-payments (Node.js / TypeScript)

> A faithful Node.js + TypeScript conversion of the original Django/Python ERB Payments API.

## Architecture mapping

| Python / Django                        | Node.js / TypeScript                      |
|----------------------------------------|-------------------------------------------|
| Django REST Framework views            | Express.js routers (`src/payments/views.ts`) |
| `rest_framework.serializers`           | Zod schemas (`src/payments/schemas.ts`)   |
| `JWTAuthentication` + `IsAuthenticated`| Express middleware (`src/middleware/auth.ts`) |
| Django ORM (`MobilePayment.objects`)   | Prisma ORM (`prisma/schema.prisma`)       |
| Celery task (`notify_task.delay`)      | BullMQ queue (`src/payments/queue.ts`)    |
| `pycryptodome` RSA signing             | `node-forge` RSA signing (`src/flexipay/gateway.ts`) |
| `settings.py`                          | `src/config/env.ts` + `.env`              |
| Python `logging`                       | Winston logger (`src/config/logger.ts`)   |
| Django migrations                      | Prisma migrations (`prisma/schema.prisma`)|

## Project structure

```
src/
├── index.ts                   # Express app entry point
├── config/
│   ├── env.ts                 # Env vars (replaces settings.py)
│   ├── logger.ts              # Winston logger
│   └── prisma.ts              # Prisma client singleton
├── flexipay/
│   ├── auth.ts                # FlexiPay OAuth2 auth
│   ├── gateway.ts             # HTTP gateway + RSA payload signing
│   ├── merchant.ts            # Merchant helper
│   ├── factory.ts             # Payment creation factory
│   ├── mobileStates.ts        # Payment state constants
│   └── utils.ts               # Debug/test utilities
└── payments/
    ├── schemas.ts             # Zod request validation
    ├── crypto.ts              # RSA signature verification (callback)
    ├── queue.ts               # BullMQ async notification queue
    └── views.ts               # Express route handlers
prisma/
└── schema.prisma              # Database schema (MySQL)
```

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Copy and fill in environment variables
cp .env.example .env

# 3. Generate Prisma client
npm run prisma:generate

# 4. Run database migrations
npm run prisma:migrate

# 5. Start development server
npm run dev

# 6. Build for production
npm run build && npm start
```

## API Endpoints

| Method | Path              | Auth          | Description                          |
|--------|-------------------|---------------|--------------------------------------|
| POST   | `/flexi/token`    | Basic Auth    | Obtain a JWT access token            |
| POST   | `/flexi/payments` | Bearer JWT    | Initiate a FlexiPay mobile payment   |
| POST   | `/flexi/callback` | Bearer JWT    | Receive FlexiPay payment callback    |

## Key files to configure

- `private.key` — RSA private key for signing outgoing payloads
- `stanbic_pub.txt` — RSA public key for verifying incoming callback signatures
- `.env` — All credentials and environment settings
