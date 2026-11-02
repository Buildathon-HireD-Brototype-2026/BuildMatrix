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
import { ApiTags, ApiBearerAuth, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { ExpensesService } from '../service/expenses.service';
import { CreateExpenseDto } from '../validation/expenses.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { MESSAGES } from '../../../shared/constants/messages';
import { EXPENSES_ROUTES } from '../routes/expenses.routes';

@ApiTags('Expenses')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'driver', 'partner')
@Controller([EXPENSES_ROUTES.ROOT, EXPENSES_ROUTES.ADMIN_ROOT, EXPENSES_ROUTES.DRIVER_ROOT])
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  /**
   * Endpoint: GET /api/v1/expenses/trip/:tripId or /api/v1/admin/expenses/trip/:tripId
   */
  @Get(EXPENSES_ROUTES.TRIP_EXPENSES)
  @ApiOperation({ summary: 'Get all expenses logged for a trip' })
  @ApiParam({ name: 'tripId', description: 'Numeric Trip ID', example: 201 })
  @ApiResponse({ status: 200, description: 'Trip expenses retrieved successfully' })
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
  @ApiOperation({ summary: 'List expenses (scoped to authenticated role: driver sees claims, admin sees all)' })
  @ApiResponse({ status: 200, description: 'Expenses retrieved successfully' })
  async getExpenses(@Req() req: any) {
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
  @Get(EXPENSES_ROUTES.BY_ID)
  @ApiOperation({ summary: 'Get expense by numeric ID' })
  @ApiParam({ name: 'id', description: 'Numeric Expense ID', example: 55 })
  @ApiResponse({ status: 200, description: 'Expense retrieved successfully' })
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
  @Roles('admin')
  @ApiOperation({ summary: '1-Click reimbursement: approve expense and instantly credit driver digital wallet (admin)' })
  @ApiParam({ name: 'id', description: 'Numeric Expense ID to reimburse', example: 55 })
  @ApiResponse({ status: 200, description: 'Expense reimbursed and credited to wallet' })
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
  @ApiOperation({ summary: 'Log a new trip expense (toll, parking, fuel, other)' })
  @ApiResponse({ status: 201, description: 'Expense logged successfully' })
  async logExpense(@Body() dto: CreateExpenseDto) {
    const data = await this.expensesService.logExpense(dto);
    return {
      message: MESSAGES.TRIPS.EXPENSE_LOGGED,
      data,
    };
  }
}
