// Equivalent of FlexiCrypto class in views.py
import forge from 'node-forge';
import fs from 'fs';

export class FlexiCrypto {
  private publicKey:    forge.pki.rsa.PublicKey | null = null;
  private readonly keyPath = 'stanbic_pub.txt';

  private loadPublicKey(): void {
    const pem      = fs.readFileSync(this.keyPath, 'utf-8');
    this.publicKey = forge.pki.publicKeyFromPem(pem);
  }

  verifySignature(signature: Buffer, message: Buffer): boolean {
    if (!this.publicKey) this.loadPublicKey();

    try {
      const md = forge.md.sha256.create();
      md.update(message.toString('binary'));

      // Convert Buffer signature to forge byte string
      const sigBytes = forge.util.createBuffer(signature.toString('binary'));

      (this.publicKey as forge.pki.rsa.PublicKey).verify(
        md.digest().bytes(),
        sigBytes.bytes(),
      );
      return true;
    } catch (e) {
      console.error('Signature verification failed:', e);
      return false;
    }
  }
}
