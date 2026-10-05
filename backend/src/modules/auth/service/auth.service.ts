import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthRepository } from '../repository/auth.repository';
import { LoginDto, RegisterDto } from '../validation/auth.dto';
import { AuthResponse, JwtPayload } from '../types/auth.types';
import { PasswordUtil } from '../../../shared/utils/password.util';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class AuthService {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.authRepository.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_CREDENTIALS,
      });
    }

    const isValid = await PasswordUtil.compare(dto.password, user.password_hash);

    if (!isValid) {
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: MESSAGES.AUTH.INVALID_CREDENTIALS,
      });
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      company_id: user.company_id,
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        company_id: user.company_id,
      },
    };
  }

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const existing = await this.authRepository.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException({
        code: ERROR_CODES.CONFLICT,
        message: MESSAGES.USERS.ALREADY_EXISTS,
      });
    }

    const hashedPassword = await PasswordUtil.hash(dto.password);
    const user = await this.authRepository.createUser({
      name: dto.name,
      email: dto.email,
      password_hash: hashedPassword,
      role: dto.role,
      company_id: dto.company_id,
      phone: dto.phone,
      status: 'active',
    });

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      company_id: user.company_id,
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        company_id: user.company_id,
      },
    };
  }
}
