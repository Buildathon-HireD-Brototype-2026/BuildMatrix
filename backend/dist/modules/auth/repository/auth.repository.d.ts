import { UserEntity } from '../model/auth.model';
export declare class AuthRepository {
    findByEmail(email: string): Promise<UserEntity | null>;
    findById(id: number): Promise<UserEntity | null>;
    createUser(data: Partial<UserEntity>): Promise<UserEntity>;
}
