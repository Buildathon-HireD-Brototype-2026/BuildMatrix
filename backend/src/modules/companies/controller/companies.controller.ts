import { Controller, Get, Post, Patch, Param, Body, UseGuards, ParseIntPipe } from '@nestjs/common';
import { CompaniesService } from '../service/companies.service';
import { CreateCompanyDto, UpdateCompanySplitDto } from '../validation/companies.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { COMPANIES_ROUTES } from '../routes/companies.routes';
import { ResponseUtil } from '../../../shared/utils/response.util';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller([COMPANIES_ROUTES.ROOT, COMPANIES_ROUTES.ADMIN_ROOT])
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Get()
  async getAllCompanies() {
    const data = await this.companiesService.getAllCompanies();
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  @Get(COMPANIES_ROUTES.BY_ID)
  async getCompanyById(@Param('id', ParseIntPipe) id: number) {
    const data = await this.companiesService.getCompanyById(id);
    return ResponseUtil.success(data, MESSAGES.SUCCESS.DATA_RETRIEVED);
  }

  @Post()
  async createCompany(@Body() dto: CreateCompanyDto) {
    const data = await this.companiesService.createCompany(dto);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.CREATED);
  }

  @Patch(COMPANIES_ROUTES.SPLIT)
  async updateSplit(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCompanySplitDto,
  ) {
    const data = await this.companiesService.updateSplit(id, dto);
    return ResponseUtil.success(data, MESSAGES.COMPANIES.SPLIT_UPDATED);
  }
}
