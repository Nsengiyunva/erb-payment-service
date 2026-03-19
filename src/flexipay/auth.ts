// Equivalent of payments/flexipay/auth.py
import axios from 'axios';
import { config } from '../config/env';

export class Auth {
  readonly clientKey:    string;
  readonly clientSecret: string;
  readonly password:     string;
  readonly host:         string;

  constructor() {
    this.clientKey    = config.flexi.apiKey;
    this.clientSecret = config.flexi.apiSecret;
    this.password     = config.flexi.password;
    this.host         = config.flexi.host;
  }

  static toBase64(input: string): string {
    return Buffer.from(input).toString('base64');
  }

  async authenticate(): Promise<string> {
    const credentials = `${this.clientKey}:${this.clientSecret}`;
    const encodedCredentials = Auth.toBase64(credentials);

    const url = `${this.host}/ug/oauth2/token`;
    const response = await axios.post(
      url,
      new URLSearchParams({ grant_type: 'client_credentials', scope: 'Create' }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${encodedCredentials}`,
        },
      },
    );
    return response.data.access_token as string;
  }

  async getToken(): Promise<string> {
    return this.authenticate();
  }
}
