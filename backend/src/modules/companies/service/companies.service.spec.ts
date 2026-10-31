import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { CompaniesService } from './companies.service';
import { CompaniesRepository } from '../repository/companies.repository';
import { Company, CompanyDocument } from '../model/companies.model';
import { StorageService } from '../../../shared/storage/storage.service';

describe('CompaniesService (BEA-003 & ADM-011/ADM-012)', () => {
  let service: CompaniesService;
  let mockRepo: Partial<CompaniesRepository>;
  let mockStorage: Partial<StorageService>;
  let mockAuditService: any;

  const mockCompany: Company = {
    id: 1,
    name: 'Apollo Freight Corp',
    contact_name: 'John Miller',
    email: 'contact@apollofreight.com',
    phone: '+91 9876543210',
    address: 'Gate 4, Cochin Port',
    status: 'active',
    driver_share_percent: 30,
    company_share_percent: 70,
    created_at: new Date(),
    updated_at: new Date(),
  };

  const mockDocument: CompanyDocument = {
    id: 1,
    company_id: 1,
    document_type: 'incorporation_certificate',
    original_filename: 'incorporation.pdf',
    stored_filename: 'stored-uuid-123.pdf',
    document_url: 'stored-uuid-123.pdf',
    mime_type: 'application/pdf',
    file_size: 1024,
    verification_status: 'pending',
    notes: 'Initial upload',
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeEach(() => {
    mockRepo = {
      findAll: jest.fn().mockResolvedValue([mockCompany]),
      findById: jest.fn().mockImplementation((id: number) => {
        return Promise.resolve(id === 1 ? mockCompany : null);
      }),
      findByEmail: jest.fn().mockImplementation((email: string) => {
        return Promise.resolve(email === 'contact@apollofreight.com' ? mockCompany : null);
      }),
      create: jest.fn().mockImplementation((data) => {
        return Promise.resolve({ ...mockCompany, ...data });
      }),
      updateCompany: jest.fn().mockImplementation((id: number, data) => {
        return Promise.resolve(id === 1 ? { ...mockCompany, ...data } : null);
      }),
      updateSplit: jest.fn().mockImplementation((id: number, driverShare, companyShare) => {
        return Promise.resolve(
          id === 1
            ? { ...mockCompany, driver_share_percent: driverShare, company_share_percent: companyShare }
            : null,
        );
      }),
      deleteCompany: jest.fn().mockImplementation((id: number) => {
        return Promise.resolve(id === 1 ? { ...mockCompany, status: 'inactive' } : null);
      }),
      revokeRefreshTokensByCompanyId: jest.fn().mockResolvedValue(undefined),
      findUserByEmail: jest.fn().mockResolvedValue(null),
      createPartnerUser: jest.fn().mockResolvedValue({ id: 1 }),
      findByType: jest.fn().mockImplementation(() => Promise.resolve(null)),
      findDocumentsByCompanyId: jest.fn().mockResolvedValue([mockDocument]),
      findDocumentById: jest.fn().mockImplementation((cId: number, dId: number) => {
        return Promise.resolve(cId === 1 && dId === 1 ? mockDocument : null);
      }),
      addDocument: jest.fn().mockImplementation((cId: number, data: any) => {
        return Promise.resolve({
          ...mockDocument,
          company_id: cId,
          ...data,
          id: 1,
          verification_status: 'pending',
        });
      }),
      updateDocumentStatus: jest.fn().mockImplementation((cId: number, dId: number, status: string, notes?: string) => {
        return Promise.resolve({
          ...mockDocument,
          verification_status: status as any,
          notes: notes || mockDocument.notes,
        });
      }),
      deleteDocument: jest.fn().mockImplementation((cId: number, dId: number) => {
        return Promise.resolve(cId === 1 && dId === 1 ? mockDocument : null);
      }),
    };

    mockStorage = {
      storeFile: jest.fn().mockResolvedValue('stored-uuid-123.pdf'),
      getFilePath: jest.fn().mockReturnValue('/uploads/stored-uuid-123.pdf'),
      fileExists: jest.fn().mockResolvedValue(true),
      deleteFile: jest.fn().mockResolvedValue(undefined),
    };

    mockAuditService = {
      log: jest.fn().mockResolvedValue({ id: 1 }),
    };

    service = new CompaniesService(
      mockRepo as CompaniesRepository,
      mockStorage as StorageService,
      mockAuditService as any,
    );
  });

  describe('getAllCompanies', () => {
    it('should return all companies', async () => {
      const result = await service.getAllCompanies();
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Apollo Freight Corp');
      expect(mockRepo.findAll).toHaveBeenCalledWith(undefined, undefined);
    });

    it('should pass status and search filter parameters to repository', async () => {
      await service.getAllCompanies({ status: 'active', search: 'Apollo' });
      expect(mockRepo.findAll).toHaveBeenCalledWith('active', 'Apollo');
    });
  });

  describe('getCompanyById', () => {
    it('should return company by id if exists', async () => {
      const result = await service.getCompanyById(1);
      expect(result).toEqual(mockCompany);
    });

    it('should throw NotFoundException if company does not exist', async () => {
      await expect(service.getCompanyById(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('createCompany', () => {
    it('should successfully create a company with mandatory payout split', async () => {
      const dto = {
        name: 'Blue Dart Logistics',
        contact_name: 'Rajesh Nair',
        email: 'rajesh@bluedart.com',
        phone: '+91 9988776655',
        address: 'Kakkanad SEZ, Kochi',
        driver_share_percent: 30,
        platform_share_percent: 70,
      };
      const result = await service.createCompany(dto);
      expect(result.name).toBe('Blue Dart Logistics');
      expect(mockRepo.create).toHaveBeenCalledWith({
        status: 'onboarding',
        ...dto,
        driver_share_percent: 30,
        platform_share_percent: 70,
        company_share_percent: 70,
      });
    });

    it('should successfully create a company using legacy company_share_percent alias', async () => {
      const dto = {
        name: 'Legacy Split Corp',
        contact_name: 'Legacy Admin',
        email: 'legacy@split.com',
        phone: '+91 9888877777',
        driver_share_percent: 25,
        company_share_percent: 75,
      };
      const result = await service.createCompany(dto);
      expect(result.name).toBe('Legacy Split Corp');
      expect(mockRepo.create).toHaveBeenCalledWith({
        status: 'onboarding',
        ...dto,
        driver_share_percent: 25,
        platform_share_percent: 75,
        company_share_percent: 75,
      });
    });

    it('should throw BadRequestException if driver_share_percent is missing', async () => {
      const dto = {
        name: 'Missing Driver Split Corp',
        email: 'missing_driver@test.com',
        platform_share_percent: 70,
      } as any;
      await expect(service.createCompany(dto)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if platform_share_percent is missing', async () => {
      const dto = {
        name: 'Missing Platform Split Corp',
        email: 'missing_platform@test.com',
        driver_share_percent: 30,
      } as any;
      await expect(service.createCompany(dto)).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException if company email already exists', async () => {
      const dto = {
        name: 'Duplicate Company',
        email: 'contact@apollofreight.com',
        driver_share_percent: 30,
        platform_share_percent: 70,
      };
      await expect(service.createCompany(dto)).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException if driver and company split does not sum to 100', async () => {
      const dto = {
        name: 'Invalid Split Corp',
        email: 'valid@newcompany.com',
        driver_share_percent: 40,
        company_share_percent: 50, // Sum = 90 !== 100
      };
      await expect(service.createCompany(dto)).rejects.toThrow(BadRequestException);
    });

    it('should create company and partner user when password is provided', async () => {
      const dto = {
        name: 'TechLogistics',
        contact_name: 'Anil Kumar',
        email: 'partner@techlogistics.com',
        phone: '+91 9123456789',
        password: 'SecurePassword123!',
        driver_share_percent: 30,
        platform_share_percent: 70,
      };
      const result = await service.createCompany(dto);
      expect(result.name).toBe('TechLogistics');
      expect(mockRepo.createPartnerUser).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Anil Kumar',
          email: 'partner@techlogistics.com',
          phone: '+91 9123456789',
        }),
      );
    });

    it('should throw ConflictException if user with same email already exists', async () => {
      mockRepo.findUserByEmail = jest.fn().mockResolvedValue({ id: 99 });
      const dto = {
        name: 'Existing User Corp',
        email: 'existing@user.com',
        password: 'SecurePassword123!',
        driver_share_percent: 30,
        platform_share_percent: 70,
      };
      await expect(service.createCompany(dto)).rejects.toThrow(ConflictException);
    });

    it('should create audit log with COMPANY_CREATED when company is created', async () => {
      const dto = {
        name: 'Audit New Corp',
        email: 'audit@newcorp.com',
        driver_share_percent: 30,
        platform_share_percent: 70,
      };
      await service.createCompany(dto, 42);
      expect(mockAuditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 42,
          action: 'COMPANY_CREATED',
          entityType: 'company',
          newValue: expect.objectContaining({
            name: 'Audit New Corp',
          }),
        }),
      );
    });
  });

  describe('updateCompany', () => {
    it('should update company details successfully', async () => {
      const dto = {
        name: 'Apollo Global Logistics',
        phone: '+91 9876500000',
        status: 'active' as const,
      };
      const result = await service.updateCompany(1, dto);
      expect(result.name).toBe('Apollo Global Logistics');
      expect(mockRepo.updateCompany).toHaveBeenCalledWith(1, dto);
    });

    it('should create audit log with COMPANY_UPDATED when metadata changes', async () => {
      const dto = {
        name: 'Apollo Worldwide Logistics',
        phone: '+91 9999988888',
      };
      await service.updateCompany(1, dto, 42);
      expect(mockAuditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 42,
          action: 'COMPANY_UPDATED',
          entityType: 'company',
          entityId: 1,
          previousValue: expect.objectContaining({
            name: 'Apollo Freight Corp',
            phone: '+91 9876543210',
          }),
          newValue: expect.objectContaining({
            name: 'Apollo Worldwide Logistics',
            phone: '+91 9999988888',
          }),
        }),
      );
    });

    it('should throw NotFoundException if updating non-existent company', async () => {
      await expect(service.updateCompany(999, { name: 'Non Existent' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException if updated split does not equal 100', async () => {
      await expect(
        service.updateCompany(1, { driver_share_percent: 60, company_share_percent: 50 }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('deleteCompany (Soft Delete)', () => {
    it('should deactivate company and return status inactive', async () => {
      const result = await service.deleteCompany(1);
      expect(result.status).toBe('inactive');
      expect(mockRepo.deleteCompany).toHaveBeenCalledWith(1);
    });

    it('should throw NotFoundException if deleting non-existent company', async () => {
      await expect(service.deleteCompany(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateSplit', () => {
    it('should update split when sum is 100', async () => {
      const result = await service.updateSplit(1, { driver_share_percent: 35, company_share_percent: 65 });
      expect(result.driver_share_percent).toBe(35);
      expect(result.company_share_percent).toBe(65);
    });

    it('should throw BadRequestException when sum is not 100', async () => {
      await expect(
        service.updateSplit(1, { driver_share_percent: 35, company_share_percent: 70 }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getCompanyDocuments (ADM-011)', () => {
    it('should return documents list with internal paths stripped', async () => {
      const result = await service.getCompanyDocuments(1);
      expect(result).toHaveLength(1);
      expect(result[0].document_type).toBe('incorporation_certificate');
      expect(result[0].document_url).toBeUndefined();
      expect(result[0].stored_filename).toBeUndefined();
    });

    it('should throw NotFoundException if company does not exist', async () => {
      await expect(service.getCompanyDocuments(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('uploadCompanyDocument (ADM-012)', () => {
    it('should throw ConflictException if document of the same type already exists', async () => {
      mockRepo.findByType = jest.fn().mockResolvedValue(mockDocument);
      const mockFile = {
        path: '/tmp/test.pdf',
        originalname: 'incorporation.pdf',
        mimetype: 'application/pdf',
        size: 1024,
      } as any;

      await expect(
        service.uploadCompanyDocument(1, { document_type: 'incorporation_certificate' }, mockFile),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('updateDocumentStatus (ADM-012)', () => {
    it('should update document verification status', async () => {
      const result = await service.updateDocumentStatus(1, 1, {
        status: 'verified',
        notes: 'Document approved by admin',
      });
      expect(result.verification_status).toBe('verified');
      expect(mockRepo.updateDocumentStatus).toHaveBeenCalledWith(1, 1, 'verified', 'Document approved by admin');
    });

    it('should throw BadRequestException if attempting to modify a verified document', async () => {
      mockRepo.findDocumentById = jest.fn().mockResolvedValue({
        ...mockDocument,
        verification_status: 'verified',
      });

      await expect(
        service.updateDocumentStatus(1, 1, { status: 'rejected', notes: 'Cannot downgrade' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if rejection reason (notes) is missing or whitespace', async () => {
      await expect(
        service.updateDocumentStatus(1, 1, { status: 'rejected' }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.updateDocumentStatus(1, 1, { status: 'rejected', notes: '   ' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if document does not exist', async () => {
      await expect(
        service.updateDocumentStatus(1, 999, { status: 'rejected', notes: 'Valid rejection note' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getDocumentForDownload', () => {
    it('should return file path and metadata for download', async () => {
      const result = await service.getDocumentForDownload(1, 1);
      expect(result.originalFilename).toBe('incorporation.pdf');
      expect(result.mimeType).toBe('application/pdf');
      expect(result.filePath).toBe('/uploads/stored-uuid-123.pdf');
    });

    it('should throw NotFoundException if document does not exist', async () => {
      await expect(service.getDocumentForDownload(1, 999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteCompanyDocument', () => {
    it('should delete document and clean up stored file', async () => {
      await service.deleteCompanyDocument(1, 1);
      expect(mockStorage.deleteFile).toHaveBeenCalledWith('stored-uuid-123.pdf');
      expect(mockRepo.deleteDocument).toHaveBeenCalledWith(1, 1);
    });

    it('should throw NotFoundException if document does not exist', async () => {
      await expect(service.deleteCompanyDocument(1, 999)).rejects.toThrow(NotFoundException);
    });
  });
});
