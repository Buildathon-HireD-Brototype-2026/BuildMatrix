import { BadRequestException } from '@nestjs/common';
import { OtpsService } from './otps.service';
import { OtpsRepository } from '../repository/otps.repository';
import { SmsService } from '../../../shared/sms/sms.service';
import { MESSAGES } from '../../../shared/constants/messages';
import { Otp } from '../model/otps.model';

describe('OtpsService', () => {
  let service: OtpsService;
  let mockOtpsRepo: jest.Mocked<Partial<OtpsRepository>>;
  let mockSmsService: jest.Mocked<Partial<SmsService>>;

  beforeEach(() => {
    mockOtpsRepo = {
      createOtp: jest.fn(),
      createOtpByPhone: jest.fn(),
      createOtpByEmail: jest.fn(),
      findActiveOtp: jest.fn(),
      findActiveOtpByPhone: jest.fn(),
      findActiveOtpByEmail: jest.fn(),
      incrementAttempts: jest.fn(),
      markVerified: jest.fn(),
      markExpired: jest.fn(),
    };

    mockSmsService = {
      sendOtp: jest.fn().mockResolvedValue({
        success: true,
        provider: 'console',
        devOtpLogged: true,
      }),
    };

    service = new OtpsService(
      mockOtpsRepo as OtpsRepository,
      mockSmsService as unknown as SmsService,
    );
  });

  describe('sendPhoneOtp', () => {
    it('creates OTP in repository and dispatches via SmsService', async () => {
      mockOtpsRepo.createOtpByPhone!.mockResolvedValue({
        id: 1,
        otp_code: '123456',
        purpose: 'driver_registration_9876543210' as any,
        status: 'pending',
        attempts: 0,
        expires_at: new Date(Date.now() + 600000),
        created_at: new Date(),
      } as Otp);

      const res = await service.sendPhoneOtp('9876543210', 'driver_registration');

      expect(mockOtpsRepo.createOtpByPhone).toHaveBeenCalledWith(
        '9876543210',
        expect.stringMatching(/^\d{6}$/),
        'driver_registration',
      );
      expect(mockSmsService.sendOtp).toHaveBeenCalledWith(
        '9876543210',
        expect.stringMatching(/^\d{6}$/),
        'driver_registration',
      );
      expect(res.message).toBe(MESSAGES.OTP.GENERATED);
    });

    it('functions without error if SmsService is not provided (optional dependency)', async () => {
      const standaloneService = new OtpsService(mockOtpsRepo as OtpsRepository);
      mockOtpsRepo.createOtpByPhone!.mockResolvedValue({} as any);

      const res = await standaloneService.sendPhoneOtp('9876543210');
      expect(res.message).toBe(MESSAGES.OTP.GENERATED);
      expect(mockOtpsRepo.createOtpByPhone).toHaveBeenCalled();
    });
  });

  describe('verifyPhoneOtp', () => {
    it('successfully verifies when OTP code matches', async () => {
      mockOtpsRepo.findActiveOtpByPhone!.mockResolvedValue({
        id: 42,
        otp_code: '654321',
        attempts: 0,
      } as any);

      const isVerified = await service.verifyPhoneOtp('9876543210', '654321');
      expect(isVerified).toBe(true);
      expect(mockOtpsRepo.markVerified).toHaveBeenCalledWith(42);
    });

    it('throws BadRequestException when OTP is not found or expired', async () => {
      mockOtpsRepo.findActiveOtpByPhone!.mockResolvedValue(null);

      await expect(service.verifyPhoneOtp('9876543210', '654321')).rejects.toThrow(BadRequestException);
    });

    it('increments attempts on wrong OTP code', async () => {
      mockOtpsRepo.findActiveOtpByPhone!.mockResolvedValue({
        id: 42,
        otp_code: '654321',
        attempts: 1,
      } as any);

      await expect(service.verifyPhoneOtp('9876543210', '000000')).rejects.toThrow(BadRequestException);
      expect(mockOtpsRepo.incrementAttempts).toHaveBeenCalledWith(42);
    });

    it('marks OTP as expired when attempts reach or exceed 3', async () => {
      mockOtpsRepo.findActiveOtpByPhone!.mockResolvedValue({
        id: 42,
        otp_code: '654321',
        attempts: 3,
      } as any);

      await expect(service.verifyPhoneOtp('9876543210', '654321')).rejects.toThrow(BadRequestException);
      expect(mockOtpsRepo.markExpired).toHaveBeenCalledWith(42);
    });
  });
});
