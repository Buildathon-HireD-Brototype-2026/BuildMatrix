import { DriversRepository } from '../repository/drivers.repository';
import { Driver, DriverDocument } from '../model/drivers.model';
import { CreateDriverProfileDto, UploadDocumentDto } from '../validation/drivers.dto';
export declare class DriversService {
    private readonly driversRepository;
    constructor(driversRepository: DriversRepository);
    getAllDrivers(): Promise<Driver[]>;
    getDriverById(id: number): Promise<Driver>;
    createDriver(dto: CreateDriverProfileDto): Promise<Driver>;
    uploadDocument(driverId: number, dto: UploadDocumentDto): Promise<DriverDocument>;
    getDriverDocuments(driverId: number): Promise<DriverDocument[]>;
}
