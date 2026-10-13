import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AdminAuthController, CompanyAuthController, DriverAuthController } from './controller/auth.controller';
import { AuthService } from './service/auth.service';
import { AuthRepository } from './repository/auth.repository';
import { JwtStrategy } from './jwt.strategy';
import { jwtConfig } from '../../config/jwt.config';
import { CompaniesModule } from '../companies/companies.module';
import { OrdersModule } from '../orders/orders.module';
import { ReportsModule } from '../reports/reports.module';
import { OtpsModule } from '../otps/otps.module';
import { MailModule } from '../../shared/mail/mail.module';
import { DriversModule } from '../drivers/drivers.module';
import { SettingsModule } from '../settings/settings.module';

const config = jwtConfig();

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({
      secret: config.accessSecret,
      signOptions: { expiresIn: config.accessExpiresIn },
    }),
    CompaniesModule,
    OrdersModule,
    ReportsModule,
    OtpsModule,
    MailModule,
    DriversModule,
    SettingsModule,
  ],
  controllers: [AdminAuthController, CompanyAuthController, DriverAuthController],
  providers: [AuthService, AuthRepository, JwtStrategy],
  exports: [AuthService, AuthRepository, JwtStrategy, JwtModule],
})
export class AuthModule {}
