// Equivalent of payments/payments/serializer.py — using Zod for validation
import { z } from 'zod';

export const MobilePaymentSchema = z.object({
  phone_no:         z.string().max(15),
  amount:           z.number().positive(),
  narrative:        z.string().max(255),
  sent_from:        z.string().max(50),
  source_system:    z.string().max(50),
  payment_callback: z.string().max(255).nullable().optional(),
});

export type MobilePaymentInput = z.infer<typeof MobilePaymentSchema>;
