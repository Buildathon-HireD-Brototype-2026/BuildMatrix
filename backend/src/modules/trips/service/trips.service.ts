import { Injectable, NotFoundException, BadRequestException, ForbiddenException, Logger, Optional } from '@nestjs/common';
import { TripsRepository } from '../repository/trips.repository';
import { OtpsService } from '../../otps/service/otps.service';
import { WalletService } from '../../wallet/service/wallet.service';
import { Trip } from '../model/trips.model';
import { CreateTripDto, AssignDriverDto, StartTripDto, CloseTripDto } from '../validation/trips.dto';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';

@Injectable()
export class TripsService {
  private readonly logger = new Logger(TripsService.name);

  constructor(
    private readonly tripsRepository: TripsRepository,
    private readonly otpsService: OtpsService,
    @Optional() private readonly walletService?: WalletService,
  ) {}

  async getAllTrips(): Promise<Trip[]> {
    return this.tripsRepository.findAll();
  }

  async resolveDriverId(userIdOrDriverId: number): Promise<number | null> {
    return this.tripsRepository.resolveDriverId(userIdOrDriverId);
  }

  async getTripById(id: number | string, user?: any): Promise<Trip> {
    const trip = await this.tripsRepository.findById(id);
    if (!trip) {
      throw new NotFoundException({
        code: ERROR_CODES.NOT_FOUND,
        message: MESSAGES.TRIPS.NOT_FOUND,
      });
    }

    // DRV-202: Verify ownership on backend; knowing another trip's ID must not grant access
    if (user?.role === 'driver') {
      const driverId = await this.resolveDriverId(user.id);
      if (!trip.driver_id || Number(trip.driver_id) !== Number(driverId)) {
        throw new NotFoundException({
          code: ERROR_CODES.NOT_FOUND,
          message: MESSAGES.TRIPS.NOT_FOUND,
        });
      }
    }

    // Company/Partner ownership check
    if (user?.role === 'partner' && user?.company_id) {
      if (trip.company_id && Number(trip.company_id) !== Number(user.company_id)) {
        throw new NotFoundException({
          code: ERROR_CODES.NOT_FOUND,
          message: MESSAGES.TRIPS.NOT_FOUND,
        });
      }
    }

    return trip;
  }

  async getDriverTrips(driverOrUserId: number): Promise<Trip[]> {
    const driverId = await this.resolveDriverId(driverOrUserId);
    if (!driverId) {
      return [];
    }
    return this.tripsRepository.findByDriverId(driverId);
  }

  async getCompanyTrips(companyId: number): Promise<Trip[]> {
    return this.tripsRepository.findByCompanyId(companyId);
  }

  async createTrip(dto: CreateTripDto): Promise<Trip> {
    const trip = await this.tripsRepository.create(dto);
    if (dto.driver_id) {
      this.logger.log(
        `[Driver Assignment] Driver ${dto.driver_id} assigned to Order ${dto.order_id} (Trip ID: ${trip.id})`,
      );
    } else {
      this.logger.log(
        `[Trip Created] Unassigned Trip ${trip.id} created for Order ${dto.order_id}`,
      );
    }
    return trip;
  }

  async assignDriver(id: number | string, dto: AssignDriverDto): Promise<Trip> {
    const trip = await this.getTripById(id);
    if (trip.status === 'completed' || trip.status === 'cancelled') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: `Cannot assign driver to trip in '${trip.status}' status.`,
      });
    }

    const updated = await this.tripsRepository.assignDriver(trip.id, dto.driver_id, dto.notes);
    this.logger.log(
      `[Driver Assignment] Driver ${dto.driver_id} assigned/reassigned to Trip ${trip.id}`,
    );
    return updated!;
  }

  async startTrip(id: number | string, dto?: StartTripDto, user?: any): Promise<Trip> {
    const trip = await this.getTripById(id, user);

    // DRV-203: Check driver assignment
    if (user?.role === 'driver') {
      const driverId = await this.resolveDriverId(user.id);
      if (!trip.driver_id || Number(trip.driver_id) !== Number(driverId)) {
        throw new ForbiddenException({
          code: ERROR_CODES.FORBIDDEN,
          message: 'You are not assigned to this trip.',
        });
      }
    }

    if (trip.status === 'unassigned') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Trip cannot be started without an assigned driver.',
      });
    }
    if (trip.status === 'ongoing') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Trip is already ongoing.',
      });
    }
    if (trip.status === 'completed' || trip.status === 'cancelled') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: `Cannot start a trip that is already ${trip.status}.`,
      });
    }
    if (trip.status !== 'assigned') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Trip cannot be started from its current status.',
      });
    }

    const started = await this.tripsRepository.startTrip(trip.id, dto?.start_selfie_url);
    this.logger.log(`[Trip Lifecycle] Trip ${trip.id} status changed to 'ongoing' by driver ${trip.driver_id}`);
    return started!;
  }

  async closeTrip(id: number | string, dto: CloseTripDto): Promise<Trip> {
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
      trip_id: trip.id,
    });

    const completed = await this.tripsRepository.completeTrip(trip.id, dto.closure_selfie_url);
    this.logger.log(`[Trip Lifecycle] Trip ${trip.id} status changed to 'completed' with OTP verification`);

    // Credit driver's wallet with their designated share
    if (this.walletService && completed?.driver_id) {
      try {
        const driverShare = completed.driver_share_amount != null
          ? Number(completed.driver_share_amount)
          : Math.round(((Number(completed.trip_amount) || 0) * (Number(completed.driver_share_percent) || 30)) / 100 * 100) / 100;

        if (driverShare > 0) {
          await this.walletService.creditWallet({
            driver_id: completed.driver_id,
            amount: driverShare,
            trip_id: completed.id,
            description: `Trip earnings for #${completed.trip_number || completed.id} (${completed.driver_share_percent || 30}% driver share)`,
          });
          this.logger.log(`[Trip Payout] Credited ₹${driverShare} to Driver ${completed.driver_id} for Trip ${completed.id}`);
        }
      } catch (err: any) {
        this.logger.error(`[Trip Payout Error] Failed to credit wallet for Trip ${completed.id}: ${err.message}`, err.stack);
      }
    }

    return completed!;
  }

  async cancelTrip(id: number | string, reason?: string): Promise<Trip> {
    const trip = await this.getTripById(id);
    if (trip.status === 'completed') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Completed trips cannot be cancelled.',
      });
    }

    const cancelled = await this.tripsRepository.cancelTrip(trip.id, reason);
    this.logger.log(`[Trip Lifecycle] Trip ${trip.id} status changed to 'cancelled'`);
    return cancelled!;
  }
}
