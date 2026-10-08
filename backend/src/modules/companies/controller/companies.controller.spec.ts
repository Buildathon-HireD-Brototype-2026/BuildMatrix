import { CompaniesController } from './companies.controller';
import { CompaniesService } from '../service/companies.service';
import { MESSAGES } from '../../../shared/constants/messages';

describe('CompaniesController (BEA-003)', () => {
  let controller: CompaniesController;
  let mockService: Partial<CompaniesService>;

  const mockCompany = {
    id: 1,
    name: 'Apex Global Cargo',
    contact_name: 'David Thomas',
    email: 'ops@apexcargo.com',
    phone: '+91 9888800000',
    address: 'Willingdon Island, Kochi',
    status: 'active' as const,
    driver_share_percent: 30,
    company_share_percent: 70,
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeEach(() => {
    mockService = {
      getAllCompanies: jest.fn().mockResolvedValue([mockCompany]),
      getCompanyById: jest.fn().mockResolvedValue(mockCompany),
      createCompany: jest.fn().mockImplementation((dto) => Promise.resolve({ ...mockCompany, ...dto })),
      updateCompany: jest.fn().mockImplementation((id, dto) => Promise.resolve({ ...mockCompany, ...dto })),
      deleteCompany: jest.fn().mockResolvedValue({ ...mockCompany, status: 'inactive' }),
      updateSplit: jest.fn().mockImplementation((id, dto) =>
        Promise.resolve({
          ...mockCompany,
          driver_share_percent: dto.driver_share_percent,
          company_share_percent: dto.company_share_percent,
        }),
      ),
    };

    controller = new CompaniesController(mockService as CompaniesService);
  });

  describe('getAllCompanies', () => {
    it('should return list of companies wrapped in success response', async () => {
      const res = await controller.getAllCompanies();
      expect(res.success).toBe(true);
      expect(res.data).toHaveLength(1);
      expect(res.message).toBe(MESSAGES.SUCCESS.DATA_RETRIEVED);
      expect(mockService.getAllCompanies).toHaveBeenCalledWith(undefined);
    });

    it('should forward search and status filters to service', async () => {
      const query = { status: 'active', search: 'Apex' };
      const res = await controller.getAllCompanies(query);
      expect(res.success).toBe(true);
      expect(mockService.getAllCompanies).toHaveBeenCalledWith(query);
    });
  });

  describe('getCompanyById', () => {
    it('should return single company by id', async () => {
      const res = await controller.getCompanyById(1);
      expect(res.success).toBe(true);
      expect(res.data.id).toBe(1);
      expect(res.data.name).toBe('Apex Global Cargo');
      expect(mockService.getCompanyById).toHaveBeenCalledWith(1);
    });
  });

  describe('createCompany', () => {
    it('should create company and return 200/201 response with CREATED message', async () => {
      const dto = {
        name: 'Maritime Express',
        contact_name: 'Capt. Verghese',
        email: 'verghese@maritime.com',
        phone: '+91 9845012345',
      };
      const res = await controller.createCompany(dto);
      expect(res.success).toBe(true);
      expect(res.data.name).toBe('Maritime Express');
      expect(res.message).toBe(MESSAGES.COMPANIES.CREATED);
      expect(mockService.createCompany).toHaveBeenCalledWith(dto);
    });
  });

  describe('updateCompany', () => {
    it('should update company and return UPDATED message', async () => {
      const dto = {
        name: 'Apex Super Cargo Ltd',
        phone: '+91 9888899999',
      };
      const res = await controller.updateCompany(1, dto);
      expect(res.success).toBe(true);
      expect(res.data.name).toBe('Apex Super Cargo Ltd');
      expect(res.message).toBe(MESSAGES.COMPANIES.UPDATED);
      expect(mockService.updateCompany).toHaveBeenCalledWith(1, dto);
    });
  });

  describe('deleteCompany', () => {
    it('should soft-delete company and return DELETED message', async () => {
      const res = await controller.deleteCompany(1);
      expect(res.success).toBe(true);
      expect(res.data.status).toBe('inactive');
      expect(res.message).toBe(MESSAGES.COMPANIES.DELETED);
      expect(mockService.deleteCompany).toHaveBeenCalledWith(1);
    });
  });

  describe('updateSplit', () => {
    it('should update revenue split and return SPLIT_UPDATED message', async () => {
      const dto = { driver_share_percent: 40, company_share_percent: 60 };
      const res = await controller.updateSplit(1, dto);
      expect(res.success).toBe(true);
      expect(res.data.driver_share_percent).toBe(40);
      expect(res.message).toBe(MESSAGES.COMPANIES.SPLIT_UPDATED);
      expect(mockService.updateSplit).toHaveBeenCalledWith(1, dto);
    });
  });
});
