// apps/backend/src/modules/auth/crypto.bcrypt.spec.ts
import { BcryptCryptoProvider } from './crypto.bcrypt.js';

describe('BcryptCryptoProvider', () => {
  const provider = new BcryptCryptoProvider();
  const password = 'Str0ng#Password';

  describe('encrypt', () => {
    it('should return a bcrypt hash instead of the plain password', async () => {
      const hash = await provider.encrypt(password);

      expect(hash).not.toBe(password);
      expect(hash).toMatch(/^\$2[aby]\$\d{2}\$.{53}$/);
    });

    it('should return a different hash each time for the same password', async () => {
      const first = await provider.encrypt(password);
      const second = await provider.encrypt(password);

      expect(first).not.toBe(second);
    });
  });

  describe('compare', () => {
    it('should return true for the password that produced the hash', async () => {
      const hash = await provider.encrypt(password);

      await expect(provider.compare(password, hash)).resolves.toBe(true);
    });

    it('should return false for a different password', async () => {
      const hash = await provider.encrypt(password);

      await expect(provider.compare('Wr0ng#Password', hash)).resolves.toBe(false);
    });
  });
});
