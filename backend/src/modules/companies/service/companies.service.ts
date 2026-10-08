import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { CompaniesRepository } from '../repository/companies.repository';
import { Company } from '../model/companies.model';
import {
  CreateCompanyDto,
  UpdateCompanyDto,
  UpdateCompanySplitDto,
  QueryCompanyDto,
} from '../validation/companies.dto';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class CompaniesService {
  constructor(private readonly companiesRepository: CompaniesRepository) {}

  async getAllCompanies(query?: QueryCompanyDto): Promise<Company[]> {
    return this.companiesRepository.findAll(query?.status, query?.search);
  }

  async getCompanyById(id: number): Promise<Company> {
    const company = await this.companiesRepository.findById(id);
    if (!company) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.COMPANIES.NOT_FOUND,
      });
    }
    return company;
  }

  async createCompany(dto: CreateCompanyDto): Promise<Company> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existingCompany = await this.companiesRepository.findByEmail(normalizedEmail);
    if (existingCompany) {
      throw new ConflictException({
        code: ERROR_CODES.CONFLICT,
        message: MESSAGES.COMPANIES.ALREADY_EXISTS,
      });
    }

    if (dto.driver_share_percent !== undefined && dto.company_share_percent !== undefined) {
      if (dto.driver_share_percent + dto.company_share_percent !== 100) {
        throw new BadRequestException({
          code: ERROR_CODES.BAD_REQUEST,
          message: MESSAGES.VALIDATION.PERCENTAGE_OUT_OF_BOUNDS,
        });
      }
    }
    return this.companiesRepository.create({
      ...dto,
      email: normalizedEmail,
    });
  }

  async updateSplit(id: number, dto: UpdateCompanySplitDto): Promise<Company> {
    if (dto.driver_share_percent + dto.company_share_percent !== 100) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: MESSAGES.VALIDATION.PERCENTAGE_OUT_OF_BOUNDS,
      });
    }

    const updated = await this.companiesRepository.updateSplit(
      id,
      dto.driver_share_percent,
      dto.company_share_percent,
    );

    if (!updated) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.COMPANIES.NOT_FOUND,
      });
    }

    return updated;
  }

  async updateCompany(id: number, dto: UpdateCompanyDto): Promise<Company> {
    await this.getCompanyById(id);

    if (dto.email) {
      const normalizedEmail = dto.email.trim().toLowerCase();
      const existingCompany = await this.companiesRepository.findByEmail(normalizedEmail);
      if (existingCompany && Number(existingCompany.id) !== Number(id)) {
        throw new ConflictException({
          code: ERROR_CODES.CONFLICT,
          message: MESSAGES.COMPANIES.ALREADY_EXISTS,
        });
      }
    }

    if (dto.driver_share_percent !== undefined && dto.company_share_percent !== undefined) {
      if (dto.driver_share_percent + dto.company_share_percent !== 100) {
        throw new BadRequestException({
          code: ERROR_CODES.BAD_REQUEST,
          message: MESSAGES.VALIDATION.PERCENTAGE_OUT_OF_BOUNDS,
        });
      }
    }

    const updated = await this.companiesRepository.updateCompany(id, {
      ...dto,
      ...(dto.email ? { email: dto.email.trim().toLowerCase() } : {}),
    });
    if (!updated) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.COMPANIES.NOT_FOUND,
      });
    }
    return updated;
  }

  async deleteCompany(id: number): Promise<Company> {
    await this.getCompanyById(id);

    const deactivated = await this.companiesRepository.deleteCompany(id);
    if (!deactivated) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.COMPANIES.NOT_FOUND,
      });
    }
    return deactivated;
  }
}
