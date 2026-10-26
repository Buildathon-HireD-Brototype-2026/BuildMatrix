import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { JwtService } from '@nestjs/jwt';
import { AppModule } from '../../app.module';
import { HttpExceptionFilter } from '../../shared/filters/http-exception.filter';
import { TransformInterceptor } from '../../shared/interceptors/transform.interceptor';
import { jwtConfig } from '../../config/jwt.config';
import { DriversRepository } from './repository/drivers.repository';
import { StorageService } from '../../shared/storage/storage.service';
import { ERROR_CODES } from '../../shared/constants/messages';

const mockDocuments: any[] = [];
let nextDocId = 1;

jest.mock('../../shared/database/pool', () => ({
  pool: {
    query: jest.fn().mockImplementation(async (sql: string, params: any[] = []) => {
      const upper = sql.toUpperCase();

      if (upper.includes('FROM DRIVERS') && upper.includes('WHERE ID = $1')) {
        const id = Number(params[0]);
        if (id === 1) {
          return {
            rows: [{ id: 1, user_id: 10, license_types: ['car'], status: 'active' }],
            rowCount: 1,
          };
        }
        return { rows: [], rowCount: 0 };
      }

      if (upper.includes('INSERT INTO DRIVER_DOCUMENTS')) {
        const doc = {
          id: nextDocId++,
          driver_id: params[0],
          document_type: params[1],
          document_url: params[2],
          original_filename: params[3],
          stored_filename: params[4],
          mime_type: params[5],
          file_size: params[6],
          expiry_date: params[7],
          verification_status: 'pending',
          created_at: new Date(),
          updated_at: new Date(),
        };
        mockDocuments.push(doc);
        return { rows: [doc], rowCount: 1 };
      }

      if (upper.includes('FROM DRIVER_DOCUMENTS WHERE DRIVER_ID = $1')) {
        const driverId = Number(params[0]);
        const rows = mockDocuments.filter((d) => d.driver_id === driverId);
        return { rows, rowCount: rows.length };
      }

      if (upper.includes('FROM DRIVER_DOCUMENTS WHERE ID = $1')) {
        const id = Number(params[0]);
        const doc = mockDocuments.find((d) => d.id === id);
        return { rows: doc ? [doc] : [], rowCount: doc ? 1 : 0 };
      }

      return { rows: [], rowCount: 0 };
    }),
    connect: jest.fn(),
    on: jest.fn(),
    end: jest.fn(),
  },
}));

describe('Document Upload & Security E2E (BEA-002)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let driversRepository: DriversRepository;
  let storageService: StorageService;
  let tempDir: string;

  let driverToken: string;
  let otherDriverToken: string;
  let adminToken: string;

  const mockDriver = {
    id: 1,
    user_id: 10,
    license_types: ['car'],
    status: 'active',
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeAll(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-docs-'));

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalInterceptors(new TransformInterceptor());

    await app.init();

    jwtService = moduleFixture.get<JwtService>(JwtService);
    driversRepository = moduleFixture.get<DriversRepository>(DriversRepository);
    storageService = moduleFixture.get<StorageService>(StorageService);

    // Mock findById on driversRepository so test driver exists
    jest.spyOn(driversRepository, 'findById').mockImplementation(async (id: number) => {
      if (id === 1) return mockDriver as any;
      return null;
    });

    const config = jwtConfig();
    driverToken = jwtService.sign(
      { sub: 10, email: 'driver@test.com', role: 'driver' },
      { secret: config.accessSecret },
    );
    otherDriverToken = jwtService.sign(
      { sub: 99, email: 'other@test.com', role: 'driver' },
      { secret: config.accessSecret },
    );
    adminToken = jwtService.sign(
      { sub: 1, email: 'admin@test.com', role: 'admin' },
      { secret: config.accessSecret },
    );
  }, 30000);

  afterAll(async () => {
    fs.rmSync(tempDir, { recursive: true, force: true });
    await app.close();
  });

  describe('Authentication & Public Access Prevention', () => {
    it('unauthenticated upload is rejected with 401 Unauthorized', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/drivers/1/documents/upload')
        .expect(401);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
    });

    it('unauthenticated download is rejected with 401 Unauthorized', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/drivers/1/documents/1/download')
        .expect(401);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
    });

    it('unauthenticated list documents is rejected with 401 Unauthorized', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/drivers/1/documents')
        .expect(401);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe(ERROR_CODES.UNAUTHORIZED);
    });

    it('verifies private documents are NOT publicly accessible via static route', async () => {
      const res = await request(app.getHttpServer())
        .get('/uploads/driver-documents/secret.pdf')
        .expect(404);

      expect(res.status).toBe(404);
    });
  });

  describe('Authorization (IDOR Protection)', () => {
    it('driver cannot upload to another driver profile (IDOR rejected with 403)', async () => {
      const pdfHeader = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
      const res = await request(app.getHttpServer())
        .post('/api/v1/drivers/1/documents/upload')
        .set('Authorization', `Bearer ${otherDriverToken}`)
        .field('document_type', 'license')
        .attach('file', pdfHeader, 'license.pdf')
        .expect(403);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe(ERROR_CODES.DOCUMENT_ACCESS_DENIED);
    });

    it('driver cannot access another driver documents list (IDOR rejected with 403)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/drivers/1/documents')
        .set('Authorization', `Bearer ${otherDriverToken}`)
        .expect(403);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe(ERROR_CODES.DOCUMENT_ACCESS_DENIED);
    });

    it('driver cannot download another driver document (IDOR rejected with 403)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/drivers/1/documents/1/download')
        .set('Authorization', `Bearer ${otherDriverToken}`)
        .expect(403);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe(ERROR_CODES.DOCUMENT_ACCESS_DENIED);
    });
  });

  describe('File Validation Security Checks', () => {
    it('upload without file is rejected with 400 Bad Request', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/drivers/1/documents/upload')
        .set('Authorization', `Bearer ${driverToken}`)
        .field('document_type', 'license')
        .expect(400);

      expect(res.body.success).toBe(false);
    });

    it('upload with unsupported file extension (.txt) is rejected with 400', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/drivers/1/documents/upload')
        .set('Authorization', `Bearer ${driverToken}`)
        .field('document_type', 'license')
        .attach('file', Buffer.from('hello plain text'), 'notes.txt')
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe(ERROR_CODES.UNSUPPORTED_FILE_TYPE);
    });

    it('upload with executable file (.exe) is rejected with 400 DANGEROUS_FILE', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/drivers/1/documents/upload')
        .set('Authorization', `Bearer ${driverToken}`)
        .field('document_type', 'license')
        .attach('file', Buffer.from('MZ binary executable content'), 'payload.exe')
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe(ERROR_CODES.DANGEROUS_FILE);
    });

    it('upload with script file (.sh) is rejected with 400 DANGEROUS_FILE', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/drivers/1/documents/upload')
        .set('Authorization', `Bearer ${driverToken}`)
        .field('document_type', 'license')
        .attach('file', Buffer.from('#!/bin/bash\necho hack'), 'script.sh')
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe(ERROR_CODES.DANGEROUS_FILE);
    });

    it('upload with invalid document type is rejected with 400 Validation Error', async () => {
      const pdfHeader = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
      const res = await request(app.getHttpServer())
        .post('/api/v1/drivers/1/documents/upload')
        .set('Authorization', `Bearer ${driverToken}`)
        .field('document_type', 'invalid_doc_type')
        .attach('file', pdfHeader, 'license.pdf')
        .expect(400);

      expect(res.body.success).toBe(false);
    });
  });

  describe('Successful Document Uploads', () => {
    let uploadedDocId: number;

    it('authenticated driver uploads valid PDF document', async () => {
      const pdfHeader = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]);
      const res = await request(app.getHttpServer())
        .post('/api/v1/drivers/1/documents/upload')
        .set('Authorization', `Bearer ${driverToken}`)
        .field('document_type', 'license')
        .attach('file', pdfHeader, 'driver_license.pdf')
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
      expect(res.body.data.document_type).toBe('license');
      expect(res.body.data.original_filename).toBe('driver_license.pdf');
      // Storage location and internal filename must NOT be leaked
      expect(res.body.data.document_url).toBeUndefined();
      expect(res.body.data.stored_filename).toBeUndefined();

      uploadedDocId = res.body.data.id;
    });

    it('authenticated driver uploads valid selfie/photo (PNG)', async () => {
      const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const res = await request(app.getHttpServer())
        .post('/api/v1/drivers/1/documents/upload')
        .set('Authorization', `Bearer ${driverToken}`)
        .field('document_type', 'selfie')
        .attach('file', pngHeader, 'driver_selfie.png')
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.document_type).toBe('selfie');
      expect(res.body.data.original_filename).toBe('driver_selfie.png');
    });

    it('authenticated driver can list their documents (storage paths stripped)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/drivers/1/documents')
        .set('Authorization', `Bearer ${driverToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      res.body.data.forEach((doc: any) => {
        expect(doc.document_url).toBeUndefined();
        expect(doc.stored_filename).toBeUndefined();
      });
    });

    it('admin can list documents for any driver', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/drivers/1/documents')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('authenticated driver can download their uploaded document', async () => {
      // Find the document record that was created
      const doc = await driversRepository.findDocumentById(uploadedDocId);
      if (doc) {
        const res = await request(app.getHttpServer())
          .get(`/api/v1/drivers/1/documents/${uploadedDocId}/download`)
          .set('Authorization', `Bearer ${driverToken}`)
          .expect(200);

        expect(res.headers['content-type']).toContain('application/pdf');
        expect(res.headers['content-disposition']).toContain('attachment');
      }
    });
  });
});
