// apps/backend/src/modules/auth/token.jwt.spec.ts
import { ConfigService } from '@nestjs/config';
import { JwtTokenProvider } from './token.jwt.js';

describe('JwtTokenProvider', () => {
  const payload = { userId: 'user-1', email: 'ana@example.com' };
  const createProvider = (secret = 'test-secret') =>
    new JwtTokenProvider(new ConfigService({ JWT_SECRET: secret }));

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should fail to start when JWT_SECRET is missing', () => {
    expect(() => new JwtTokenProvider(new ConfigService({}))).toThrow();
  });

  describe('generate', () => {
    it('should return a signed token in the JWT format', async () => {
      const token = await createProvider().generate(payload);

      expect(token.split('.')).toHaveLength(3);
    });
  });

  describe('verify', () => {
    it('should return the payload of a token it generated', async () => {
      const provider = createProvider();
      const token = await provider.generate(payload);

      await expect(provider.verify(token)).resolves.toEqual(payload);
    });

    it('should return null for a malformed token', async () => {
      await expect(createProvider().verify('not-a-token')).resolves.toBeNull();
    });

    it('should return null for a token signed with another secret', async () => {
      const token = await createProvider('other-secret').generate(payload);

      await expect(createProvider().verify(token)).resolves.toBeNull();
    });

    it('should return null for an expired token', async () => {
      vi.useFakeTimers();
      const provider = createProvider();
      const token = await provider.generate(payload);

      vi.advanceTimersByTime(2 * 24 * 60 * 60 * 1000);

      await expect(provider.verify(token)).resolves.toBeNull();
    });
  });
});
