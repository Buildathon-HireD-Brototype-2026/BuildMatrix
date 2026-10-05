export type UserRole = 'admin' | 'partner' | 'driver';
export type UserStatus = 'active' | 'blocked' | 'pending';
export interface UserSummary {
    id: number;
    company_id?: number | null;
    name: string;
    email: string;
    phone?: string;
    role: UserRole;
    status: UserStatus;
    created_at: Date;
}
