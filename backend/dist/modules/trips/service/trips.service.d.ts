import { TripsRepository } from '../repository/trips.repository';
import { OtpsService } from '../../otps/service/otps.service';
import { Trip } from '../model/trips.model';
import { CreateTripDto, CloseTripDto } from '../validation/trips.dto';
export declare class TripsService {
    private readonly tripsRepository;
    private readonly otpsService;
    constructor(tripsRepository: TripsRepository, otpsService: OtpsService);
    getAllTrips(): Promise<Trip[]>;
    getTripById(id: number): Promise<Trip>;
    getDriverTrips(driverId: number): Promise<Trip[]>;
    createTrip(dto: CreateTripDto): Promise<Trip>;
    startTrip(id: number): Promise<Trip>;
    closeTrip(id: number, dto: CloseTripDto): Promise<Trip>;
}
