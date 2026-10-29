import { NotFoundException } from '@nestjs/common';
import { PayrollService } from './payroll.service';
import { PayrollRepository } from '../repository/payroll.repository';
import { PayrollRecord } from '../model/payroll.model';

describe('PayrollService & PayrollRepository', () => {
  let payrollService: PayrollService;
  let mockPayrollRepo: Partial<PayrollRepository>;

  const mockRecord: PayrollRecord = {
    id: 1,
    trip_id: 101,
    driver_id: 7,
    company_id: 1,
    trip_amount: 10000,
    applied_rate: 80,
    driver_amount: 8000,
    platform_amount: 2000,
    company_amount: 2000,
    total_amount: 10000,
    payment_status: 'pending',
    payout_status: 'credited',
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeEach(() => {
    mockPayrollRepo = {
      findAll: jest.fn().mockResolvedValue([mockRecord]),
      findById: jest.fn().mockImplementation(async (id: number) => {
        return id === 1 ? mockRecord : null;
      }),
      findByTripId: jest.fn().mockImplementation(async (tripId: number) => {
        return tripId === 101 ? mockRecord : null;
      }),
      findByDriverId: jest.fn().mockImplementation(async (driverId: number) => {
        return driverId === 7 ? [mockRecord] : [];
      }),
    };

    payrollService = new PayrollService(mockPayrollRepo as PayrollRepository);
  });

  it('should retrieve all payroll records', async () => {
    const records = await payrollService.getAllPayrollRecords();
    expect(records).toHaveLength(1);
    expect(records[0].driver_amount).toBe(8000);
    expect(records[0].platform_amount).toBe(2000);
  });

  it('should retrieve payroll record by ID', async () => {
    const record = await payrollService.getPayrollById(1);
    expect(record).toBeDefined();
    expect(record.trip_id).toBe(101);
  });

  it('should throw NotFoundException for non-existent record ID', async () => {
    await expect(payrollService.getPayrollById(999)).rejects.toThrow(NotFoundException);
  });

  it('should retrieve payroll record by trip ID', async () => {
    const record = await payrollService.getPayrollByTrip(101);
    expect(record).toBeDefined();
    expect(record.driver_id).toBe(7);
  });

  it('should throw NotFoundException for non-existent trip ID', async () => {
    await expect(payrollService.getPayrollByTrip(999)).rejects.toThrow(NotFoundException);
  });

  it('should retrieve driver payroll records', async () => {
    const records = await payrollService.getDriverPayroll(7);
    expect(records).toHaveLength(1);
    expect(records[0].trip_id).toBe(101);
  });
});
