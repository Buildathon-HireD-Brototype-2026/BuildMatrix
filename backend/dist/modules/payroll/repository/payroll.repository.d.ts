import { PayrollRecord } from '../model/payroll.model';
export declare class PayrollRepository {
    findAll(): Promise<PayrollRecord[]>;
    findByTripId(tripId: number): Promise<PayrollRecord | null>;
    findByDriverId(driverId: number): Promise<PayrollRecord[]>;
    createRecord(data: Partial<PayrollRecord>): Promise<PayrollRecord>;
}
