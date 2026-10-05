export declare class CreateCompanyDto {
    name: string;
    contact_name?: string;
    email?: string;
    phone?: string;
    address?: string;
    driver_share_percent?: number;
    company_share_percent?: number;
}
export declare class UpdateCompanySplitDto {
    driver_share_percent: number;
    company_share_percent: number;
}
