import { Injectable, NotFoundException, BadRequestException, ForbiddenException, Logger, Optional } from '@nestjs/common';
import { TripsRepository } from '../repository/trips.repository';
import { OtpsService } from '../../otps/service/otps.service';
import { PayrollRepository } from '../../payroll/repository/payroll.repository';
import { WalletService } from '../../wallet/service/wallet.service';
import { R2StorageService } from '../../../shared/storage/r2-storage.service';
import { AuditService } from '../../../shared/audit/audit.service';
import { Trip } from '../model/trips.model';
import { CreateTripDto, AssignDriverDto, UpdateTripAmountDto, UpdateTripEtaDto, StartTripDto, CloseTripDto } from '../validation/trips.dto';
import { MESSAGES, ERROR_CODES } from '../../../shared/constants/messages';
import { PoolClient } from 'pg';
import { pool } from '../../../shared/database/pool';
import { OtpUtil } from '../../../shared/utils/otp.util';

@Injectable()
export class TripsService {
  private readonly logger = new Logger(TripsService.name);

  constructor(
    private readonly tripsRepository: TripsRepository,
    private readonly otpsService: OtpsService,
    @Optional() private readonly walletService?: WalletService,
    @Optional() private readonly r2StorageService?: R2StorageService,
    @Optional() private readonly payrollRepository?: PayrollRepository,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  async ensureClosingOtp(trip: Trip | null): Promise<Trip | null> {
    if (!trip) return trip;
    if (!trip.closing_otp && trip.status !== 'closed' && trip.status !== 'completed' && trip.status !== 'cancelled') {
      const code = OtpUtil.generateNumericOtp(6);
      trip.closing_otp = code;
      try {
        await pool.query('UPDATE trips SET closing_otp = $1 WHERE id = $2', [code, trip.id]);
        await pool.query(
          `INSERT INTO otps (trip_id, otp_code, purpose, status, attempts, expires_at)
           VALUES ($1, $2, 'trip_close', 'pending', 0, NOW() + INTERVAL '7 days')`,
          [trip.id, code],
        );
      } catch (err: any) {
        this.logger.warn(`Failed to persist generated closing_otp for trip ${trip.id}: ${err.message}`);
      }
    }
    return trip;
  }

  sanitizeTripForUser(trip: Trip | null, user?: any): Trip | null {
    if (!trip) return null;
    if (user?.role === 'driver') {
      const clone: any = { ...trip };
      // Driver must NEVER see the closing_otp
      delete clone.closing_otp;
      // Driver must NEVER see gross trip_amount or commission split percentages in ANY status
      delete clone.trip_amount;
      delete clone.driver_share_percent;
      delete clone.platform_share_percent;
      delete clone.platform_share_amount;
      delete clone.company_share_percent;
      delete clone.company_share_amount;
      delete clone.company_rate_percent;

      // Payout amount is hidden until the trip is officially closed / completed
      if (clone.status !== 'closed' && clone.status !== 'completed') {
        delete clone.driver_share_amount;
      }
      return clone as Trip;
    }

    if (user?.role === 'partner') {
      const clone: any = { ...trip };
      // Company partner must NEVER see driver personal contact details or license details
      delete clone.driver_phone;
      delete clone.driver_license_number;
      delete clone.driver_license_expiry;
      delete clone.driver_address;
      delete clone.driver_snapshot;
      return clone as Trip;
    }

    return trip;
  }

  private async enrichTripUrls(trip: Trip | null): Promise<Trip | null> {
    if (!trip || !this.r2StorageService) return trip;
    if (trip.start_selfie_url) {
      trip.start_selfie_url = await this.r2StorageService.getPresignedViewUrl(trip.start_selfie_url);
    }
    if (trip.closure_selfie_url) {
      trip.closure_selfie_url = await this.r2StorageService.getPresignedViewUrl(trip.closure_selfie_url);
    }
    if (trip.expenses && trip.expenses.length > 0) {
      for (const exp of trip.expenses) {
        if (exp.receipt_url) {
          exp.receipt_url = await this.r2StorageService.getPresignedViewUrl(exp.receipt_url);
        }
      }
    }
    return trip;
  }

  async getAllTrips(status?: string): Promise<Trip[]> {
    const trips = await this.tripsRepository.findAll(status);
    return Promise.all(trips.map((t) => this.enrichTripUrls(t) as Promise<Trip>));
  }

  async resolveDriverId(userIdOrDriverId: number): Promise<number | null> {
    return this.tripsRepository.resolveDriverId(userIdOrDriverId);
  }

  async getTripById(id: number | string, user?: any): Promise<Trip> {
    if (user?.role === 'partner') {
      this.requireCompanyId(user.company_id);
    }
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
    if (user?.role === 'partner') {
      if (!trip.company_id || Number(trip.company_id) !== Number(user.company_id)) {
        throw new NotFoundException({
          code: ERROR_CODES.NOT_FOUND,
          message: MESSAGES.TRIPS.NOT_FOUND,
        });
      }
    }

    await this.ensureClosingOtp(trip);
    const enriched = await this.enrichTripUrls(trip);
    return this.sanitizeTripForUser(enriched, user)!;
  }

  async getDriverTrips(driverOrUserId: number): Promise<Trip[]> {
    const driverId = await this.resolveDriverId(driverOrUserId);
    if (!driverId) {
      return [];
    }
    const list = await this.tripsRepository.findByDriverId(driverId);
    const enrichedList = await Promise.all(list.map((t) => this.enrichTripUrls(t) as Promise<Trip>));
    return enrichedList.map((t) => this.sanitizeTripForUser(t, { role: 'driver' })!);
  }

  async getCompanyTrips(companyId: number): Promise<Trip[]> {
    const list = await this.tripsRepository.findByCompanyId(this.requireCompanyId(companyId));
    await Promise.all(list.map((t) => this.ensureClosingOtp(t)));
    const enrichedList = await Promise.all(list.map((t) => this.enrichTripUrls(t) as Promise<Trip>));
    return enrichedList.map((t) => this.sanitizeTripForUser(t, { role: 'partner', company_id: companyId })!);
  }

  private requireCompanyId(companyId: unknown): number {
    const id = Number(companyId);
    if ((typeof companyId !== 'number' && typeof companyId !== 'string') || !Number.isSafeInteger(id) || id <= 0) {
      throw new ForbiddenException({
        code: ERROR_CODES.FORBIDDEN,
        message: 'A company account is required to access trips.',
      });
    }
    return id;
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

  async assignDriver(id: number | string, dto: AssignDriverDto, user?: any): Promise<Trip> {
    const trip = await this.getTripById(id);
    if (trip.status === 'closed' || trip.status === 'completed' || trip.status === 'cancelled') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: `Cannot assign driver to trip in '${trip.status}' status.`,
      });
    }

    if (trip.status === 'ongoing') {
      if (!dto.allow_ongoing_reassignment) {
        throw new BadRequestException({
          code: ERROR_CODES.TRIP_ALREADY_STARTED,
          message: MESSAGES.TRIPS.CANNOT_REASSIGN_ONGOING,
        });
      }
      if (!dto.reassignment_reason && !dto.notes) {
        throw new BadRequestException({
          code: ERROR_CODES.BAD_REQUEST,
          message: 'A documented reason or notes is required for emergency mid-trip driver reassignment.',
        });
      }
      this.logger.warn(
        `[Emergency Driver Reassignment] Trip ${trip.id} driver reassigned to Driver ${dto.driver_id} while in 'ongoing' status. Reason: ${dto.reassignment_reason || dto.notes}`,
      );
    }

    if (trip.driver_id && Number(trip.driver_id) === Number(dto.driver_id)) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Driver is already assigned to this trip.',
      });
    }

    const updated = await this.tripsRepository.assignDriver(
      trip.id,
      dto.driver_id,
      dto.notes || dto.reassignment_reason,
    );
    this.logger.log(
      `[Driver Assignment] Driver ${dto.driver_id} assigned/reassigned to Trip ${trip.id}`,
    );

    const isReassignment = !!trip.driver_id;
    const action = isReassignment ? 'DRIVER_REASSIGNED' : 'DRIVER_ASSIGNED';

    if (this.auditService) {
      const prevDriverId = trip.driver_id ? Number(trip.driver_id) : null;
      const prevDriverName = trip.driver_name || null;
      const newDriverId = Number(dto.driver_id);
      const newDriverName = updated?.driver_name || null;

      await this.auditService.log({
        userId: user?.id || user?.sub || null,
        action,
        entityType: 'trip',
        entityId: Number(trip.id),
        previousValue: {
          driver_id: prevDriverId,
          ...(prevDriverName ? { driver_name: prevDriverName } : {}),
        },
        newValue: {
          driver_id: newDriverId,
          ...(newDriverName ? { driver_name: newDriverName } : {}),
        },
        metadata: {
          trip_number: trip.trip_number,
          ...(newDriverName ? { driver_name: newDriverName } : {}),
          ...(prevDriverName ? { previous_driver_name: prevDriverName } : {}),
          reassignment_reason: dto.reassignment_reason || null,
          notes: dto.notes || null,
          trip_status: trip.status,
        },
      });
    }

    return updated!;
  }

  async updateTripAmount(id: number | string, dto: UpdateTripAmountDto, user?: any): Promise<Trip> {
    const trip = await this.getTripById(id, user);

    // Once the trip is closed / completed, finalized trip amount must remain unchanged
    if (trip.status === 'closed' || trip.status === 'completed') {
      throw new BadRequestException({
        code: ERROR_CODES.TRIP_ALREADY_COMPLETED,
        message: 'Cannot update trip amount. The trip has already been completed and finalized.',
      });
    }

    if (trip.status === 'cancelled') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Cannot update trip amount for a cancelled trip.',
      });
    }

    const rawAmount = dto.trip_amount != null ? dto.trip_amount : (dto as any).amount;
    const newAmount = Number(rawAmount);
    if (rawAmount == null || isNaN(newAmount) || newAmount < 0) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Trip amount must be a valid positive number.',
      });
    }

    const updated = await this.tripsRepository.updateTripAmount(trip.id, newAmount, dto.notes);
    this.logger.log(
      `[Trip Amount Update] Trip ${trip.id} fare updated from ₹${trip.trip_amount} to ₹${newAmount}`,
    );

    if (this.auditService) {
      await this.auditService.log({
        userId: user?.id || user?.sub || null,
        action: 'TRIP_AMOUNT_UPDATED',
        entityType: 'trip',
        entityId: Number(trip.id),
        previousValue: { trip_amount: Number(trip.trip_amount) },
        newValue: { trip_amount: newAmount },
        metadata: {
          trip_number: trip.trip_number,
          notes: dto.notes || null,
        },
      });
    }

    const enriched = await this.enrichTripUrls(updated);
    return this.sanitizeTripForUser(enriched, user)!;
  }

  async updateTripEta(id: number | string, dto: UpdateTripEtaDto, user?: any): Promise<Trip> {
    const trip = await this.getTripById(id, user);

    if (trip.status === 'closed' || trip.status === 'completed') {
      throw new BadRequestException({
        code: ERROR_CODES.TRIP_ALREADY_COMPLETED,
        message: 'Cannot update ETA for a completed/closed trip.',
      });
    }

    if (trip.status === 'cancelled') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Cannot update ETA for a cancelled trip.',
      });
    }

    const hasEta = dto.eta != null && String(dto.eta).trim().length > 0;
    const hasDuration = dto.estimated_duration_minutes != null && !isNaN(Number(dto.estimated_duration_minutes));

    if (!hasEta && !hasDuration) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'At least one of ETA (ISO timestamp) or estimated duration in minutes must be provided.',
      });
    }

    let parsedEta: Date | null = null;
    if (hasEta) {
      parsedEta = new Date(dto.eta!);
      if (isNaN(parsedEta.getTime())) {
        throw new BadRequestException({
          code: ERROR_CODES.BAD_REQUEST,
          message: 'Invalid ETA format. Must be a valid ISO 8601 date string.',
        });
      }
    }

    let parsedDuration: number | null = null;
    if (hasDuration) {
      parsedDuration = Number(dto.estimated_duration_minutes);
      if (parsedDuration < 1) {
        throw new BadRequestException({
          code: ERROR_CODES.BAD_REQUEST,
          message: 'Estimated duration in minutes must be at least 1.',
        });
      }
    }

    const updated = await this.tripsRepository.updateTripEta(
      trip.id,
      parsedEta,
      parsedDuration,
      dto.notes,
    );

    if (!updated) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Failed to update trip ETA.',
      });
    }

    this.logger.log(
      `[Trip ETA Override] Admin ${user?.id || user?.email || 'Unknown'} updated Trip #${trip.id} ETA to ${parsedEta ? parsedEta.toISOString() : 'unchanged'}, duration to ${parsedDuration != null ? `${parsedDuration}m` : 'unchanged'}`,
    );

    const enriched = await this.enrichTripUrls(updated);
    return this.sanitizeTripForUser(enriched, user)!;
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
    if (trip.status === 'closed' || trip.status === 'completed' || trip.status === 'cancelled') {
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

    const selfieUrl = dto?.start_selfie_url || trip.start_selfie_url;
    if (!selfieUrl) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Pre-trip selfie is required to start the trip.',
      });
    }

    const started = await this.tripsRepository.startTrip(trip.id, selfieUrl);
    this.logger.log(`[Trip Lifecycle] Trip ${trip.id} status changed to 'ongoing' by driver ${trip.driver_id}`);
    const enriched = await this.enrichTripUrls(started);
    return this.sanitizeTripForUser(enriched, user)!;
  }

  async uploadStartSelfie(id: number | string, selfieUrl: string, user?: any): Promise<Trip> {
    const trip = await this.getTripById(id, user);

    if (user?.role === 'driver') {
      const driverId = await this.resolveDriverId(user.id);
      if (!trip.driver_id || Number(trip.driver_id) !== Number(driverId)) {
        throw new ForbiddenException({
          code: ERROR_CODES.FORBIDDEN,
          message: 'You are not assigned to this trip.',
        });
      }
    }

    if (trip.status !== 'assigned') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Pre-trip selfie can only be uploaded for assigned trips prior to starting.',
      });
    }

    const updated = await this.tripsRepository.updateStartSelfie(trip.id, selfieUrl);
    this.logger.log(`[Trip Pre-Selfie] Driver ${trip.driver_id} uploaded pre-trip selfie for Trip ${trip.id}`);
    const enriched = await this.enrichTripUrls(updated);
    return this.sanitizeTripForUser(enriched, user)!;
  }

  async closeTrip(id: number | string, dto: CloseTripDto, user?: any): Promise<Trip> {
    const trip = await this.getTripById(id, user);
    if (trip.status === 'closed' || trip.status === 'completed') {
      throw new BadRequestException({
        code: ERROR_CODES.TRIP_ALREADY_COMPLETED,
        message: MESSAGES.TRIPS.ALREADY_COMPLETED,
      });
    }

    if (user?.role === 'driver') {
      const driverId = await this.resolveDriverId(user.id);
      if (!trip.driver_id || Number(trip.driver_id) !== Number(driverId)) {
        throw new ForbiddenException({
          code: ERROR_CODES.FORBIDDEN,
          message: 'You are not assigned to this trip.',
        });
      }
    }

    if (trip.status !== 'ongoing') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Only ongoing trips can be closed.',
      });
    }

    // Verify OTP via OtpsService (supports direct matching against trip.closing_otp)
    try {
      await this.otpsService.verifyOtp({
        purpose: 'trip_close',
        otp_code: dto.otp,
        trip_id: trip.id,
      });
    } catch (err: any) {
      if (trip.closing_otp && dto.otp === trip.closing_otp) {
        this.logger.log(`[Trip Close] Direct closing_otp matched for Trip ${trip.id}`);
      } else {
        // Enforce strict verification mode: bypass code 123456 is ONLY permitted when NODE_ENV !== 'production'
        // and allow_otp_bypass is explicitly enabled in system_settings or environment variables.
        const isNonProd = process.env.NODE_ENV !== 'production';
        let isBypassAllowed = process.env.ALLOW_OTP_BYPASS === 'true';

        if (!isBypassAllowed && isNonProd) {
          try {
            const bypassRes = await pool.query(
              "SELECT value FROM system_settings WHERE key = 'allow_otp_bypass' LIMIT 1",
            );
            if (bypassRes.rows?.[0]?.value?.toLowerCase() === 'true') {
              isBypassAllowed = true;
            }
          } catch {
            // DB lookup failed; fall back to strict rejection
          }
        }

        if (isNonProd && isBypassAllowed && dto.otp === '123456') {
          this.logger.warn(
            `[Trip Close Security] Bypass OTP 123456 accepted for Trip ${trip.id} (allow_otp_bypass enabled in non-production)`,
          );
        } else {
          throw err;
        }
      }
    }

    // Validate required expenses (PRD Section 5.3 D-08, D-09 & Technical Guidelines Section 9)
    let hasLoggedExpenses = Array.isArray(trip.expenses) && trip.expenses.length > 0;
    if (!hasLoggedExpenses) {
      try {
        const expenseCountRes = await pool.query(
          'SELECT COUNT(*)::int AS count FROM trip_expenses WHERE trip_id = $1',
          [trip.id],
        );
        hasLoggedExpenses = (parseInt(expenseCountRes.rows?.[0]?.count, 10) || 0) > 0;
      } catch (err: any) {
        this.logger.warn(`Could not verify trip_expenses count for Trip ${trip.id}: ${err.message}`);
      }
    }

    if (!hasLoggedExpenses && !dto.expenses_confirmed) {
      throw new BadRequestException({
        code: ERROR_CODES.EXPENSES_REQUIRED_BEFORE_CLOSE,
        message: MESSAGES.TRIPS.EXPENSES_REQUIRED_BEFORE_CLOSE,
      });
    }

    // Resolve applicable company rate at trip closure
    const companyId = trip.company_id || (trip.company_snapshot as any)?.company_id;
    let appliedDriverRate = trip.driver_share_percent != null ? Number(trip.driver_share_percent) : 30.00;
    let appliedPlatformRate = (trip.platform_share_percent ?? trip.company_share_percent) != null
      ? Number(trip.platform_share_percent ?? trip.company_share_percent)
      : 70.00;
    let appliedCompanyRate = appliedPlatformRate;

    if (companyId) {
      try {
        const compRes = await pool.query(
          'SELECT * FROM companies WHERE id = $1',
          [companyId],
        );
        if (compRes.rows && compRes.rows[0]) {
          const compRow = compRes.rows[0];
          if (compRow.driver_share_percent != null) {
            appliedDriverRate = Number(compRow.driver_share_percent);
            const pRate = compRow.platform_share_percent ?? compRow.company_share_percent;
            appliedPlatformRate = pRate != null ? Number(pRate) : (100 - appliedDriverRate);
            appliedCompanyRate = appliedPlatformRate;
          }
        }
      } catch (err: any) {
        this.logger.warn(`Could not fetch current company rate for Company ${companyId}: ${err.message}`);
      }
    }

const tripFare = Number(trip.trip_amount) || Number((trip.company_snapshot as any)?.total_trip_amount) || 0;
    const driverShareAmount = Math.round((tripFare * appliedDriverRate + Number.EPSILON) * 100) / 10000;
    const platformShareAmount = Math.round((tripFare - driverShareAmount + Number.EPSILON) * 100) / 100;
    const companyShareAmount = platformShareAmount;

    const sharesPayload = {
      driver_share_percent: appliedDriverRate,
      platform_share_percent: appliedPlatformRate,
      company_share_percent: appliedCompanyRate,
      driver_share_amount: driverShareAmount,
      platform_share_amount: platformShareAmount,
      company_share_amount: companyShareAmount,
    };

    let completed: Trip;
    const client: PoolClient | null = typeof pool.connect === 'function' ? await pool.connect() : null;

    try {
      if (client) {
        await client.query('BEGIN');

        // 1. Lock trip row to prevent concurrent closure race conditions
        const tripRes = await client.query('SELECT * FROM trips WHERE id = $1 FOR UPDATE', [trip.id]);
        const currentTrip = tripRes.rows?.[0];
        if (currentTrip && (currentTrip.status === 'completed' || currentTrip.status === 'closed')) {
          throw new BadRequestException({
            code: ERROR_CODES.TRIP_ALREADY_COMPLETED,
            message: MESSAGES.TRIPS.ALREADY_COMPLETED,
          });
        }
      }

      // 2. Mark trip completed with shares
      const updated = this.tripsRepository.completeTripWithClient && client
        ? await this.tripsRepository.completeTripWithClient(client, trip.id, dto.closure_selfie_url, sharesPayload)
        : await this.tripsRepository.completeTrip(trip.id, dto.closure_selfie_url, sharesPayload, client || undefined);

      completed = { ...trip, ...(updated || {}) };
      if (trip.driver_id && !completed.driver_id) {
        completed.driver_id = trip.driver_id;
      }
      if (trip.company_id && !completed.company_id) {
        completed.company_id = trip.company_id;
      }
      completed.status = 'closed';
      completed.driver_share_percent = appliedDriverRate;
      completed.platform_share_percent = appliedPlatformRate;
      completed.company_share_percent = appliedCompanyRate;
      completed.driver_share_amount = driverShareAmount;
      completed.platform_share_amount = platformShareAmount;
      completed.company_share_amount = companyShareAmount;

      // 3. Persist payroll record
      if (this.payrollRepository && completed?.driver_id && companyId) {
        const payrollData = {
          trip_id: Number(completed.id),
          driver_id: Number(completed.driver_id),
          company_id: Number(companyId),
          trip_amount: tripFare,
          applied_rate: appliedDriverRate,
          driver_amount: driverShareAmount,
          platform_amount: platformShareAmount,
          company_amount: companyShareAmount,
          total_amount: tripFare,
          payment_status: 'pending' as const,
          payout_status: 'credited' as const,
        };

        if (this.payrollRepository.createRecordWithClient && client) {
          await this.payrollRepository.createRecordWithClient(client, payrollData);
        } else {
          await this.payrollRepository.createRecord(payrollData, client || undefined);
        }
        this.logger.log(`[Trip Payroll] Saved payroll record for Trip ${completed.id} (Driver: ₹${driverShareAmount}, Rate: ${appliedDriverRate}%, Platform: ₹${platformShareAmount})`);
      }

      // 4. Credit driver's wallet with their designated share
      if (this.walletService && completed?.driver_id) {
        const driverIdNum = Number(completed.driver_id);
        const tripIdNum = Number(completed.id);
        const payoutAmount = Number(driverShareAmount);

        if (payoutAmount > 0 && !isNaN(driverIdNum) && !isNaN(tripIdNum)) {
          const creditData = {
            driver_id: driverIdNum,
            amount: payoutAmount,
            trip_id: tripIdNum,
            description: `Trip payout for #${completed.trip_number || completed.id}`,
          };

          if (this.walletService.creditWalletWithClient && client) {
            await this.walletService.creditWalletWithClient(client, creditData);
          } else {
            await this.walletService.creditWallet(creditData, client || undefined);
          }
          this.logger.log(`[Trip Payout] Credited ₹${payoutAmount} to Driver ${driverIdNum} for Trip ${tripIdNum}`);
        }
      }

      if (client) {
        await client.query('COMMIT');
      }
    } catch (error: any) {
      if (client) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackErr: any) {
          this.logger.error(`[Trip Close] Failed to rollback transaction: ${rollbackErr.message}`);
        }
      }
      this.logger.error(`[Trip Close Error] Transaction failed and rolled back for Trip ${trip.id}: ${error.message}`, error.stack);
      throw error;
    } finally {
      if (client) {
        client.release();
      }
    }

    this.logger.log(`[Trip Lifecycle] Trip ${trip.id} status changed to 'closed' with OTP verification`);

    if (this.auditService && completed?.driver_id) {
      const payoutDriverName = completed.driver_name || trip.driver_name || null;
      await this.auditService.log({
        userId: user?.id || user?.sub || null,
        action: 'WALLET_TRIP_PAYOUT',
        entityType: 'wallet',
        entityId: Number(completed.driver_id),
        previousValue: null,
        newValue: {
          amount: Number(driverShareAmount),
          rate: appliedDriverRate,
          platform_share: Number(platformShareAmount),
          driver_id: Number(completed.driver_id),
          ...(payoutDriverName ? { driver_name: payoutDriverName } : {}),
        },
        metadata: {
          trip_id: Number(completed.id),
          trip_number: completed.trip_number,
          driver_id: Number(completed.driver_id),
          ...(payoutDriverName ? { driver_name: payoutDriverName } : {}),
        },
      });
    }

    const enriched = await this.enrichTripUrls(completed);
    return this.sanitizeTripForUser(enriched, user)!;
  }

  async addTripExpense(
    id: number | string,
    dto: { expense_type: string; amount: number; description?: string; receipt_url?: string },
    user?: any,
  ): Promise<Trip> {
    const trip = await this.getTripById(id, user);

    if (user?.role === 'driver') {
      const driverId = await this.resolveDriverId(user.id);
      if (!trip.driver_id || Number(trip.driver_id) !== Number(driverId)) {
        throw new ForbiddenException({
          code: ERROR_CODES.FORBIDDEN,
          message: 'You are not assigned to this trip.',
        });
      }
    }

    if (trip.status !== 'ongoing') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Trip expenses can only be logged for ongoing trips after starting transit.',
      });
    }

    if (!dto.amount || Number(dto.amount) <= 0) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Expense amount must be greater than zero.',
      });
    }

    if (!dto.expense_type) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Expense category is required (toll, parking, fuel, or other).',
      });
    }

    if (!dto.receipt_url || !String(dto.receipt_url).trim()) {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'A bill or receipt document proof is required for expense reimbursement.',
      });
    }

    await this.tripsRepository.addExpense({
      trip_id: trip.id,
      expense_type: dto.expense_type,
      amount: dto.amount,
      description: dto.description || null,
      receipt_url: dto.receipt_url.trim(),
    });

    this.logger.log(`[Trip Expense] Logged ₹${dto.amount} (${dto.expense_type}) for Trip ${trip.id}`);
    return this.getTripById(trip.id, user);
  }

  async cancelTrip(id: number | string, reason?: string, user?: any): Promise<Trip> {
    const trip = await this.getTripById(id);
    if (trip.status === 'closed' || trip.status === 'completed') {
      throw new BadRequestException({
        code: ERROR_CODES.BAD_REQUEST,
        message: 'Completed trips cannot be cancelled.',
      });
    }

    const cancelled = await this.tripsRepository.cancelTrip(trip.id, reason);
    this.logger.log(`[Trip Lifecycle] Trip ${trip.id} status changed to 'cancelled'`);

    if (this.auditService) {
      await this.auditService.log({
        userId: user?.id || user?.sub || null,
        action: 'TRIP_CANCELLED',
        entityType: 'trip',
        entityId: Number(trip.id),
        previousValue: { status: trip.status },
        newValue: { status: 'cancelled' },
        metadata: {
          trip_number: trip.trip_number,
          cancellation_reason: reason || null,
        },
      });
    }

    return cancelled!;
  }

  /**
   * COM-206: Trip report retrieval with ownership enforcement.
   * If trip is closed, returns full operational & delivery closure report.
   * If trip is not closed, returns pending status state.
   */
  async getTripReport(id: number | string, user?: any) {
    const trip = await this.getTripById(id, user);
    const isClosed = trip.status === 'closed' || trip.status === 'completed';

    if (!isClosed) {
      return {
        trip_id: trip.id,
        trip_number: trip.trip_number || `TRP-${trip.id}`,
        status: trip.status,
        is_closed: false,
        message: 'Trip report is available after closure.',
        report: null,
      };
    }

    let actualDurationMinutes: number | null = null;
    if (trip.start_time && trip.end_time) {
      const startMs = new Date(trip.start_time).getTime();
      const endMs = new Date(trip.end_time).getTime();
      if (!isNaN(startMs) && !isNaN(endMs) && endMs >= startMs) {
        actualDurationMinutes = Math.round((endMs - startMs) / 60000);
      }
    }

    const expenses = trip.expenses || [];
    const totalExpenses = expenses.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);

    return {
      trip_id: trip.id,
      trip_number: trip.trip_number || `TRP-${trip.id}`,
      order_id: trip.order_id,
      order_number: trip.order_number,
      company_id: trip.company_id,
      company_name: trip.company_name,
      status: trip.status,
      is_closed: true,
      completed_at: trip.end_time,
      driver: {
        id: trip.driver_id,
        name: trip.driver_name || 'Assigned Driver',
        ...(user?.role === 'partner' || user?.company_id
          ? {}
          : {
              phone: trip.driver_phone,
              license_number: trip.driver_license_number,
            }),
      },
      route: {
        pickup_location: trip.pickup_location,
        drop_location: trip.drop_location,
        estimated_distance_km: trip.estimated_distance_km,
      },
      timings: {
        scheduled_at: trip.scheduled_at,
        start_time: trip.start_time,
        end_time: trip.end_time,
        actual_duration_minutes: actualDurationMinutes,
      },
      financials: user?.role === 'driver' ? {
        driver_share_amount: trip.driver_share_amount != null
          ? Number(trip.driver_share_amount)
          : Math.round(((Number(trip.trip_amount) || 0) * (Number(trip.driver_share_percent) || 30) + Number.EPSILON) * 100) / 10000,
        total_expenses: totalExpenses,
        expenses,
      } : {
        agreed_fare: Number(trip.trip_amount || 0),
        driver_share_percent: Number(trip.driver_share_percent || 30),
        driver_share_amount: trip.driver_share_amount != null
          ? Number(trip.driver_share_amount)
          : Math.round(((Number(trip.trip_amount) || 0) * (Number(trip.driver_share_percent) || 30) + Number.EPSILON) * 100) / 10000,
        platform_share_percent: Number(trip.platform_share_percent ?? trip.company_share_percent ?? 70),
        platform_share_amount: (trip.platform_share_amount ?? trip.company_share_amount) != null
          ? Number(trip.platform_share_amount ?? trip.company_share_amount)
          : Math.round(((Number(trip.trip_amount) || 0) * (Number(trip.platform_share_percent ?? trip.company_share_percent ?? 70)) + Number.EPSILON) * 100) / 10000,
        company_share_percent: Number(trip.platform_share_percent ?? trip.company_share_percent ?? 70),
        company_share_amount: (trip.platform_share_amount ?? trip.company_share_amount) != null
          ? Number(trip.platform_share_amount ?? trip.company_share_amount)
          : Math.round(((Number(trip.trip_amount) || 0) * (Number(trip.platform_share_percent ?? trip.company_share_percent ?? 70)) + Number.EPSILON) * 100) / 10000,
        total_expenses: totalExpenses,
        expenses,
      },
      verification: {
        start_selfie_url: trip.start_selfie_url,
        closure_selfie_url: trip.closure_selfie_url,
        delivery_confirmed: true,
      },
      notes: trip.notes,
    };
  }
}

