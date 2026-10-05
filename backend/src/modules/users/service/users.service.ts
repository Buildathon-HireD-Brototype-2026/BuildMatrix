import { Injectable, NotFoundException } from '@nestjs/common';
import { UsersRepository } from '../repository/users.repository';
import { User } from '../model/users.model';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class UsersService {
  constructor(private readonly usersRepository: UsersRepository) {}

  async getAllUsers(): Promise<User[]> {
    return this.usersRepository.findAll();
  }

  async getUserById(id: number): Promise<User> {
    const user = await this.usersRepository.findById(id);
    if (!user) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.USERS.NOT_FOUND,
      });
    }
    return user;
  }

  async updateUserStatus(id: number, status: string): Promise<User> {
    const user = await this.usersRepository.updateStatus(id, status);
    if (!user) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.USERS.NOT_FOUND,
      });
    }
    return user;
  }

  async updateUserCompany(id: number, companyId: number): Promise<User> {
    const user = await this.usersRepository.updateCompany(id, companyId);
    if (!user) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.USERS.NOT_FOUND,
      });
    }
    return user;
  }
}
