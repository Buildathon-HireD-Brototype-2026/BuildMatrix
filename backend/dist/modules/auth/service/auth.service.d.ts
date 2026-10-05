import { JwtService } from '@nestjs/jwt';
import { AuthRepository } from '../repository/auth.repository';
import { LoginDto, RegisterDto } from '../validation/auth.dto';
import { AuthResponse } from '../types/auth.types';
export declare class AuthService {
    private readonly authRepository;
    private readonly jwtService;
    constructor(authRepository: AuthRepository, jwtService: JwtService);
    login(dto: LoginDto): Promise<AuthResponse>;
    register(dto: RegisterDto): Promise<AuthResponse>;
}
