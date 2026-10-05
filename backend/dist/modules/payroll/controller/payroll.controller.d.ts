import { PayrollService } from '../service/payroll.service';
export declare class PayrollController {
    private readonly payrollService;
    constructor(payrollService: PayrollService);
    getAllPayrollRecords(): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/payroll.model").PayrollRecord[];
    }>;
    getPayrollByTrip(tripId: number): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/payroll.model").PayrollRecord;
    }>;
    getDriverPayroll(driverId: number): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/payroll.model").PayrollRecord[];
    }>;
}
