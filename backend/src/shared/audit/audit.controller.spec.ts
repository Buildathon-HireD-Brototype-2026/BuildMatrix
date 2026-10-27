import { Test, TestingModule } from '@nestjs/testing';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';

describe('AuditController', () => {
  let controller: AuditController;
  let auditService: {
    getLogs: jest.Mock;
    getLogsForEntity: jest.Mock;
  };

  beforeEach(async () => {
    auditService = {
      getLogs: jest.fn().mockResolvedValue([
        {
          id: 1,
          user_id: 1,
          action: 'COMPANY_SPLIT_UPDATED',
          entity_type: 'company',
          entity_id: 2,
          previous_value: { driver_share_percent: 30, platform_share_percent: 70 },
          new_value: { driver_share_percent: 35, platform_share_percent: 65 },
          metadata: { company_name: 'Apex' },
          ip_address: null,
          created_at: '2026-10-27T10:00:00.000Z',
        },
      ]),
      getLogsForEntity: jest.fn().mockResolvedValue([
        {
          id: 2,
          user_id: 1,
          action: 'TRIP_AMOUNT_UPDATED',
          entity_type: 'trip',
          entity_id: 101,
          previous_value: { trip_amount: 3000 },
          new_value: { trip_amount: 3500 },
          metadata: null,
          ip_address: null,
          created_at: '2026-10-27T11:00:00.000Z',
        },
      ]),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuditController],
      providers: [
        {
          provide: AuditService,
          useValue: auditService,
        },
      ],
    }).compile();

    controller = module.get<AuditController>(AuditController);
  });

  it('GET /admin/audit-logs - queries audit logs with filter params', async () => {
    const res = await controller.getAuditLogs({ entityType: 'company', action: 'COMPANY_SPLIT_UPDATED' });
    expect(auditService.getLogs).toHaveBeenCalledWith({ entityType: 'company', action: 'COMPANY_SPLIT_UPDATED' });
    expect(res.data).toHaveLength(1);
    expect(res.data[0].action).toBe('COMPANY_SPLIT_UPDATED');
  });

  it('GET /admin/audit-logs/:entityType/:entityId - queries audit logs for a specific entity', async () => {
    const res = await controller.getLogsForEntity('trip', 101);
    expect(auditService.getLogsForEntity).toHaveBeenCalledWith('trip', 101);
    expect(res.data).toHaveLength(1);
    expect(res.data[0].action).toBe('TRIP_AMOUNT_UPDATED');
  });
});
