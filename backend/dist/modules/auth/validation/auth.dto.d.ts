export declare class LoginDto {
    email: string;
    password: string;
}
export declare class RegisterDto {
    name: string;
    email: string;
    password: string;
    role: 'admin' | 'partner' | 'driver';
    company_id?: number;
    phone?: string;
}
