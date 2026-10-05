import { UsersRepository } from '../repository/users.repository';
import { User } from '../model/users.model';
export declare class UsersService {
    private readonly usersRepository;
    constructor(usersRepository: UsersRepository);
    getAllUsers(): Promise<User[]>;
    getUserById(id: number): Promise<User>;
    updateUserStatus(id: number, status: string): Promise<User>;
    updateUserCompany(id: number, companyId: number): Promise<User>;
}
