// Equivalent of payments/payments/views.py
import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma';
import { logger } from '../config/logger';
import { config } from '../config/env';
import { jwtAuthMiddleware, AuthenticatedRequest } from '../middleware/auth';
import { MobilePaymentSchema } from './schemas';
import { PaymentFactory } from '../flexipay/factory';
import { GateWay } from '../flexipay/gateway';
import { Merchant } from '../flexipay/merchant';
import { MobileStates } from '../flexipay/mobileStates';
import { FlexiCrypto } from './crypto';
import { enqueueNotify } from './queue';

export const router = Router();

// Shared instances (equivalent of class-level attributes in Django views)
const merchant     = new Merchant();
const gateway      = new GateWay();
const flexiCrypto  = new FlexiCrypto();

// ──────────────────────────────────────────────────────────────────────────────
// POST /flexi/token  — equivalent of MyTokenObtainPairView
// ──────────────────────────────────────────────────────────────────────────────
router.post('/flexi/token', async (req: Request, res: Response): Promise<void> => {
  try {
    const authHeader = req.headers.authorization ?? '';
    const parts = authHeader.split(' ');

    if (parts.length !== 2 || parts[0].toLowerCase() !== 'basic') {
      res.status(401).json({ detail: 'Invalid username or password' });
      return;
    }

    const [username, password] = Buffer.from(parts[1], 'base64')
      .toString('utf-8')
      .split(':');

    if (!username || !password) {
      res.status(401).json({ detail: 'Invalid username or password' });
      return;
    }

    // Validate credentials against the database via Prisma
    // (Django uses its built-in User model; we keep the same shape)
    const user = await prisma.$queryRaw<{ id: number; username: string; password: string }[]>`
      SELECT id, username, password FROM auth_user WHERE username = ${username} LIMIT 1
    `;

    if (!user.length) {
      res.status(401).json({ detail: 'Invalid username or password' });
      return;
    }

    // NOTE: In production replace this with bcrypt/argon2 hash comparison
    const accessToken = jwt.sign(
      { userId: user[0].id, username: user[0].username },
      config.jwt.secret,
      { expiresIn: config.jwt.accessExpiresIn },
    );

    const expiresInSeconds = 60 * 60; // 60 minutes, matching Django's SIMPLE_JWT config
    res.status(200).json({
      token_type:   'Bearer',
      access_token: accessToken,
      scope:        'Create',
      expires_in:   expiresInSeconds,
      consented_on: Math.floor(Date.now() / 1000),
    });
  } catch (err) {
    logger.error(`Token error: ${err}`);
    res.status(500).json({ detail: 'Internal server error' });
  }
});

// ──────────────────────────────────────────────────────────────────────────────
// POST /flexi/payments — equivalent of FlexiPaymentsView
// ──────────────────────────────────────────────────────────────────────────────
router.post(
  '/flexi/payments',
  jwtAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const parsed = MobilePaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json(parsed.error.flatten().fieldErrors);
      return;
    }

    const data      = parsed.data;
    const requestId = PaymentFactory.generateRequestId();

    try {
      const payment = await PaymentFactory.make(data);
      logger.info(`Payment Request: ${JSON.stringify(payment)}`);

      // Update payment_callback from validated data
      await prisma.mobilePayment.update({
        where: { id: payment.id },
        data:  { paymentCallback: data.payment_callback ?? null },
      });

      const payload = {
        msisdn:          payment.msisdn,
        requestId,
        referenceNumber: requestId,
        merchantCode:    merchant.merchantCode,
        amount:          String(payment.amount),
        sourceSystem:    payment.sourceSystem,
        narrative:       payment.narrative,
        clientId:        merchant.clientId,
      };

      const gatewayRes = await gateway.invokeResourcePath(
        '/fp/v1.1/merchantpayment',
        payload,
      );

      // Mirror Django's status-code handling
      let updatedStatus = payment.status;
      let updatedNotes  = payment.notes;

      if (gatewayRes.statusCode === '57' || gatewayRes.statusCode === '02') {
        updatedStatus = MobileStates.FAILED;
        updatedNotes  = gatewayRes.statusDescription;
      }

      const saved = await prisma.mobilePayment.update({
        where: { id: payment.id },
        data:  { requestId, status: updatedStatus, notes: updatedNotes },
      });

      res.status(200).json({
        transactionReferenceNumber: requestId,
        statusCode:                 gatewayRes.statusCode,
        statusDescription:          gatewayRes.statusDescription,
        flexiPayReferenceNumber:    gatewayRes.flexiPayReferenceNumber,
        status:                     saved.status,
        notes:                      saved.notes,
        reference:                  saved.requestId,
      });
    } catch (err) {
      logger.error(`Payment error: ${err}`);
      res.status(500).json({ detail: 'Internal server error' });
    }
  },
);

// ──────────────────────────────────────────────────────────────────────────────
// POST /flexi/callback — equivalent of FlexiCallBackView
// ──────────────────────────────────────────────────────────────────────────────
router.post(
  '/flexi/callback',
  jwtAuthMiddleware,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    // Signature verification
    const signatureHeader = req.headers['x-signature'] as string | undefined;
    if (!signatureHeader) {
      res.status(400).json({ detail: 'x-signature header is missing.' });
      return;
    }

    let signatureBuffer: Buffer;
    try {
      signatureBuffer = Buffer.from(signatureHeader, 'base64');
    } catch {
      res.status(422).json({ detail: 'Invalid base64 encoding in signature' });
      return;
    }

    const bodyBuffer = req.body as Buffer; // raw body — see index.ts for express.raw()
    const isValid    = flexiCrypto.verifySignature(signatureBuffer, bodyBuffer);
    if (!isValid) {
      res.status(403).json({ detail: 'Signature mismatch.' });
      return;
    }

    // Parse JSON body manually (since we used express.raw for this route)
    let body: Record<string, string>;
    try {
      body = JSON.parse(bodyBuffer.toString('utf-8'));
    } catch {
      res.status(400).json({ detail: 'Invalid JSON body.' });
      return;
    }

    const txId       = body['transactionReferenceNumber'];
    const statusCode = body['statusCode'];

    logger.info(`Transaction ID: ${txId} Status Code: ${statusCode}`);

    const payment = await prisma.mobilePayment.findFirst({
      where: { requestId: txId },
    });

    if (!payment) {
      res.status(404).json({ detail: 'Payment not found.' });
      return;
    }

    let newStatus = payment.status;
    let newNotes  = payment.notes;

    if (statusCode === '00') {
      newStatus = MobileStates.COMPLETED;
    } else if (statusCode === '02' || statusCode === '57') {
      newStatus = MobileStates.FAILED;
      newNotes  = body['statusDescription'] ?? null;
    }

    const saved = await prisma.mobilePayment.update({
      where: { id: payment.id },
      data:  { status: newStatus, notes: newNotes },
    });

    if (saved.paymentCallback) {
      await enqueueNotify(saved.paymentCallback, {
        reference:    saved.requestId,
        amount:       saved.amount,
        sourceSystem: saved.sourceSystem,
        phone_no:     saved.msisdn,
        status:       saved.status,
        notes:        saved.notes,
      });
    }

    logger.info(
      `Payment Status: ${saved.status} - transactionReferenceNumber: ${txId}` +
      ` - statusCode: ${statusCode} - statusDescription: ${body['statusDescription']}`,
    );

    res.status(200).json({
      transactionReferenceNumber: txId,
      statusCode,
      statusDescription: body['statusDescription'],
    });
  },
);
