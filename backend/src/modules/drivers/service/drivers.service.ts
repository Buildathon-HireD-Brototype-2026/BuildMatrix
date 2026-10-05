import { Injectable, NotFoundException } from '@nestjs/common';
import { DriversRepository } from '../repository/drivers.repository';
import { Driver, DriverDocument } from '../model/drivers.model';
import { CreateDriverProfileDto, UploadDocumentDto } from '../validation/drivers.dto';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class DriversService {
  constructor(private readonly driversRepository: DriversRepository) {}

  async getAllDrivers(): Promise<Driver[]> {
    return this.driversRepository.findAll();
  }

  async getDriverById(id: number): Promise<Driver> {
    const driver = await this.driversRepository.findById(id);
    if (!driver) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.DRIVERS.NOT_FOUND,
      });
    }
    return driver;
  }

  async createDriver(dto: CreateDriverProfileDto): Promise<Driver> {
    return this.driversRepository.create(dto);
  }

  async uploadDocument(driverId: number, dto: UploadDocumentDto): Promise<DriverDocument> {
    await this.getDriverById(driverId);
    return this.driversRepository.addDocument(driverId, dto);
  }

  async getDriverDocuments(driverId: number): Promise<DriverDocument[]> {
    await this.getDriverById(driverId);
    return this.driversRepository.findDocuments(driverId);
  }
}
