export interface UserEntity {
    id: number;
    company_id?: number | null;
    name: string;
    email: string;
    phone?: string;
    password_hash: string;
    role: 'admin' | 'partner' | 'driver';
    status: 'active' | 'blocked' | 'pending';
    created_at: Date;
    updated_at: Date;
}
