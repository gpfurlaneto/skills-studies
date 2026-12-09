// apps/backend/src/modules/reports/id.uuid.spec.ts
import { UuidIdProvider } from './id.uuid.js';

describe('UuidIdProvider', () => {
  const provider = new UuidIdProvider();

  describe('generate', () => {
    it('should return a version 4 UUID', () => {
      expect(provider.generate()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    });

    it('should return a different value on each call', () => {
      const ids = new Set(Array.from({ length: 100 }, () => provider.generate()));

      expect(ids.size).toBe(100);
    });
  });
});
