"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CompaniesService = void 0;
const common_1 = require("@nestjs/common");
const companies_repository_1 = require("../repository/companies.repository");
const messages_1 = require("../../../shared/constants/messages");
let CompaniesService = class CompaniesService {
    constructor(companiesRepository) {
        this.companiesRepository = companiesRepository;
    }
    async getAllCompanies() {
        return this.companiesRepository.findAll();
    }
    async getCompanyById(id) {
        const company = await this.companiesRepository.findById(id);
        if (!company) {
            throw new common_1.NotFoundException({
                code: messages_1.ERROR_CODES.NOT_FOUND,
                message: messages_1.MESSAGES.COMPANIES.NOT_FOUND,
            });
        }
        return company;
    }
    async createCompany(dto) {
        return this.companiesRepository.create(dto);
    }
    async updateSplit(id, dto) {
        if (dto.driver_share_percent + dto.company_share_percent !== 100) {
            throw new common_1.BadRequestException({
                code: messages_1.ERROR_CODES.BAD_REQUEST,
                message: messages_1.MESSAGES.VALIDATION.PERCENTAGE_OUT_OF_BOUNDS,
            });
        }
        const updated = await this.companiesRepository.updateSplit(id, dto.driver_share_percent, dto.company_share_percent);
        if (!updated) {
            throw new common_1.NotFoundException({
                code: messages_1.ERROR_CODES.NOT_FOUND,
                message: messages_1.MESSAGES.COMPANIES.NOT_FOUND,
            });
        }
        return updated;
    }
};
exports.CompaniesService = CompaniesService;
exports.CompaniesService = CompaniesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [companies_repository_1.CompaniesRepository])
], CompaniesService);
//# sourceMappingURL=companies.service.js.map