import { AuthService } from '../service/auth.service';
import { LoginDto, RegisterDto } from '../validation/auth.dto';
export declare class AuthController {
    private readonly authService;
    constructor(authService: AuthService);
    login(dto: LoginDto): Promise<{
        message: "Login successful";
        data: import("../types/auth.types").AuthResponse;
    }>;
    register(dto: RegisterDto): Promise<{
        message: "Registration successful";
        data: import("../types/auth.types").AuthResponse;
    }>;
    getProfile(req: any): Promise<{
        message: "Data retrieved successfully";
        data: any;
    }>;
}
