import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { CompaniesService } from '../service/companies.service';
import {
  CreateCompanyDto,
  UpdateCompanyDto,
  UpdateCompanySplitDto,
  QueryCompanyDto,
} from '../validation/companies.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { COMPANIES_ROUTES } from '../routes/companies.routes';
import { ResponseUtil } from '../../../shared/utils/response.util';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller([COMPANIES_ROUTES.ROOT, COMPANIES_ROUTES.ADMIN_ROOT])
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  /**
   * GET /api/v1/companies or GET /api/v1/admin/companies
   * Lists all companies with optional status and search filters
   */
  @Get()
  async getAllCompanies(@Query() query?: QueryCompanyDto) {
    const data = await this.companiesService.getAllCompanies(query);
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * GET /api/v1/companies/:id or GET /api/v1/admin/companies/:id
   * Retrieves single company details by ID
   */
  @Get(COMPANIES_ROUTES.BY_ID)
  async getCompanyById(@Param('id', ParseIntPipe) id: number) {
    const data = await this.companiesService.getCompanyById(id);
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  /**
   * POST /api/v1/companies or POST /api/v1/admin/companies
   * Creates a new enterprise client / company
   */
  @Post()
  async createCompany(@Body() dto: CreateCompanyDto) {
    const data = await this.companiesService.createCompany(dto);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.CREATED);
  }

  /**
   * PATCH /api/v1/companies/:id or PATCH /api/v1/admin/companies/:id
   * Updates company metadata (name, contact, phone, email, address, status, split)
   */
  @Patch(COMPANIES_ROUTES.BY_ID)
  async updateCompany(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCompanyDto,
  ) {
    const data = await this.companiesService.updateCompany(id, dto);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.UPDATED);
  }

  /**
   * DELETE /api/v1/companies/:id or DELETE /api/v1/admin/companies/:id
   * Soft-deletes / deactivates a company (sets status='inactive')
   */
  @Delete(COMPANIES_ROUTES.BY_ID)
  async deleteCompany(@Param('id', ParseIntPipe) id: number) {
    const data = await this.companiesService.deleteCompany(id);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.DELETED);
  }

  /**
   * PATCH /api/v1/companies/:id/split or PATCH /api/v1/admin/companies/:id/split
   * Updates commission / revenue split percentages between driver & company
   */
  @Patch(COMPANIES_ROUTES.SPLIT)
  async updateSplit(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCompanySplitDto,
  ) {
    const data = await this.companiesService.updateSplit(id, dto);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.SPLIT_UPDATED);
  }
}
