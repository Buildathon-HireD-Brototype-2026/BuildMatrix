import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { TripsRepository } from '../repository/trips.repository';
import { OtpsService } from '../../otps/service/otps.service';
import { Trip } from '../model/trips.model';
import { CreateTripDto, CloseTripDto } from '../validation/trips.dto';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class TripsService {
  private readonly logger = new Logger(TripsService.name);

  constructor(
    private readonly tripsRepository: TripsRepository,
    private readonly otpsService: OtpsService,
  ) {}

  async getAllTrips(): Promise<Trip[]> {
    return this.tripsRepository.findAll();
  }

  async getTripById(id: number): Promise<Trip> {
    const trip = await this.tripsRepository.findById(id);
    if (!trip) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.TRIPS.NOT_FOUND,
      });
    }
    return trip;
  }

  async getDriverTrips(driverId: number): Promise<Trip[]> {
    return this.tripsRepository.findByDriverId(driverId);
  }

  async createTrip(dto: CreateTripDto): Promise<Trip> {
    const trip = await this.tripsRepository.create(dto);
    this.logger.log(
      `[Driver Assignment] Driver ${dto.driver_id} assigned to Order ${dto.order_id} (Trip ID: ${trip.id})`,
    );
    return trip;
  }

  async startTrip(id: number): Promise<Trip> {
    const trip = await this.getTripById(id);
    if (trip.status !== 'assigned') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Trip cannot be started from its current status.',
      });
    }

    const started = await this.tripsRepository.startTrip(id);
    this.logger.log(`[Trip Lifecycle] Trip ${id} status changed to 'in_transit'`);
    return started;
  }

  async closeTrip(id: number, dto: CloseTripDto): Promise<Trip> {
    const trip = await this.getTripById(id);
    if (trip.status === 'completed') {
      throw new BadRequestException({
        code: ERROR_CODES.TRIP_ALREADY_COMPLETED,
        message: MESSAGES.TRIPS.ALREADY_COMPLETED,
      });
    }

    // Verify OTP via OtpsService
    await this.otpsService.verifyOtp({
      purpose: 'trip_close',
      otp_code: dto.otp,
      trip_id: id,
    });

    const completed = await this.tripsRepository.completeTrip(id);
    this.logger.log(`[Trip Lifecycle] Trip ${id} status changed to 'completed'`);
    return completed;
  }
}
