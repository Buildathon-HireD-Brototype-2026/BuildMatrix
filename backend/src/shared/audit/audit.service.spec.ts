import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from './audit.service';
import { pool } from '../database/pool';

jest.mock('../database/pool', () => ({
  pool: {
    query: jest.fn(),
  },
}));

describe('AuditService', () => {
  let service: AuditService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [AuditService],
    }).compile();

    service = module.get<AuditService>(AuditService);
  });

  describe('log()', () => {
    it('successfully inserts an audit log entry with previous and new values', async () => {
      const mockRow = {
        id: '1',
        user_id: '5',
        action: 'COMPANY_SPLIT_UPDATED',
        entity_type: 'company',
        entity_id: '2',
        previous_value: { driver_share_percent: 30, platform_share_percent: 70 },
        new_value: { driver_share_percent: 35, platform_share_percent: 65 },
        metadata: { company_name: 'Apex Logistics Ltd' },
        ip_address: '127.0.0.1',
        created_at: new Date('2026-10-27T12:00:00Z'),
      };

      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [mockRow] });

      const result = await service.log({
        userId: 5,
        action: 'COMPANY_SPLIT_UPDATED',
        entityType: 'company',
        entityId: 2,
        previousValue: { driver_share_percent: 30, platform_share_percent: 70 },
        newValue: { driver_share_percent: 35, platform_share_percent: 65 },
        metadata: { company_name: 'Apex Logistics Ltd' },
        ipAddress: '127.0.0.1',
      });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO audit_logs'),
        [
          5,
          'COMPANY_SPLIT_UPDATED',
          'company',
          2,
          JSON.stringify({ driver_share_percent: 30, platform_share_percent: 70 }),
          JSON.stringify({ driver_share_percent: 35, platform_share_percent: 65 }),
          JSON.stringify({ company_name: 'Apex Logistics Ltd' }),
          '127.0.0.1',
        ],
      );

      expect(result).toEqual({
        id: 1,
        user_id: 5,
        action: 'COMPANY_SPLIT_UPDATED',
        entity_type: 'company',
        entity_id: 2,
        previous_value: { driver_share_percent: 30, platform_share_percent: 70 },
        new_value: { driver_share_percent: 35, platform_share_percent: 65 },
        metadata: { company_name: 'Apex Logistics Ltd' },
        ip_address: '127.0.0.1',
        created_at: '2026-10-27T12:00:00.000Z',
      });
    });

    it('handles nullable user and previous/new values gracefully', async () => {
      const mockRow = {
        id: '2',
        user_id: null,
        action: 'DRIVER_ASSIGNED',
        entity_type: 'trip',
        entity_id: '101',
        previous_value: null,
        new_value: { driver_id: 7 },
        metadata: null,
        ip_address: null,
        created_at: new Date('2026-10-27T12:00:00Z'),
      };

      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [mockRow] });

      const result = await service.log({
        action: 'DRIVER_ASSIGNED',
        entityType: 'trip',
        entityId: 101,
        newValue: { driver_id: 7 },
      });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO audit_logs'),
        [null, 'DRIVER_ASSIGNED', 'trip', 101, null, JSON.stringify({ driver_id: 7 }), null, null],
      );
      expect(result?.user_id).toBeNull();
      expect(result?.previous_value).toBeNull();
    });

    it('catches database exceptions and returns null without throwing', async () => {
      (pool.query as jest.Mock).mockRejectedValueOnce(new Error('DB Connection Terminated'));

      const result = await service.log({
        userId: 1,
        action: 'TEST_ACTION',
        entityType: 'trip',
        entityId: 99,
      });

      expect(result).toBeNull();
    });
  });

  describe('getLogs()', () => {
    it('retrieves audit logs with filter parameters', async () => {
      const mockRows = [
        {
          id: '10',
          user_id: '1',
          user_name: 'Admin Verifier 1',
          user_email: 'admin1@hired.com',
          action: 'STATEMENT_VERIFIED',
          entity_type: 'statement',
          entity_id: '50',
          previous_value: { status: 'draft' },
          new_value: { status: 'pending_verification' },
          metadata: { step: 1 },
          ip_address: null,
          created_at: new Date('2026-10-27T14:00:00Z'),
        },
      ];

      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: mockRows });

      const logs = await service.getLogs({
        entityType: 'statement',
        entityId: 50,
        action: 'STATEMENT_VERIFIED',
      });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE a.entity_type = $1 AND a.entity_id = $2 AND a.action = $3'),
        ['statement', 50, 'STATEMENT_VERIFIED', 100, 0],
      );

      expect(logs).toHaveLength(1);
      expect(logs[0].user_name).toBe('Admin Verifier 1');
      expect(logs[0].action).toBe('STATEMENT_VERIFIED');
    });

    it('retrieves logs for entity helper method', async () => {
      (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [] });

      await service.getLogsForEntity('trip', 101);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE a.entity_type = $1 AND a.entity_id = $2'),
        ['trip', 101, 100, 0],
      );
    });
  });
});
