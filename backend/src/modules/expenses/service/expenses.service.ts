import { Injectable, NotFoundException, BadRequestException, Logger, Optional } from '@nestjs/common';
import { ExpensesRepository } from '../repository/expenses.repository';
import { TripExpense } from '../model/expenses.model';
import { CreateExpenseDto } from '../validation/expenses.dto';
import { R2StorageService } from '../../../shared/storage/r2-storage.service';
import { AuditService } from '../../../shared/audit/audit.service';
import { ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class ExpensesService {
  private readonly logger = new Logger(ExpensesService.name);

  constructor(
    private readonly expensesRepository: ExpensesRepository,
    @Optional() private readonly storageService?: R2StorageService,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  private async presignReceiptUrl(receiptUrl?: string | null): Promise<string | undefined> {
    if (!receiptUrl) return undefined;
    if (receiptUrl.startsWith('http://') || receiptUrl.startsWith('https://')) {
      return receiptUrl;
    }
    if (this.storageService) {
      try {
        const presigned = await this.storageService.getPresignedViewUrl(receiptUrl);
        if (presigned) return presigned;
      } catch (err) {
        this.logger.warn(`Failed to presign receipt URL for ${receiptUrl}:`, err);
      }
    }
    return receiptUrl;
  }

  async getExpensesByTrip(tripId: number): Promise<TripExpense[]> {
    const list = await this.expensesRepository.findByTripId(tripId);
    return Promise.all(
      list.map(async (exp) => ({
        ...exp,
        receipt_url: await this.presignReceiptUrl(exp.receipt_url),
      })),
    );
  }

  async logExpense(dto: CreateExpenseDto): Promise<TripExpense> {
    return this.expensesRepository.create(dto);
  }

  async getAllExpenses(): Promise<TripExpense[]> {
    const list = await this.expensesRepository.findAllWithDetails();
    return Promise.all(
      list.map(async (exp) => ({
        ...exp,
        receipt_url: await this.presignReceiptUrl(exp.receipt_url),
      })),
    );
  }

  async getExpenseById(id: number): Promise<TripExpense> {
    const expense = await this.expensesRepository.findById(id);
    if (!expense) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: `Expense claim #${id} not found.`,
      });
    }
    expense.receipt_url = await this.presignReceiptUrl(expense.receipt_url);
    return expense;
  }

  async resolveDriverId(userIdOrDriverId: number | string): Promise<number | null> {
    const numericId = Number(userIdOrDriverId);
    if (!numericId || isNaN(numericId)) return null;

    const driverId = await this.expensesRepository.findDriverIdByUserId(numericId);
    if (driverId) return driverId;

    return numericId;
  }

  async getDriverExpenses(userIdOrDriverId: number | string): Promise<{
    summary: {
      total_expenses: number;
      total_reimbursed: number;
      total_pending: number;
      count: number;
    };
    items: TripExpense[];
  }> {
    const driverId = await this.resolveDriverId(userIdOrDriverId);
    if (!driverId) {
      return {
        summary: { total_expenses: 0, total_reimbursed: 0, total_pending: 0, count: 0 },
        items: [],
      };
    }

    const rawList = await this.expensesRepository.findByDriverId(driverId);
    const items = await Promise.all(
      rawList.map(async (exp) => ({
        ...exp,
        receipt_url: await this.presignReceiptUrl(exp.receipt_url),
      })),
    );

    let totalExpenses = 0;
    let totalReimbursed = 0;
    let totalPending = 0;

    for (const item of items) {
      const amt = Number(item.amount) || 0;
      totalExpenses += amt;
      if (item.status === 'reimbursed') {
        totalReimbursed += amt;
      } else {
        totalPending += amt;
      }
    }

    return {
      summary: {
        total_expenses: Math.round(totalExpenses * 100) / 100,
        total_reimbursed: Math.round(totalReimbursed * 100) / 100,
        total_pending: Math.round(totalPending * 100) / 100,
        count: items.length,
      },
      items,
    };
  }

  async reimburseExpense(
    expenseId: number,
    adminUser: { id: number; name?: string; email?: string },
    auditMeta?: { ipAddress?: string; userAgent?: string },
  ): Promise<{ expense: TripExpense; transaction: any }> {
    const result = await this.expensesRepository.reimburseAtomic(expenseId, adminUser, auditMeta);

    if (this.auditService) {
      try {
        // Single authoritative audit log record for wallet ledger credit and expense settlement
        await this.auditService.log({
          userId: adminUser.id ? Number(adminUser.id) : null,
          action: 'EXPENSE_REIMBURSED_TO_WALLET',
          entityType: 'wallet',
          entityId: Number(result.transaction?.wallet_id),
          previousValue: {
            balance: Number(result.transaction?.previous_balance || 0),
          },
          newValue: {
            balance: Number(result.transaction?.balance_after || 0),
          },
          metadata: {
            expense_id: Number(expenseId),
            driver_id: Number(result.expense?.driver_id),
            driver_name: result.expense?.driver_name || null,
            trip_id: Number(result.expense?.trip_id),
            trip_number: result.expense?.trip_number || null,
            expense_type: result.expense?.expense_type,
            reference_id: result.transaction?.reference_id,
            amount: Number(result.expense?.amount || 0),
            previous_balance: Number(result.transaction?.previous_balance || 0),
            balance_after: Number(result.transaction?.balance_after || 0),
            wallet_id: Number(result.transaction?.wallet_id),
            admin_name: adminUser.name || 'Administrator',
            admin_email: adminUser.email || null,
            reason: `1-click Admin Reimbursement for expense claim #${expenseId}`,
            category: 'Toll / Fuel Reimbursement',
            user_agent: auditMeta?.userAgent || null,
          },
          ipAddress: auditMeta?.ipAddress || null,
        });
      } catch (auditErr) {
        this.logger.warn(`Failed to log audit for reimbursed expense #${expenseId}:`, auditErr);
      }
    }

    if (result.expense?.receipt_url) {
      result.expense.receipt_url = await this.presignReceiptUrl(result.expense.receipt_url);
    }

    return result;
  }
}
