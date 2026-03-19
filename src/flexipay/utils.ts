// Equivalent of payments/flexipay/utils.py
import { GateWay } from './gateway';
import { Merchant } from './merchant';
import { PaymentFactory } from './factory';

export async function generatePayment(
  source: string,
  amount: string,
  msisdn: string,
) {
  const requestId = PaymentFactory.generateRequestId();
  const merchant  = new Merchant();
  const gateway   = new GateWay();

  const payload = {
    msisdn,
    requestId,
    referenceNumber: requestId,
    merchantCode:    merchant.merchantCode,
    amount:          String(amount),
    sourceSystem:    source,
    narrative:       'Payment for ERB Membership',
    clientId:        merchant.clientId,
  };
  return gateway.testInvokeResourcePath('/fp/v1.1/merchantpayment', payload);
}

export function formatForPostman(headers: Record<string, string>): string {
  return Object.entries(headers)
    .filter(([key]) => key !== 'Authorization')
    .map(([key, value]) => `${key}:${value}`)
    .join('\n');
}

export async function getPaymentStatus(
  requestId: string,
  source = 'flexipay',
) {
  const merchant = new Merchant();
  const gateway  = new GateWay();
  const payload  = { requestId, clientId: merchant.clientId };

  const path =
    source === 'flexipay'
      ? '/fp/v1.0/getApprovalStatus'
      : '/fp/v1.1/merchantpaymentstatus';

  return gateway.testInvokeResourcePath(path, payload);
}
