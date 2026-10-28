import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateAuthSettingsDto {
  @ApiPropertyOptional({
    description: 'Require OTP verification for driver mobile signup',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  otpVerificationEnabled?: boolean;

  @ApiPropertyOptional({
    description: 'Configured bypass/demo OTP code',
    example: '123456',
  })
  @IsOptional()
  @IsString()
  demoOtp?: string;
}

export class UpdateSmsGatewaySettingsDto {
  @ApiPropertyOptional({
    description: 'Active SMS Gateway provider: fast2sms, twilio, console',
    example: 'fast2sms',
  })
  @IsOptional()
  @IsString()
  provider?: string;

  @ApiPropertyOptional({
    description: 'Fast2SMS API authorization key',
    example: 'your_fast2sms_api_key',
  })
  @IsOptional()
  @IsString()
  fast2smsApiKey?: string;

  @ApiPropertyOptional({
    description: 'Force live SMS gateway dispatch in all environments including development (bypasses terminal-only logging)',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  forceLiveSms?: boolean;

  @ApiPropertyOptional({
    description: 'Twilio Account SID',
  })
  @IsOptional()
  @IsString()
  twilioAccountSid?: string;

  @ApiPropertyOptional({
    description: 'Twilio Auth Token',
  })
  @IsOptional()
  @IsString()
  twilioAuthToken?: string;

  @ApiPropertyOptional({
    description: 'Twilio Sender Phone Number',
  })
  @IsOptional()
  @IsString()
  twilioPhoneNumber?: string;
}

export class TestSmsDispatchDto {
  @ApiPropertyOptional({
    description: 'Target phone number to receive test SMS verification',
    example: '9876543210',
  })
  @IsString()
  phone: string;
}
