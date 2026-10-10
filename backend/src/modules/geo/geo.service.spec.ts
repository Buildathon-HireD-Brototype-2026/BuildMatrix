import { BadRequestException } from '@nestjs/common';
import { GeoService } from './geo.service';

describe('GeoService - Indian Postal PIN Code Lookup & Caching', () => {
  let service: GeoService;

  beforeEach(async () => {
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

      // Check DB table directly
      const { pool } = require('../../shared/database/pool');
      const dbCheck = await pool.query(
        'SELECT pincode, state, district FROM postal_pincode_cache WHERE pincode = $1 LIMIT 1',
        ['682017'],
      );
      expect(dbCheck.rows.length).toBeGreaterThan(0);
      expect(dbCheck.rows[0].pincode).toBe('682017');
      expect(dbCheck.rows[0].state).toBe('Kerala');
    });

    it('should NOT store invalid or unresolvable pincode in database cache', async () => {
      // 000000 or non-existent prefix
      try {
        await service.lookupPincode('000000');
      } catch (e) {
        // Expected BadRequest
      }

      const { pool } = require('../../shared/database/pool');
      const dbCheck = await pool.query(
        'SELECT pincode FROM postal_pincode_cache WHERE pincode = $1 LIMIT 1',
        ['000000'],
      );
      expect(dbCheck.rows.length).toBe(0);
    });
  });
});
