import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { DriversService } from './drivers.service';
import { DriversRepository } from '../repository/drivers.repository';
import { StorageService } from '../../../shared/storage/storage.service';
import { R2StorageService } from '../../../shared/storage/r2-storage.service';
import { ERROR_CODES } from '../../../shared/constants/messages';
import { MAX_FILE_SIZE } from '../../../config/upload.config';
import {
  isAllowedExtension,
  isAllowedMimeType,
  isDangerousExtension,
  isValidDocumentType,
  isWithinSizeLimit,
  verifyFileSignature,
  getFileExtension,
  sanitizeOriginalFilename,
} from '../../../shared/utils/file-validation.util';

describe('DriversService - Document Upload & Security (BEA-002)', () => {
  let service: DriversService;
  let mockDriversRepository: Partial<DriversRepository>;
  let mockStorageService: Partial<StorageService>;
  let mockR2StorageService: Partial<R2StorageService>;
  let tempDir: string;

  const mockDriver = {
    id: 10,
    user_id: 100,
    license_types: ['car' as const],
    status: 'active' as const,
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeAll(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'drivers-service-test-'));
  });

  afterAll(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  beforeEach(() => {
    mockDriversRepository = {
      findById: jest.fn().mockResolvedValue(mockDriver),
      addDocument: jest.fn().mockImplementation((driverId, data) =>
        Promise.resolve({
          id: 1,
          driver_id: driverId,
          ...data,
          verification_status: 'pending',
          created_at: new Date(),
          updated_at: new Date(),
        }),
      ),
      findDocuments: jest.fn().mockResolvedValue([
        {
          id: 1,
          driver_id: 10,
          document_type: 'license',
          document_url: 'stored-uuid.pdf',
          original_filename: 'license.pdf',
          stored_filename: 'stored-uuid.pdf',
          mime_type: 'application/pdf',
          file_size: 1024,
          verification_status: 'pending',
          created_at: new Date(),
          updated_at: new Date(),
        },
      ]),
      findDocumentById: jest.fn().mockResolvedValue({
        id: 1,
        driver_id: 10,
        document_type: 'license',
        document_url: 'stored-uuid.pdf',
        original_filename: 'my_license.pdf',
        stored_filename: 'stored-uuid.pdf',
        mime_type: 'application/pdf',
        file_size: 1024,
        verification_status: 'pending',
        created_at: new Date(),
        updated_at: new Date(),
      }),
    };

    mockStorageService = {
      storeFile: jest.fn().mockResolvedValue('unique-uuid-1234.pdf'),
      getFilePath: jest.fn().mockImplementation((filename: string) => path.join(tempDir, filename)),
      fileExists: jest.fn().mockResolvedValue(true),
      deleteFile: jest.fn().mockResolvedValue(undefined),
    };

    mockR2StorageService = {
      getPresignedUploadUrl: jest.fn().mockResolvedValue({ uploadUrl: 'https://r2.test/upload', fileKey: 'test-key' }),
      getPresignedViewUrl: jest.fn().mockResolvedValue('https://r2.test/view'),
      deleteFile: jest.fn().mockResolvedValue(undefined),
    };

    service = new DriversService(
      mockDriversRepository as DriversRepository,
      mockStorageService as StorageService,
      mockR2StorageService as R2StorageService,
    );
  });

  function createTestFile(name: string, content: Buffer | string, mimeType: string, size?: number): Express.Multer.File {
    const diskFilename = path.basename(name);
    const filePath = path.join(tempDir, diskFilename);
    if (typeof content === 'string') {
      fs.writeFileSync(filePath, content);
    } else {
      fs.writeFileSync(filePath, content);
    }
    const stat = fs.statSync(filePath);

    return {
      fieldname: 'file',
      originalname: name,
      encoding: '7bit',
      mimetype: mimeType,
      size: size !== undefined ? size : stat.size,
      destination: tempDir,
      filename: name,
      path: filePath,
      buffer: Buffer.from([]),
      stream: null as any,
    };
  }

  describe('SUCCESS Scenarios', () => {
    it('authenticated driver uploads valid PDF', async () => {
      const pdfHeader = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
      const file = createTestFile('valid_license.pdf', pdfHeader, 'application/pdf');

      const result = await service.uploadDocument(
        10,
        { document_type: 'license' },
        file,
        100, // Matches driver.user_id
        'driver',
      );

      expect(result).toBeDefined();
      expect(result.driver_id).toBe(10);
      expect(result.document_type).toBe('license');
      // Storage details must NOT be leaked
      expect(result.document_url).toBeUndefined();
      expect(result.stored_filename).toBeUndefined();

      expect(mockStorageService.storeFile).toHaveBeenCalledWith(file.path, file.originalname);
      expect(mockDriversRepository.addDocument).toHaveBeenCalledWith(
        10,
        expect.objectContaining({
          document_type: 'license',
          stored_filename: 'unique-uuid-1234.pdf',
          mime_type: 'application/pdf',
          original_filename: 'valid_license.pdf',
        }),
      );
    });

    it('authenticated driver uploads valid JPG/PNG (selfie)', async () => {
      const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const file = createTestFile('selfie.png', pngHeader, 'image/png');
      (mockStorageService.storeFile as jest.Mock).mockResolvedValueOnce('unique-selfie-uuid.png');

      const result = await service.uploadDocument(
        10,
        { document_type: 'selfie' },
        file,
        100,
        'driver',
      );

      expect(result).toBeDefined();
      expect(result.driver_id).toBe(10);
      expect(result.document_type).toBe('selfie');
      expect(mockStorageService.storeFile).toHaveBeenCalledWith(file.path, file.originalname);
    });

    it('metadata is saved in repository with sanitized original filename and file size', async () => {
      const pdfHeader = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0x00, 0x00, 0x00]);
      const file = createTestFile('../../traversal_name.pdf', pdfHeader, 'application/pdf', 2048);

      await service.uploadDocument(
        10,
        { document_type: 'identity' },
        file,
        100,
        'driver',
      );

      expect(mockDriversRepository.addDocument).toHaveBeenCalledWith(
        10,
        expect.objectContaining({
          document_type: 'identity',
          original_filename: 'traversal_name.pdf',
          file_size: 2048,
          mime_type: 'application/pdf',
        }),
      );
    });

    it('admin can upload documents for any driver', async () => {
      const pdfHeader = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0x00, 0x00, 0x00]);
      const file = createTestFile('admin_upload.pdf', pdfHeader, 'application/pdf');

      const result = await service.uploadDocument(
        10,
        { document_type: 'license' },
        file,
        999, // Different user ID
        'admin', // Admin role
      );

      expect(result).toBeDefined();
    });
  });

  describe('FAILURE Scenarios', () => {
    it('unauthorized upload (IDOR attempt by another driver) is rejected', async () => {
      const pdfHeader = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0x00, 0x00, 0x00]);
      const file = createTestFile('test.pdf', pdfHeader, 'application/pdf');

      await expect(
        service.uploadDocument(
          10,
          { document_type: 'license' },
          file,
          999, // Not the owner, not admin
          'driver',
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('missing file throws BadRequestException', async () => {
      await expect(
        service.uploadDocument(
          10,
          { document_type: 'license' },
          null as any,
          100,
          'driver',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('unsupported file type (.txt, .docx) is rejected', async () => {
      const file = createTestFile('notes.txt', 'plain text', 'text/plain');

      await expect(
        service.uploadDocument(
          10,
          { document_type: 'license' },
          file,
          100,
          'driver',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('executable/script file (.exe, .sh, .bat, .php) is rejected as DANGEROUS_FILE', async () => {
      const file = createTestFile('malware.exe', 'MZ executable bytes', 'application/x-msdownload');

      try {
        await service.uploadDocument(
          10,
          { document_type: 'license' },
          file,
          100,
          'driver',
        );
        fail('Should have thrown BadRequestException');
      } catch (error: any) {
        expect(error).toBeInstanceOf(BadRequestException);
        expect(error.getResponse().code).toBe(ERROR_CODES.DANGEROUS_FILE);
      }
    });

    it('oversized upload is rejected as FILE_TOO_LARGE', async () => {
      const pdfHeader = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0x00, 0x00, 0x00]);
      const file = createTestFile('huge.pdf', pdfHeader, 'application/pdf', MAX_FILE_SIZE + 100);

      try {
        await service.uploadDocument(
          10,
          { document_type: 'license' },
          file,
          100,
          'driver',
        );
        fail('Should have thrown BadRequestException');
      } catch (error: any) {
        expect(error).toBeInstanceOf(BadRequestException);
        expect(error.getResponse().code).toBe(ERROR_CODES.FILE_TOO_LARGE);
      }
    });

    it('MIME spoofing (fake PDF extension but non-PDF content) is rejected', async () => {
      const fakePdf = createTestFile('fake.pdf', 'This is definitely not a PDF file content', 'application/pdf');

      try {
        await service.uploadDocument(
          10,
          { document_type: 'license' },
          fakePdf,
          100,
          'driver',
        );
        fail('Should have thrown BadRequestException');
      } catch (error: any) {
        expect(error).toBeInstanceOf(BadRequestException);
        expect(error.getResponse().code).toBe(ERROR_CODES.INVALID_MIME_TYPE);
      }
    });

    it('storage failure throws InternalServerErrorException with STORAGE_FAILURE', async () => {
      const pdfHeader = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0x00, 0x00, 0x00]);
      const file = createTestFile('fail.pdf', pdfHeader, 'application/pdf');
      (mockStorageService.storeFile as jest.Mock).mockRejectedValueOnce(new Error('Disk full'));

      try {
        await service.uploadDocument(
          10,
          { document_type: 'license' },
          file,
          100,
          'driver',
        );
        fail('Should have thrown InternalServerErrorException');
      } catch (error: any) {
        expect(error).toBeInstanceOf(InternalServerErrorException);
        expect(error.getResponse().code).toBe(ERROR_CODES.STORAGE_FAILURE);
      }
    });

    it('database failure cleans up stored file from disk and throws', async () => {
      const pdfHeader = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0x00, 0x00, 0x00]);
      const file = createTestFile('db_fail.pdf', pdfHeader, 'application/pdf');
      (mockDriversRepository.addDocument as jest.Mock).mockRejectedValueOnce(new Error('DB connection dead'));

      await expect(
        service.uploadDocument(
          10,
          { document_type: 'license' },
          file,
          100,
          'driver',
        ),
      ).rejects.toThrow(InternalServerErrorException);

      expect(mockStorageService.deleteFile).toHaveBeenCalledWith('unique-uuid-1234.pdf');
    });

    it('non-existent driver throws NotFoundException', async () => {
      (mockDriversRepository.findById as jest.Mock).mockResolvedValueOnce(null);
      const pdfHeader = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0x00, 0x00, 0x00]);
      const file = createTestFile('test.pdf', pdfHeader, 'application/pdf');

      await expect(
        service.uploadDocument(
          999,
          { document_type: 'license' },
          file,
          100,
          'driver',
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('Document Access Control & Download Security', () => {
    it('driver can view their own documents (storage paths stripped)', async () => {
      const docs = await service.getDriverDocuments(10, 100, 'driver');
      expect(docs).toHaveLength(1);
      expect(docs[0].document_url).toBeUndefined();
      expect(docs[0].stored_filename).toBeUndefined();
    });

    it('unauthorized user cannot view another driver documents (IDOR)', async () => {
      await expect(
        service.getDriverDocuments(10, 999, 'driver'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('driver can download their own document', async () => {
      const result = await service.getDocumentForDownload(10, 1, 100, 'driver');
      expect(result).toBeDefined();
      expect(result.originalFilename).toBe('my_license.pdf');
      expect(result.mimeType).toBe('application/pdf');
    });

    it('unauthorized user cannot download another driver document', async () => {
      await expect(
        service.getDocumentForDownload(10, 1, 999, 'driver'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('requesting document belonging to another driver throws NotFoundException', async () => {
      (mockDriversRepository.findDocumentById as jest.Mock).mockResolvedValueOnce({
        id: 1,
        driver_id: 99, // Mismatched driver_id
        document_url: 'stored.pdf',
      });

      await expect(
        service.getDocumentForDownload(10, 1, 100, 'driver'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('FileValidationUtil', () => {
    it('isAllowedExtension: allows pdf, jpg, jpeg, png and rejects others', () => {
      expect(isAllowedExtension('document.pdf')).toBe(true);
      expect(isAllowedExtension('photo.jpg')).toBe(true);
      expect(isAllowedExtension('photo.jpeg')).toBe(true);
      expect(isAllowedExtension('image.png')).toBe(true);
      expect(isAllowedExtension('DOC.PDF')).toBe(true);
      expect(isAllowedExtension('notes.txt')).toBe(false);
      expect(isAllowedExtension('doc.docx')).toBe(false);
      expect(isAllowedExtension('malware.exe')).toBe(false);
    });

    it('isDangerousExtension: blocks executable and script files', () => {
      const dangerous = ['exe', 'bat', 'cmd', 'sh', 'js', 'php', 'jsp', 'asp', 'py', 'vbs', 'ps1', 'jar'];
      for (const ext of dangerous) {
        expect(isDangerousExtension(`test.${ext}`)).toBe(true);
      }
      expect(isDangerousExtension('license.pdf')).toBe(false);
      expect(isDangerousExtension('photo.jpg')).toBe(false);
      expect(isDangerousExtension('selfie.png')).toBe(false);
    });

    it('isAllowedMimeType: allows expected types and rejects unallowed', () => {
      expect(isAllowedMimeType('application/pdf')).toBe(true);
      expect(isAllowedMimeType('image/jpeg')).toBe(true);
      expect(isAllowedMimeType('image/jpg')).toBe(true);
      expect(isAllowedMimeType('image/png')).toBe(true);
      expect(isAllowedMimeType('text/plain')).toBe(false);
      expect(isAllowedMimeType('application/octet-stream')).toBe(false);
    });

    it('isValidDocumentType: checks license, identity, selfie', () => {
      expect(isValidDocumentType('license')).toBe(true);
      expect(isValidDocumentType('identity')).toBe(true);
      expect(isValidDocumentType('selfie')).toBe(true);
      expect(isValidDocumentType('passport')).toBe(false);
      expect(isValidDocumentType('unknown')).toBe(false);
    });

    it('isWithinSizeLimit: validates file size limits', () => {
      expect(isWithinSizeLimit(100)).toBe(true);
      expect(isWithinSizeLimit(MAX_FILE_SIZE)).toBe(true);
      expect(isWithinSizeLimit(0)).toBe(false);
      expect(isWithinSizeLimit(-1)).toBe(false);
      expect(isWithinSizeLimit(MAX_FILE_SIZE + 1)).toBe(false);
    });

    it('verifyFileSignature: verifies magic bytes and detects spoofed MIME types', () => {
      const pdfPath = path.join(tempDir, 'sig_valid.pdf');
      fs.writeFileSync(pdfPath, Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x35]));
      expect(verifyFileSignature(pdfPath, 'application/pdf')).toBe(true);

      const jpgPath = path.join(tempDir, 'sig_valid.jpg');
      fs.writeFileSync(jpgPath, Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]));
      expect(verifyFileSignature(jpgPath, 'image/jpeg')).toBe(true);

      const pngPath = path.join(tempDir, 'sig_valid.png');
      fs.writeFileSync(pngPath, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      expect(verifyFileSignature(pngPath, 'image/png')).toBe(true);

      const spoofedPath = path.join(tempDir, 'sig_spoofed.pdf');
      fs.writeFileSync(spoofedPath, 'not a real pdf content');
      expect(verifyFileSignature(spoofedPath, 'application/pdf')).toBe(false);
    });

    it('getFileExtension & sanitizeOriginalFilename: prevents path traversal', () => {
      expect(getFileExtension('../../etc/passwd.png')).toBe('png');
      expect(getFileExtension('MyDoc.PDF')).toBe('pdf');
      expect(sanitizeOriginalFilename('../../secret.pdf')).toBe('secret.pdf');
      expect(sanitizeOriginalFilename('bad<file>:name?.png')).toBe('bad_file__name_.png');
    });
  });
});
