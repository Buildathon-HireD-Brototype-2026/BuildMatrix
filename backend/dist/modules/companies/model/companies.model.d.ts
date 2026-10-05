export interface Company {
    id: number;
    name: string;
    contact_name?: string;
    email?: string;
    phone?: string;
    address?: string;
    status: 'active' | 'inactive';
    driver_share_percent: number;
    company_share_percent: number;
    created_at: Date;
    updated_at: Date;
}
