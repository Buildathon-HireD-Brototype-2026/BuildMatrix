import { PayrollController } from './payroll.controller';
import { PayrollService } from '../service/payroll.service';

describe('PayrollController Role-Based Access Control', () => {
  let controller: PayrollController;
  let service: Partial<PayrollService>;

  beforeEach(() => {
    service = {
      getAllPayrollRecords: jest.fn().mockResolvedValue([]),
      getPayrollByTrip: jest.fn().mockResolvedValue({ id: 1 } as any),
      getDriverPayroll: jest.fn().mockResolvedValue([]),
      getPayrollById: jest.fn().mockResolvedValue({ id: 1 } as any),
    };
    controller = new PayrollController(service as PayrollService);
  });

  it('enforces strict admin role at the controller class level', () => {
    const roles = Reflect.getMetadata('roles', PayrollController);
    expect(roles).toEqual(['admin']);
    expect(roles).not.toContain('manager');
    expect(roles).not.toContain('driver');
    expect(roles).not.toContain('partner');
  });

  it('delegates payroll retrieval to service successfully', async () => {
    const res = await controller.getAllPayrollRecords();
    expect(res.data).toEqual([]);
    expect(service.getAllPayrollRecords).toHaveBeenCalled();
  });
});
