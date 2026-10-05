import { DriversService } from '../service/drivers.service';
import { CreateDriverProfileDto, UploadDocumentDto } from '../validation/drivers.dto';
export declare class DriversController {
    private readonly driversService;
    constructor(driversService: DriversService);
    getAllDrivers(): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/drivers.model").Driver[];
    }>;
    getDriverById(id: number): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/drivers.model").Driver;
    }>;
    createDriver(dto: CreateDriverProfileDto): Promise<{
        message: "Driver profile created successfully";
        data: import("../model/drivers.model").Driver;
    }>;
    uploadDocument(id: number, dto: UploadDocumentDto): Promise<{
        message: "Driver document uploaded successfully";
        data: import("../model/drivers.model").DriverDocument;
    }>;
    getDriverDocuments(id: number): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/drivers.model").DriverDocument[];
    }>;
}
