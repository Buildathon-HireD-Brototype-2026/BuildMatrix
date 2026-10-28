import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
  ParseIntPipe,
  Req,
} from '@nestjs/common';
import { ExpensesService } from '../service/expenses.service';
import { CreateExpenseDto } from '../validation/expenses.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { MESSAGES } from '../../../shared/constants/messages';
import { EXPENSES_ROUTES } from '../routes/expenses.routes';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'manager', 'driver', 'partner')
@Controller([EXPENSES_ROUTES.ROOT, EXPENSES_ROUTES.ADMIN_ROOT, EXPENSES_ROUTES.DRIVER_ROOT])
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  /**
   * Endpoint: GET /api/v1/expenses/trip/:tripId or /api/v1/admin/expenses/trip/:tripId
   * (Declared before :id to prevent route shadowing)
   */
  @Get(EXPENSES_ROUTES.TRIP_EXPENSES)
  async getExpensesByTrip(@Param('tripId', ParseIntPipe) tripId: number) {
    const data = await this.expensesService.getExpensesByTrip(tripId);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  /**
   * Endpoint: 
   * GET /api/v1/driver/expenses -> Returns driver claims & summary metrics
   * GET /api/v1/admin/expenses or /api/v1/expenses -> Returns all expenses with full transit metadata
   */
  @Get()
  async getExpenses(@Req() req: any) {
    // If request is from driver or hitting driver/expenses endpoint
    if (req?.user?.role === 'driver' || req.originalUrl?.includes('/driver/expenses')) {
      const driverUserId = req.user?.id || req.user?.sub;
      const data = await this.expensesService.getDriverExpenses(driverUserId);
      return {
        message: MESSAGES.SUCCESS.DATA_RETRIEVED,
        data,
      };
    }

    const data = await this.expensesService.getAllExpenses();
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  /**
   * Endpoint: GET /api/v1/admin/expenses/:id or /api/v1/expenses/:id
   */
  @Get(':id')
  async getExpenseById(@Param('id', ParseIntPipe) id: number) {
    const data = await this.expensesService.getExpenseById(id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  /**
   * 1-Click Admin Wallet Reimbursement
   * Endpoint: POST /api/v1/admin/expenses/:id/reimburse
   */
  @Post(EXPENSES_ROUTES.REIMBURSE)
  @Roles('admin', 'manager')
  async reimburseExpense(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
  ) {
    const adminUser = {
      id: req.user?.id,
      name: req.user?.name || 'Administrator',
      email: req.user?.email,
    };
    const auditMeta = {
      ipAddress: req.ip || req.headers['x-forwarded-for'],
      userAgent: req.headers['user-agent'],
    };

    const data = await this.expensesService.reimburseExpense(id, adminUser, auditMeta);
    return {
      message: MESSAGES.TRIPS.EXPENSE_REIMBURSED,
      data,
    };
  }

  /**
   * Endpoint: POST /api/v1/expenses or /api/v1/admin/expenses
   */
  @Post()
  async logExpense(@Body() dto: CreateExpenseDto) {
    const data = await this.expensesService.logExpense(dto);
    return {
      message: MESSAGES.TRIPS.EXPENSE_LOGGED,
      data,
    };
  }
}
