import { Controller, Post, Body, HttpCode, HttpStatus, Get, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from '../service/auth.service';
import { LoginDto, RegisterDto } from '../validation/auth.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { MESSAGES } from '../../../shared/constants/messages';
import { AUTH_ROUTES } from '../routes/auth.routes';

@ApiTags('Auth')
@Controller(AUTH_ROUTES.ROOT)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post(AUTH_ROUTES.LOGIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User authentication & login' })
  async login(@Body() dto: LoginDto) {
    const data = await this.authService.login(dto);
    return {
      success: true,
      message: MESSAGES.AUTH.LOGIN_SUCCESS,
      data,
    };
  }

  @Post(AUTH_ROUTES.REGISTER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new user account' })
  async register(@Body() dto: RegisterDto) {
    const data = await this.authService.register(dto);
    return {
      success: true,
      message: MESSAGES.AUTH.REGISTER_SUCCESS,
      data,
    };
  }

  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @Get(AUTH_ROUTES.PROFILE)
  @ApiOperation({ summary: 'Get current user profile' })
  async getProfile(@Req() req: any) {
    return {
      success: true,
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data: req.user,
    };
  }
}
