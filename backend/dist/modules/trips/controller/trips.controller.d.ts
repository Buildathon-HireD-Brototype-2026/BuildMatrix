import { TripsService } from '../service/trips.service';
import { CreateTripDto, CloseTripDto } from '../validation/trips.dto';
export declare class TripsController {
    private readonly tripsService;
    constructor(tripsService: TripsService);
    getAllTrips(): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/trips.model").Trip[];
    }>;
    getTripById(id: number): Promise<{
        message: "Data retrieved successfully";
        data: import("../model/trips.model").Trip;
    }>;
    createTrip(dto: CreateTripDto): Promise<{
        message: "Trip created successfully";
        data: import("../model/trips.model").Trip;
    }>;
    startTrip(id: number): Promise<{
        message: "Trip started successfully";
        data: import("../model/trips.model").Trip;
    }>;
    closeTrip(id: number, dto: CloseTripDto): Promise<{
        message: "Trip completed successfully";
        data: import("../model/trips.model").Trip;
    }>;
}
