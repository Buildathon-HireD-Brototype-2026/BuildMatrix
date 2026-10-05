import { CompaniesRepository } from '../repository/companies.repository';
import { Company } from '../model/companies.model';
import { CreateCompanyDto, UpdateCompanySplitDto } from '../validation/companies.dto';
export declare class CompaniesService {
    private readonly companiesRepository;
    constructor(companiesRepository: CompaniesRepository);
    getAllCompanies(): Promise<Company[]>;
    getCompanyById(id: number): Promise<Company>;
    createCompany(dto: CreateCompanyDto): Promise<Company>;
    updateSplit(id: number, dto: UpdateCompanySplitDto): Promise<Company>;
}
