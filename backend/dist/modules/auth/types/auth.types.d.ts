export interface JwtPayload {
    sub: number;
    email: string;
    role: 'admin' | 'partner' | 'driver';
    company_id?: number | null;
}
export interface AuthResponse {
    accessToken: string;
    user: {
        id: number;
        name: string;
        email: string;
        role: string;
        company_id?: number | null;
    };
}
