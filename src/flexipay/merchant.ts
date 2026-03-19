// Equivalent of payments/flexipay/merchant.py
import { config } from '../config/env';
import { GateWay } from './gateway';

export class Merchant {
  readonly clientId:     string;
  readonly merchantCode: string;
  readonly gateway:      GateWay;

  constructor() {
    this.clientId     = config.flexi.merchantId;
    this.merchantCode = config.flexi.merchantCode;
    this.gateway      = new GateWay();
  }

  async validateMerchant(): Promise<void> {
    const payload = {
      requestId:    '150787733020',
      msisdn:       '256775625741',
      merchantCode: this.merchantCode,
      clientId:     this.clientId,
    };
    const res = await this.gateway.invokeResourcePath(
      '/fp/v1.1/validatemerchant',
      payload,
    );
    console.log(res);
  }
}
