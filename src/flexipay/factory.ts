// Equivalent of payments/flexipay/factory.py
import { prisma } from '../config/prisma';
import { MobileStates } from './mobileStates';
import { MobilePayment } from '@prisma/client';

export interface PaymentInput {
  phone_no:         string;
  amount:           number;
  narrative:        string;
  sent_from:        string;
  source_system:    string;
  payment_callback?: string | null;
}

export class PaymentFactory {

  static getSourceSystem(phoneNo: string): string {
    const mtnPrefixes    = ['077', '078', '076'];
    const airtelPrefixes = ['070', '075', '074'];

    if (mtnPrefixes.some((p) => phoneNo.startsWith(p))) return 'MTN';
    if (airtelPrefixes.some((p) => phoneNo.startsWith(p))) return 'AIRTEL';
    throw new Error('Unknown MNO');
  }

  static getMsisdn(phoneNo: string): string {
    return '256' + phoneNo.slice(1);
  }

  static generateRequestId(): string {
    return Array.from({ length: 12 }, () => Math.floor(Math.random() * 10)).join('');
  }

  static async make(data: PaymentInput): Promise<MobilePayment> {
    const payment = await prisma.mobilePayment.create({
      data: {
        status:          MobileStates.INITIATED,
        amount:          data.amount,
        msisdn:          PaymentFactory.getMsisdn(data.phone_no),
        sourceSystem:    data.source_system,
        narrative:       data.narrative,
        sentFrom:        data.sent_from,
        paymentCallback: data.payment_callback ?? null,
      },
    });
    return payment;
  }
}
