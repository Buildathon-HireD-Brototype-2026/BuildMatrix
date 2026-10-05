import { User } from '../model/users.model';
export declare class UsersRepository {
    findAll(): Promise<User[]>;
    findById(id: number): Promise<User | null>;
    updateStatus(id: number, status: string): Promise<User | null>;
    updateCompany(id: number, company_id: number): Promise<User | null>;
}
