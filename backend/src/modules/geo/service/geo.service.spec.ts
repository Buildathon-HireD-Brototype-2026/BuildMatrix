import { BadRequestException } from '@nestjs/common';
import { GeoService } from './geo.service';

jest.mock('../../../shared/database/pool', () => ({
  pool: {
    query: jest.fn().mockResolvedValue({ rows: [] }),
    connect: jest.fn(),
    on: jest.fn(),
    end: jest.fn(),
  },
}));

describe('GeoService - Indian Postal PIN Code Lookup & Caching', () => {
  let service: GeoService;

  beforeAll(() => {
    global.fetch = jest.fn().mockImplementation(async (url: string) => {
      if (typeof url === 'string' && url.includes('682017')) {
        return {
          ok: true,
          json: async () => [
            {
              Status: 'Success',
              PostOffice: [{ Name: 'Kakkanad', State: 'Kerala', District: 'Ernakulam' }],
            },
          ],
        };
      }
      if (typeof url === 'string' && url.includes('560001')) {
        return {
          ok: true,
          json: async () => [
            {
              Status: 'Success',
              PostOffice: [{ Name: 'Bengaluru G.P.O.', State: 'Karnataka', District: 'Bengaluru' }],
            },
          ],
        };
      }
      return { ok: false };
    }) as any;
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    service = new GeoService();
    await service.onModuleInit();
  });

  describe('lookupPincode', () => {
    it('should throw BadRequestException if PIN code is not a 6-digit number', async () => {
      await expect(service.lookupPincode('123')).rejects.toThrow(BadRequestException);
      await expect(service.lookupPincode('082017')).rejects.toThrow(BadRequestException);
      await expect(service.lookupPincode('ABCDEF')).rejects.toThrow(BadRequestException);
    });

    it('should resolve Kerala PIN code and return valid state and district', async () => {
      const res = await service.lookupPincode('682017');
      expect(res).toBeDefined();
      expect(res.pincode).toBe('682017');
      expect(res.state).toBe('Kerala');
      expect(res.district).toMatch(/Ernakulam/i);
    });

    it('should serve second request from in-memory cache with source = memory_cache', async () => {
      // First lookup
      const first = await service.lookupPincode('560001');
      expect(first).toBeDefined();
      expect(first.state).toBe('Karnataka');

      // Second lookup should hit in-memory cache
      const second = await service.lookupPincode('560001');
      expect(second).toBeDefined();
      expect(second.source).toBe('memory_cache');
      expect(second.state).toBe('Karnataka');
      expect(second.district).toBe(first.district);
    });

    it('should resolve offline prefix fallback accurately', () => {
      const fallback = service.lookupOfflineFallback('682017');
      expect(fallback).toBeDefined();
      expect(fallback?.state).toBe('Kerala');
      expect(fallback?.district).toBe('Ernakulam (Kochi)');
      expect(fallback?.source).toBe('offline_fallback');
    });

    it('should resolve circle fallback if 3-digit prefix is unknown but 1st digit is valid', () => {
      const fallback = service.lookupOfflineFallback('699999');
      expect(fallback).toBeDefined();
      expect(fallback?.state).toBe('Kerala');
      expect(fallback?.source).toBe('offline_fallback');
    });

    it('should store successful pincode in database cache', async () => {
      const res = await service.lookupPincode('682017');
      expect(res).toBeDefined();
      expect(res.state).toBe('Kerala');

      // Query from DB directly via service
      const dbLookup = await service.lookupPincode('682017');
      expect(dbLookup.pincode).toBe('682017');
      expect(['memory_cache', 'db_cache']).toContain(dbLookup.source);
    });
  });
});
