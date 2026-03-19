// Equivalent of payments/flexipay/gateway.py
import axios from 'axios';
import forge from 'node-forge';
import fs from 'fs';
import { Auth } from './auth';

export interface GatewayResponse {
  statusCode:               string;
  statusDescription:        string;
  flexiPayReferenceNumber?: string;
  [key: string]: unknown;
}

export interface TestInvokeResult {
  headers:   Record<string, string>;
  payload:   string;
  url:       string;
  method:    string;
  signature: string;
}

class Payload {
  private readonly data:      Record<string, unknown>;
  private dataStr:     string | null = null;
  private dataSigned:  string | null = null;
  private privateKey:  forge.pki.rsa.PrivateKey | null = null;

  constructor(data: Record<string, unknown>) {
    this.data = data;
  }

  private loadPrivateKey(): void {
    const keyPem = fs.readFileSync('private.key', 'utf-8');
    this.privateKey = forge.pki.privateKeyFromPem(keyPem);
  }

  stringify(): string {
    return JSON.stringify(this.data, null, 0).replace(/\s+/g, '');
  }

  asString(): string {
    if (this.dataStr === null) {
      this.dataStr = this.stringify();
    }
    return this.dataStr;
  }

  sign(): string {
    if (this.privateKey === null) {
      this.loadPrivateKey();
    }

    const message = this.asString();
    const md = forge.md.sha256.create();
    md.update(message, 'utf8');

    // PKCS#1 v1.5 signature (equivalent to pycryptodome's pkcs1_15)
    const signature = (this.privateKey as forge.pki.rsa.PrivateKey).sign(md);
    return forge.util.encode64(signature);
  }

  asSigned(): string {
    if (this.dataSigned === null) {
      this.dataSigned = this.sign();
    }
    return this.dataSigned;
  }
}

export class GateWay {
  private readonly auth: Auth;

  constructor() {
    this.auth = new Auth();
  }

  async generateHeaders(signature: string): Promise<Record<string, string>> {
    return {
      'X-IBM-Client-Id':     this.auth.clientKey,
      'X-IBM-Client-Secret': this.auth.clientSecret,
      'x-signature':         signature,
      password:              this.auth.password,
      Authorization:         `Bearer ${await this.auth.getToken()}`,
    };
  }

  async invokeResourcePath(
    path: string,
    body: Record<string, unknown>,
  ): Promise<GatewayResponse> {
    const payload = new Payload(body);
    const headers = await this.generateHeaders(payload.asSigned());

    const response = await axios.post<GatewayResponse>(
      this.auth.host + path,
      payload.asString(),
      { headers },
    );
    return response.data;
  }

  async testInvokeResourcePath(
    path: string,
    body: Record<string, unknown>,
  ): Promise<TestInvokeResult> {
    const payload = new Payload(body);
    const headers = await this.generateHeaders(payload.asSigned());
    return {
      headers,
      payload:   payload.asString(),
      url:       this.auth.host + path,
      method:    'POST',
      signature: payload.asSigned(),
    };
  }
}
