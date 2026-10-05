import { PayrollRepository } from '../repository/payroll.repository';
import { PayrollRecord } from '../model/payroll.model';
export declare class PayrollService {
    private readonly payrollRepository;
    constructor(payrollRepository: PayrollRepository);
    getAllPayrollRecords(): Promise<PayrollRecord[]>;
    getPayrollByTrip(tripId: number): Promise<PayrollRecord>;
    getDriverPayroll(driverId: number): Promise<PayrollRecord[]>;
}
