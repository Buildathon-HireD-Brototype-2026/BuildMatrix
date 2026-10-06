import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthRepository } from '../repository/auth.repository';
import { LoginDto, RegisterDto, AdminLoginDto, CompanyLoginDto, DriverLoginDto, DriverRegisterDto } from '../validation/auth.dto';
import { AuthResponse, JwtPayload } from '../types/auth.types';
import { PasswordUtil } from '../../../shared/utils/password.util';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class AuthService {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly jwtService: JwtService,
  ) {}

  private sanitizeUser(user: any) {
    const result: any = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone || null,
      role: user.role,
      status: user.status || 'active',
    };
    if (user.company_id !== null && user.company_id !== undefined) {
      result.company_id = user.company_id;
    }
    return result;
  }

  async loginAdmin(dto: AdminLoginDto): Promise<AuthResponse> {
    const user = await this.authRepository.findByEmail(dto.email);
    if (!user || user.role !== 'admin') {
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
      ...(user.company_id ? { company_id: user.company_id } : {}),
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: this.sanitizeUser(user),
    };
  }

  async loginCompany(dto: CompanyLoginDto): Promise<AuthResponse> {
    const user = await this.authRepository.findByEmail(dto.email);
    if (!user || (user.role !== 'partner' && user.role !== 'admin')) {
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
      ...(user.company_id ? { company_id: user.company_id } : {}),
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: this.sanitizeUser(user),
    };
  }

  async loginDriver(dto: DriverLoginDto): Promise<AuthResponse> {
    const normalizedPhone = dto.phone.trim();
    const user = await this.authRepository.findByPhone(normalizedPhone);
    if (!user || user.role !== 'driver') {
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
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: this.sanitizeUser(user),
    };
  }

  async registerDriver(dto: DriverRegisterDto): Promise<AuthResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const normalizedPhone = dto.phone.trim();
    const normalizedName = dto.name.trim();

    const existingEmail = await this.authRepository.findByEmail(normalizedEmail);
    if (existingEmail) {
      throw new ConflictException({
        code: ERROR_CODES.CONFLICT,
        message: MESSAGES.USERS.ALREADY_EXISTS,
      });
    }

    const existingPhone = await this.authRepository.findByPhone(normalizedPhone);
    if (existingPhone) {
      throw new ConflictException({
        code: ERROR_CODES.CONFLICT,
        message: MESSAGES.USERS.ALREADY_EXISTS,
      });
    }

    const hashedPassword = await PasswordUtil.hash(dto.password);
    const user = await this.authRepository.createUser({
      name: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,
      password_hash: hashedPassword,
      role: 'driver',
      status: 'pending',
    });

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: this.sanitizeUser(user),
    };
  }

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
      ...(user.company_id ? { company_id: user.company_id } : {}),
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: this.sanitizeUser(user),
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
      ...(user.company_id ? { company_id: user.company_id } : {}),
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: this.sanitizeUser(user),
    };
  }
}
