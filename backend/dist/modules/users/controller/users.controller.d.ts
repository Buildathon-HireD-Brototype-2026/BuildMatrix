import { UsersService } from '../service/users.service';
import { UpdateUserStatusDto, UpdateUserCompanyDto } from '../validation/users.dto';
export declare class UsersController {
    private readonly usersService;
    constructor(usersService: UsersService);
    getAllUsers(): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/users.model").User[];
    }>;
    getUserById(id: number): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/users.model").User;
    }>;
    updateUserStatus(id: number, dto: UpdateUserStatusDto): Promise<{
        message: "User status updated successfully";
        data: import("../model/users.model").User;
    }>;
    updateUserCompany(id: number, dto: UpdateUserCompanyDto): Promise<{
        message: "User status updated successfully";
        data: import("../model/users.model").User;
    }>;
}
