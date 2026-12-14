import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { R2StorageService } from '../../../shared/storage/r2-storage.service';
import { DriversController } from './drivers.controller';
import { DriversService } from '../service/drivers.service';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

describe('DriversController (BEA-002)', () => {
  let controller: DriversController;
  let mockDriversService: Partial<DriversService>;
  let mockR2StorageService: Partial<R2StorageService>;

  beforeEach(() => {
    mockR2StorageService = {
      verifyLocalSignature: jest.fn().mockImplementation((key, expires, signature) => {
        return signature === 'valid_signature';
      }),
      generateLocalSignature: jest.fn().mockReturnValue('valid_signature'),
    };
    mockDriversService = {
      getAllDrivers: jest.fn().mockResolvedValue([]),
      getDriverById: jest.fn().mockResolvedValue({ id: 1, user_id: 10 } as any),
      createDriver: jest.fn().mockResolvedValue({ id: 1, user_id: 10 } as any),
      uploadDocument: jest.fn().mockResolvedValue({
        id: 1,
        driver_id: 1,
        document_type: 'license',
        original_filename: 'license.pdf',
        mime_type: 'application/pdf',
        file_size: 1024,
        verification_status: 'pending',
        created_at: new Date(),
        updated_at: new Date(),
      } as any),
      getDriverDocuments: jest.fn().mockResolvedValue([
        {
          id: 1,
          driver_id: 1,
          document_type: 'license',
          original_filename: 'license.pdf',
        } as any,
      ]),
      getDocumentForDownload: jest.fn().mockResolvedValue({
        filePath: '/safe/path/stored.pdf',
        mimeType: 'application/pdf',
        originalFilename: 'license.pdf',
      }),
    };

    controller = new DriversController(mockDriversService as DriversService, mockR2StorageService as R2StorageService);
  });

  describe('uploadDocument', () => {
    it('should throw BadRequestException if no file is provided', async () => {
      const req = { user: { id: 10, role: 'driver' } } as any;

      await expect(
        controller.uploadDocument(1, { document_type: 'license' }, null as any, req),
      ).rejects.toThrow(BadRequestException);
    });

    it('should call driversService.uploadDocument with user ID and role from JWT', async () => {
      const req = { user: { id: 10, role: 'driver' } } as any;
      const file = {
        fieldname: 'file',
        originalname: 'license.pdf',
        mimetype: 'application/pdf',
        path: '/tmp/test.pdf',
        size: 1024,
      } as Express.Multer.File;

      const response = await controller.uploadDocument(
        1,
        { document_type: 'license' },
        file,
        req,
      );

      expect(response).toBeDefined();
      expect(response.message).toBe(MESSAGES.DRIVERS.DOCUMENTS_UPLOADED);
      expect(response.data).toBeDefined();
      expect(mockDriversService.uploadDocument).toHaveBeenCalledWith(
        1,
        { document_type: 'license' },
        file,
        10,
        'driver',
      );
    });
  });

  describe('getDriverDocuments', () => {
    it('should call driversService.getDriverDocuments with authenticated user info', async () => {
      const req = { user: { id: 10, role: 'driver' } } as any;

      const response = await controller.getDriverDocuments(1, req);

      expect(response).toBeDefined();
      expect(response.message).toBe(MESSAGES.SUCCESS.DATA_RETRIEVED);
      expect(mockDriversService.getDriverDocuments).toHaveBeenCalledWith(1, 10, 'driver');
    });
  });

  describe('downloadDocument', () => {
    it('should set response headers and send file for authenticated download', async () => {
      const req = { user: { id: 10, role: 'driver' } } as any;
      const res = {
        setHeader: jest.fn(),
        sendFile: jest.fn(),
      } as any;

      await controller.downloadDocument(1, 1, req, res);

      expect(mockDriversService.getDocumentForDownload).toHaveBeenCalledWith(1, 1, 10, 'driver');
      expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf');
      expect(res.setHeader).toHaveBeenCalledWith(
        'Content-Disposition',
        'attachment; filename="license.pdf"',
      );
      expect(res.sendFile).toHaveBeenCalledWith('/safe/path/stored.pdf');
    });
  });

  describe('Authentication & Authorization Guards', () => {
    it('JwtAuthGuard throws UnauthorizedException when user is not authenticated', () => {
      const guard = new JwtAuthGuard();
      expect(() => guard.handleRequest(null, null)).toThrow();
    });

    it('JwtAuthGuard returns user when authenticated', () => {
      const guard = new JwtAuthGuard();
      const mockUser = { id: 10, email: 'driver@test.com', role: 'driver' };
      expect(guard.handleRequest(null, mockUser)).toEqual(mockUser);
    });

    it('RolesGuard allows access when no roles are required', () => {
      const reflector = { getAllAndOverride: jest.fn().mockReturnValue(null) } as any;
      const guard = new RolesGuard(reflector);
      const context = {
        getHandler: jest.fn(),
        getClass: jest.fn(),
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue({ user: { role: 'driver' } }),
        }),
      } as any;

      expect(guard.canActivate(context)).toBe(true);
    });

    it('RolesGuard throws ForbiddenException when user does not have required role', () => {
      const reflector = { getAllAndOverride: jest.fn().mockImplementation((key) => (key === 'roles' ? ['admin'] : false)) } as any;
      const guard = new RolesGuard(reflector);
      const context = {
        getHandler: jest.fn(),
        getClass: jest.fn(),
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue({ user: { role: 'driver' } }),
        }),
      } as any;

      expect(() => guard.canActivate(context)).toThrow();
    });
  });
  describe('SEC-01 & SEC-03: Local Upload & View Security Sandboxing', () => {
    describe('handleLocalUpload', () => {
      it('should throw UnauthorizedException when signature is missing and no JWT is provided', async () => {
        const req = {} as any;
        const res = {} as any;
        await expect(
          controller.handleLocalUpload('kyc/driver_1/doc_uuid.jpg', '', '', req, res),
        ).rejects.toThrow(UnauthorizedException);
      });

      it('should throw BadRequestException when fileKey contains leading path traversal', async () => {
        const req = {} as any;
        const res = {} as any;
        await expect(
          controller.handleLocalUpload('../../../package.json', '1999999999999', 'valid_signature', req, res),
        ).rejects.toThrow(BadRequestException);
      });

      it('should throw BadRequestException when fileKey contains internal path traversal', async () => {
        const req = {} as any;
        const res = {} as any;
        await expect(
          controller.handleLocalUpload('kyc/../../package.json', '1999999999999', 'valid_signature', req, res),
        ).rejects.toThrow(BadRequestException);
      });

      it('should throw BadRequestException when fileKey has a dangerous extension (.exe)', async () => {
        const req = {} as any;
        const res = {} as any;
        await expect(
          controller.handleLocalUpload('kyc/driver_1/malware.exe', '1999999999999', 'valid_signature', req, res),
        ).rejects.toThrow(BadRequestException);
      });

      it('should throw BadRequestException when fileKey has a dangerous script extension (.sh)', async () => {
        const req = {} as any;
        const res = {} as any;
        await expect(
          controller.handleLocalUpload('kyc/driver_1/exploit.sh', '1999999999999', 'valid_signature', req, res),
        ).rejects.toThrow(BadRequestException);
      });
    });

    describe('viewStoredFile', () => {
      it('should throw UnauthorizedException when signature is missing and no JWT is provided', async () => {
        const req = {} as any;
        const res = {} as any;
        await expect(
          controller.viewStoredFile('kyc/driver_1/license.jpg', '', '', req, res),
        ).rejects.toThrow(UnauthorizedException);
      });

      it('should throw BadRequestException when key contains directory traversal sequences', async () => {
        const req = {} as any;
        const res = {} as any;
        await expect(
          controller.viewStoredFile('../../secret.env', '1999999999999', 'valid_signature', req, res),
        ).rejects.toThrow(BadRequestException);
      });

      it('should return 404 when valid signed request targets non-existent file', async () => {
        const req = {} as any;
        const res = {
          status: jest.fn().mockReturnThis(),
          json: jest.fn(),
        } as any;
        await controller.viewStoredFile('kyc/driver_1/non_existent_random.jpg', '1999999999999', 'valid_signature', req, res);
        expect(res.status).toHaveBeenCalledWith(404);
      });
    });
  });
});