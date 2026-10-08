import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { CompaniesService } from './companies.service';
import { CompaniesRepository } from '../repository/companies.repository';
import { Company } from '../model/companies.model';

describe('CompaniesService (BEA-003)', () => {
  let service: CompaniesService;
  let mockRepo: Partial<CompaniesRepository>;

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
    };

    service = new CompaniesService(mockRepo as CompaniesRepository);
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
    it('should successfully create a company', async () => {
      const dto = {
        name: 'Blue Dart Logistics',
        contact_name: 'Rajesh Nair',
        email: 'rajesh@bluedart.com',
        phone: '+91 9988776655',
        address: 'Kakkanad SEZ, Kochi',
      };
      const result = await service.createCompany(dto);
      expect(result.name).toBe('Blue Dart Logistics');
      expect(mockRepo.create).toHaveBeenCalledWith(dto);
    });

    it('should throw ConflictException if company email already exists', async () => {
      const dto = {
        name: 'Duplicate Company',
        email: 'contact@apollofreight.com',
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
});
