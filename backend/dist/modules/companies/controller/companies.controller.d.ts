import { CompaniesService } from '../service/companies.service';
import { CreateCompanyDto, UpdateCompanySplitDto } from '../validation/companies.dto';
export declare class CompaniesController {
    private readonly companiesService;
    constructor(companiesService: CompaniesService);
    getAllCompanies(): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/companies.model").Company[];
    }>;
    getCompanyById(id: number): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/companies.model").Company;
    }>;
    createCompany(dto: CreateCompanyDto): Promise<{
        message: "Company created successfully";
        data: import("../model/companies.model").Company;
    }>;
    updateSplit(id: number, dto: UpdateCompanySplitDto): Promise<{
        message: "Revenue split percentages updated successfully";
        data: import("../model/companies.model").Company;
    }>;
}
