import { Company } from '../model/companies.model';
export declare class CompaniesRepository {
    findAll(): Promise<Company[]>;
    findById(id: number): Promise<Company | null>;
    create(data: Partial<Company>): Promise<Company>;
    updateSplit(id: number, driverShare: number, companyShare: number): Promise<Company | null>;
}
