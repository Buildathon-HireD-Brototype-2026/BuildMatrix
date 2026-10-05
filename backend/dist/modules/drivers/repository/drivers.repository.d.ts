import { Driver, DriverDocument } from '../model/drivers.model';
export declare class DriversRepository {
    findAll(): Promise<Driver[]>;
    findById(id: number): Promise<Driver | null>;
    findByUserId(userId: number): Promise<Driver | null>;
    create(data: Partial<Driver>): Promise<Driver>;
    findDocuments(driverId: number): Promise<DriverDocument[]>;
    addDocument(driverId: number, data: Partial<DriverDocument>): Promise<DriverDocument>;
}
