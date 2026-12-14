import { UsersController } from './users.controller';
import { UsersService } from '../service/users.service';

describe('UsersController Role-Based Access Control', () => {
  let controller: UsersController;
  let service: Partial<UsersService>;

  beforeEach(() => {
    service = {
      getAllUsers: jest.fn().mockResolvedValue([]),
      getUserById: jest.fn().mockResolvedValue({ id: 1, name: 'Admin', role: 'admin' } as any),
      updateUserStatus: jest.fn().mockResolvedValue({ id: 1, status: 'active' } as any),
      updateUserCompany: jest.fn().mockResolvedValue({ id: 1, company_id: 2 } as any),
    };
    controller = new UsersController(service as UsersService);
  });

  it('enforces strict admin role at the controller class level', () => {
    const roles = Reflect.getMetadata('roles', UsersController);
    expect(roles).toEqual(['admin']);
    expect(roles).not.toContain('manager');
    expect(roles).not.toContain('driver');
    expect(roles).not.toContain('partner');
  });

  it('delegates user retrieval to service successfully', async () => {
    const res = await controller.getAllUsers();
    expect(res.data).toEqual([]);
    expect(service.getAllUsers).toHaveBeenCalled();
  });
});
