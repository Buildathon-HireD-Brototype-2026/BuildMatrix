import { Injectable, NotFoundException } from '@nestjs/common';
import { PayrollRepository } from '../repository/payroll.repository';
import { PayrollRecord } from '../model/payroll.model';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class PayrollService {
  constructor(private readonly payrollRepository: PayrollRepository) {}

  async getAllPayrollRecords(): Promise<PayrollRecord[]> {
    return this.payrollRepository.findAll();
  }

  async getPayrollById(id: number): Promise<PayrollRecord> {
    const record = await this.payrollRepository.findById(id);
    if (!record) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.PAYROLL.NOT_FOUND,
      });
    }
    return record;
  }

  async getPayrollByTrip(tripId: number): Promise<PayrollRecord> {
    const record = await this.payrollRepository.findByTripId(tripId);
    if (!record) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.PAYROLL.NOT_FOUND,
      });
    }
    return record;
  }

  async getDriverPayroll(driverId: number): Promise<PayrollRecord[]> {
    return this.payrollRepository.findByDriverId(driverId);
  }
}
