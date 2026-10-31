import { Controller, Get, Patch, Param, Body, UseGuards, ParseIntPipe } from '@nestjs/common';
import { UsersService } from '../service/users.service';
import { UpdateUserStatusDto, UpdateUserCompanyDto } from '../validation/users.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../../shared/guards/roles.guard';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { MESSAGES } from '../../../shared/constants/messages';
import { USERS_ROUTES } from '../routes/users.routes';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@Controller([USERS_ROUTES.ROOT, USERS_ROUTES.ADMIN_ROOT])
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async getAllUsers() {
    const data = await this.usersService.getAllUsers();
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Get(USERS_ROUTES.BY_ID)
  async getUserById(@Param('id', ParseIntPipe) id: number) {
    const data = await this.usersService.getUserById(id);
    return {
      message: MESSAGES.SUCCESS.DATA_RETRIEVED,
      data,
    };
  }

  @Patch(USERS_ROUTES.STATUS)
  async updateUserStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserStatusDto,
  ) {
    const data = await this.usersService.updateUserStatus(id, dto.status);
    return {
      message: MESSAGES.USERS.STATUS_UPDATED,
      data,
    };
  }

  @Patch(USERS_ROUTES.COMPANY)
  async updateUserCompany(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserCompanyDto,
  ) {
    const data = await this.usersService.updateUserCompany(id, dto.company_id);
    return {
      message: MESSAGES.USERS.STATUS_UPDATED,
      data,
    };
  }
}
