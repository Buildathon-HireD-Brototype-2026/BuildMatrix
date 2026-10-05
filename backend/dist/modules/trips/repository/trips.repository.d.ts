import { Trip } from '../model/trips.model';
export declare class TripsRepository {
    findAll(): Promise<Trip[]>;
    findById(id: number): Promise<Trip | null>;
    findByDriverId(driverId: number): Promise<Trip[]>;
    create(data: Partial<Trip>): Promise<Trip>;
    startTrip(id: number): Promise<Trip | null>;
    completeTrip(id: number): Promise<Trip | null>;
}
