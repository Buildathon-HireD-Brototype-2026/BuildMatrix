import { NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { TripsService } from './trips.service';
import { TripsRepository } from '../repository/trips.repository';
import { OtpsService } from '../../otps/service/otps.service';
import { PayrollRepository } from '../../payroll/repository/payroll.repository';
import { WalletService } from '../../wallet/service/wallet.service';
import { Trip } from '../model/trips.model';

import { pool } from '../../../shared/database/pool';

const mockClient = {
  query: jest.fn(),
  release: jest.fn(),
};

jest.mock('../../../shared/database/pool', () => ({
  pool: {
    query: jest.fn().mockResolvedValue({ rows: [] }),
    connect: jest.fn(),
  },
}));

describe('TripsService (Dynamic Assignment & Lifecycle with Selfies + OTP)', () => {
  let service: TripsService;
  let mockTripsRepo: Partial<TripsRepository>;
  let mockOtpsService: Partial<OtpsService>;
  let mockPayrollRepo: Partial<PayrollRepository>;
  let mockWalletService: Partial<WalletService>;

  const mockTrip: Trip = {
    id: 101,
    order_id: 1,
    driver_id: null,
    trip_amount: 3500,
    status: 'unassigned',
    start_selfie_url: null,
    closure_selfie_url: null,
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeEach(() => {
    mockClient.query.mockReset();
    mockClient.release.mockReset();
    mockClient.query.mockImplementation((text: string) => {
      if (typeof text === 'string' && text.includes('FOR UPDATE')) {
        return Promise.resolve({ rows: [{ id: 101, status: 'ongoing' }] });
      }
      return Promise.resolve({ rows: [] });
    });
    (pool.connect as jest.Mock).mockResolvedValue(mockClient);

    mockTripsRepo = {
      findAll: jest.fn().mockResolvedValue([mockTrip]),
      findById: jest.fn().mockImplementation((id: number) => {
        return Promise.resolve(id === 101 ? { ...mockTrip } : null);
      }),
      resolveDriverId: jest.fn().mockImplementation((id: number) => Promise.resolve(id)),
      findByDriverId: jest.fn().mockImplementation((driverId: number) => {
        return Promise.resolve([{ ...mockTrip, driver_id: driverId, status: 'assigned' }]);
      }),
      create: jest.fn().mockImplementation((data) => {
        return Promise.resolve({ ...mockTrip, ...data });
      }),
      assignDriver: jest.fn().mockImplementation((id: number, driverId: number, notes?: string) => {
        return Promise.resolve({
          ...mockTrip,
          id,
          driver_id: driverId,
          status: 'assigned',
          notes: notes || mockTrip.notes,
        });
      }),
      startTrip: jest.fn().mockImplementation((id: number, selfieUrl?: string) => {
        return Promise.resolve({
          ...mockTrip,
          id,
          status: 'ongoing',
          start_selfie_url: selfieUrl || null,
          start_time: new Date(),
        });
      }),
      updateStartSelfie: jest.fn().mockImplementation((id: number, selfieUrl: string) => {
        return Promise.resolve({
          ...mockTrip,
          id,
          start_selfie_url: selfieUrl,
        });
      }),
      completeTrip: jest.fn().mockImplementation((id: number, selfieUrl?: string) => {
        return Promise.resolve({
          ...mockTrip,
          id,
          status: 'closed',
          closure_selfie_url: selfieUrl || null,
          end_time: new Date(),
        });
      }),
      completeTripWithClient: jest.fn().mockImplementation((client: any, id: number, selfieUrl?: string, shares?: any) => {
        return Promise.resolve({
          ...mockTrip,
          id,
          status: 'closed',
          closure_selfie_url: selfieUrl || null,
          end_time: new Date(),
          ...(shares || {}),
        });
      }),
      addExpense: jest.fn().mockResolvedValue(undefined),
      updateTripAmount: jest.fn().mockImplementation((id: number, amount: number, notes?: string) => {
        return Promise.resolve({
          ...mockTrip,
          id,
          trip_amount: amount,
          driver_share_amount: Math.round(amount * 0.3 * 100) / 100,
          company_share_amount: Math.round(amount * 0.7 * 100) / 100,
          notes: notes || mockTrip.notes,
        });
      }),
      updateTripEta: jest.fn().mockImplementation((id: number, eta?: Date | string | null, durationMinutes?: number | null, notes?: string) => {
        return Promise.resolve({
          ...mockTrip,
          id,
          eta: eta ? new Date(eta) : mockTrip.eta,
          estimated_duration_minutes: durationMinutes != null ? durationMinutes : mockTrip.estimated_duration_minutes,
          notes: notes || mockTrip.notes,
        });
      }),
    };

    mockOtpsService = {
      verifyOtp: jest.fn().mockResolvedValue({
        id: 1,
        otp_code: '123456',
        purpose: 'trip_close',
        is_verified: true,
      } as any),
    };

    mockPayrollRepo = {
      createRecord: jest.fn().mockResolvedValue({ id: 1 } as any),
      createRecordWithClient: jest.fn().mockResolvedValue({ id: 1 } as any),
    };

    mockWalletService = {
      creditWallet: jest.fn().mockResolvedValue({ success: true } as any),
      creditWalletWithClient: jest.fn().mockResolvedValue({ success: true } as any),
    };

    service = new TripsService(
      mockTripsRepo as TripsRepository,
      mockOtpsService as OtpsService,
      mockWalletService as WalletService,
      undefined,
      mockPayrollRepo as PayrollRepository,
    );
  });

  describe('Dynamic Driver Assignment (Admin assigns / reassigns before trip starts)', () => {
    it('should assign a driver to an unassigned trip', async () => {
      const result = await service.assignDriver(101, { driver_id: 7, notes: 'Assigned to senior driver' });
      expect(result.driver_id).toBe(7);
      expect(result.status).toBe('assigned');
      expect(mockTripsRepo.assignDriver).toHaveBeenCalledWith(101, 7, 'Assigned to senior driver');
    });

    it('should allow reassigning a driver to another driver before trip starts', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'assigned',
      });

      const result = await service.assignDriver(101, { driver_id: 12, notes: 'Reassigned due to delay' });
      expect(result.driver_id).toBe(12);
      expect(mockTripsRepo.assignDriver).toHaveBeenCalledWith(101, 12, 'Reassigned due to delay');
    });

    it('should reject reassigning to the currently assigned driver', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'assigned',
      });

      await expect(service.assignDriver(101, { driver_id: 7 })).rejects.toThrow(BadRequestException);
    });

    it('should reject reassigning driver if trip has already started (status: ongoing) without explicit business rule support', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'ongoing',
      });

      await expect(
        service.assignDriver(101, { driver_id: 12, notes: 'Attempted mid-trip switch' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject ongoing driver reassignment if explicit business rule flag is passed but notes/reason is missing', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'ongoing',
      });

      await expect(
        service.assignDriver(101, { driver_id: 12, allow_ongoing_reassignment: true }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow emergency ongoing driver reassignment when explicitly supported by business rules with a documented reason', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'ongoing',
      });

      const result = await service.assignDriver(101, {
        driver_id: 12,
        allow_ongoing_reassignment: true,
        reassignment_reason: 'Vehicle breakdown en-route - emergency replacement driver dispatched',
      });

      expect(result.driver_id).toBe(12);
      expect(mockTripsRepo.assignDriver).toHaveBeenCalledWith(
        101,
        12,
        'Vehicle breakdown en-route - emergency replacement driver dispatched',
      );
    });

    it('should reject assigning driver if trip is already completed', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'completed',
      });

      await expect(service.assignDriver(101, { driver_id: 7 })).rejects.toThrow(BadRequestException);
    });

    it('should reject assigning driver if trip is cancelled', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'cancelled',
      });

      await expect(service.assignDriver(101, { driver_id: 7 })).rejects.toThrow(BadRequestException);
    });
  });

  describe('Edit Trip Amount (Admin updates before trip is closed/completed)', () => {
    it('should allow admin to update trip amount on unassigned trip', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'unassigned',
        trip_amount: 3500,
      });

      const result = await service.updateTripAmount(101, {
        trip_amount: 4200,
        notes: 'Fare increased for heavy cargo',
      });
      expect(result.trip_amount).toBe(4200);
      expect(mockTripsRepo.updateTripAmount).toHaveBeenCalledWith(101, 4200, 'Fare increased for heavy cargo');
    });

    it('should allow admin to update trip amount on assigned trip before start', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'assigned',
        driver_id: 7,
        trip_amount: 3500,
      });

      const result = await service.updateTripAmount(101, { trip_amount: 4000 });
      expect(result.trip_amount).toBe(4000);
      expect(mockTripsRepo.updateTripAmount).toHaveBeenCalledWith(101, 4000, undefined);
    });

    it('should allow admin to update trip amount while trip is ongoing (in-transit before completion)', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'ongoing',
        driver_id: 7,
        trip_amount: 3500,
      });

      const result = await service.updateTripAmount(101, {
        trip_amount: 4800,
        notes: 'Route detour agreed with client',
      });
      expect(result.trip_amount).toBe(4800);
      expect(mockTripsRepo.updateTripAmount).toHaveBeenCalledWith(101, 4800, 'Route detour agreed with client');
    });

    it('should reject updating trip amount once the trip is completed (closed)', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'completed',
        trip_amount: 3500,
      });

      await expect(service.updateTripAmount(101, { trip_amount: 5000 })).rejects.toThrow(BadRequestException);
    });

    it('should reject updating trip amount if trip is cancelled', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'cancelled',
        trip_amount: 3500,
      });

      await expect(service.updateTripAmount(101, { trip_amount: 5000 })).rejects.toThrow(BadRequestException);
    });

    it('should reject negative trip amount', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'assigned',
        trip_amount: 3500,
      });

      await expect(service.updateTripAmount(101, { trip_amount: -100 })).rejects.toThrow(BadRequestException);
    });
  });

  describe('Admin Manual ETA & Duration Manual Override (PRD B-04)', () => {
    it('should allow admin to override ETA and duration on an unassigned trip', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'unassigned',
      });

      const targetEta = '2026-10-26T16:30:00.000Z';
      const result = await service.updateTripEta(101, {
        eta: targetEta,
        estimated_duration_minutes: 55,
        notes: 'Adjusted for rainy conditions',
      });

      expect(mockTripsRepo.updateTripEta).toHaveBeenCalledWith(
        101,
        new Date(targetEta),
        55,
        'Adjusted for rainy conditions',
      );
      expect(result).toBeDefined();
    });

    it('should allow admin to override ETA and duration on an assigned trip before departure', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'assigned',
        driver_id: 7,
      });

      const targetEta = '2026-10-26T18:00:00.000Z';
      const result = await service.updateTripEta(101, {
        eta: targetEta,
        estimated_duration_minutes: 40,
      });

      expect(mockTripsRepo.updateTripEta).toHaveBeenCalledWith(
        101,
        new Date(targetEta),
        40,
        undefined,
      );
      expect(result).toBeDefined();
    });

    it('should allow admin to override ETA while trip is ongoing (mid-transit)', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'ongoing',
        driver_id: 7,
      });

      const targetEta = '2026-10-26T20:15:00.000Z';
      const result = await service.updateTripEta(101, {
        eta: targetEta,
        estimated_duration_minutes: 90,
        notes: 'Heavy traffic congestion on NH-66 bypass',
      });

      expect(mockTripsRepo.updateTripEta).toHaveBeenCalledWith(
        101,
        new Date(targetEta),
        90,
        'Heavy traffic congestion on NH-66 bypass',
      );
      expect(result).toBeDefined();
    });

    it('should allow updating only ETA without changing duration', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'ongoing',
      });

      const targetEta = '2026-10-26T19:00:00.000Z';
      await service.updateTripEta(101, { eta: targetEta });

      expect(mockTripsRepo.updateTripEta).toHaveBeenCalledWith(
        101,
        new Date(targetEta),
        null,
        undefined,
      );
    });

    it('should allow updating only duration without changing ETA', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'assigned',
      });

      await service.updateTripEta(101, { estimated_duration_minutes: 35 });

      expect(mockTripsRepo.updateTripEta).toHaveBeenCalledWith(
        101,
        null,
        35,
        undefined,
      );
    });

    it('should reject updating ETA once the trip is completed (closed)', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'completed',
      });

      await expect(
        service.updateTripEta(101, { eta: '2026-10-26T20:00:00.000Z', estimated_duration_minutes: 60 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject updating ETA if the trip is cancelled', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'cancelled',
      });

      await expect(
        service.updateTripEta(101, { eta: '2026-10-26T20:00:00.000Z' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject when neither ETA nor duration is provided', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'ongoing',
      });

      await expect(service.updateTripEta(101, {})).rejects.toThrow(BadRequestException);
    });

    it('should reject invalid ETA date format', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'ongoing',
      });

      await expect(service.updateTripEta(101, { eta: 'invalid-date-format' })).rejects.toThrow(BadRequestException);
    });

    it('should reject duration less than 1 minute', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        status: 'ongoing',
      });

      await expect(service.updateTripEta(101, { estimated_duration_minutes: 0 })).rejects.toThrow(BadRequestException);
      await expect(service.updateTripEta(101, { estimated_duration_minutes: -15 })).rejects.toThrow(BadRequestException);
    });
  });

  describe('Driver view (no accept/reject required)', () => {
    it('should return trips assigned to driver directly without acceptance stage', async () => {
      const trips = await service.getDriverTrips(7);
      expect(trips).toHaveLength(1);
      expect(trips[0].driver_id).toBe(7);
      expect(trips[0].status).toBe('assigned');
    });
  });

  describe('Trip Start with Selfie', () => {
    it('should start trip with selfie and set status to ongoing', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'assigned',
      });

      const result = await service.startTrip(101, {
        start_selfie_url: 'https://storage.hired.com/selfies/start_101.jpg',
      });

      expect(result.status).toBe('ongoing');
      expect(result.start_selfie_url).toBe('https://storage.hired.com/selfies/start_101.jpg');
      expect(mockTripsRepo.startTrip).toHaveBeenCalledWith(
        101,
        'https://storage.hired.com/selfies/start_101.jpg',
      );
    });

    it('should fail starting unassigned trip', async () => {
      await expect(service.startTrip(101, {})).rejects.toThrow(BadRequestException);
    });

    it('should deny driver access to trip assigned to another driver (DRV-202)', async () => {
      jest.spyOn(mockTripsRepo, 'findById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 12,
        status: 'assigned',
      });

      await expect(
        service.getTripById(101, { id: 7, role: 'driver' })
      ).rejects.toThrow(NotFoundException);
    });

    it('should allow driver to access their own assigned trip (DRV-202)', async () => {
      jest.spyOn(mockTripsRepo, 'findById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'assigned',
      });

      const trip = await service.getTripById(101, { id: 7, role: 'driver' });
      expect(trip.id).toBe(101);
      expect(trip.driver_id).toBe(7);
    });

    it('should forbid starting a trip if requesting driver is not assigned to it (DRV-203)', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 12,
        status: 'assigned',
      });

      await expect(
        service.startTrip(101, {}, { id: 7, role: 'driver' })
      ).rejects.toThrow(ForbiddenException);
    });

    it('should reject starting an already ongoing trip (DRV-203)', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'ongoing',
      });

      await expect(
        service.startTrip(101, {}, { id: 7, role: 'driver' })
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject starting trip if pre-trip selfie is missing (DRV-203)', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'assigned',
        start_selfie_url: null,
      });

      await expect(
        service.startTrip(101, {}, { id: 7, role: 'driver' })
      ).rejects.toThrow(BadRequestException);
    });

    it('should upload pre-trip selfie for assigned trip (DRV-203)', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'assigned',
      });

      const result = await service.uploadStartSelfie(
        101,
        'https://storage.hired.com/selfies/start_101.jpg',
        { id: 7, role: 'driver' }
      );

      expect(result.start_selfie_url).toBe('https://storage.hired.com/selfies/start_101.jpg');
      expect(mockTripsRepo.updateStartSelfie).toHaveBeenCalledWith(
        101,
        'https://storage.hired.com/selfies/start_101.jpg'
      );
    });
  });

  describe('Trip Close with OTP & Selfie', () => {
    it('should verify OTP and complete trip with closure selfie', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'ongoing',
      });

      const result = await service.closeTrip(101, {
        otp: '654321',
        closure_selfie_url: 'https://storage.hired.com/selfies/close_101.jpg',
        expenses_confirmed: true,
      });

      expect(mockOtpsService.verifyOtp).toHaveBeenCalledWith({
        purpose: 'trip_close',
        otp_code: '654321',
        trip_id: 101,
      });
      expect(result.status).toBe('closed');
      expect(result.closure_selfie_url).toBe('https://storage.hired.com/selfies/close_101.jpg');
      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should execute completeTrip, payroll record creation, and wallet crediting atomically with client', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        company_id: 2,
        status: 'ongoing',
      });

      await service.closeTrip(101, {
        otp: '654321',
        closure_selfie_url: 'https://storage.hired.com/selfies/close_101.jpg',
        expenses_confirmed: true,
      });

      expect(pool.connect).toHaveBeenCalled();
      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('SELECT * FROM trips WHERE id = $1 FOR UPDATE', [101]);
      expect(mockTripsRepo.completeTripWithClient).toHaveBeenCalledWith(
        mockClient,
        101,
        'https://storage.hired.com/selfies/close_101.jpg',
        expect.any(Object),
      );
      expect(mockPayrollRepo.createRecordWithClient).toHaveBeenCalledWith(
        mockClient,
        expect.objectContaining({
          trip_id: 101,
          driver_id: 7,
          company_id: 2,
        }),
      );
      expect(mockWalletService.creditWalletWithClient).toHaveBeenCalledWith(
        mockClient,
        expect.objectContaining({
          driver_id: 7,
          trip_id: 101,
        }),
      );
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should rollback transaction, release client, and rethrow if wallet crediting fails', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        company_id: 2,
        status: 'ongoing',
      });

      (mockWalletService.creditWalletWithClient as jest.Mock).mockRejectedValueOnce(
        new Error('Wallet service down / insufficient funds'),
      );

      await expect(
        service.closeTrip(101, {
          otp: '654321',
          closure_selfie_url: 'https://storage.hired.com/selfies/close_101.jpg',
          expenses_confirmed: true,
        }),
      ).rejects.toThrow('Wallet service down / insufficient funds');

      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
      expect(mockClient.query).not.toHaveBeenCalledWith('COMMIT');
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should rollback transaction, release client, and rethrow if payroll record creation fails', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        company_id: 2,
        status: 'ongoing',
      });

      (mockPayrollRepo.createRecordWithClient as jest.Mock).mockRejectedValueOnce(
        new Error('Payroll database constraint error'),
      );

      await expect(
        service.closeTrip(101, {
          otp: '654321',
          closure_selfie_url: 'https://storage.hired.com/selfies/close_101.jpg',
          expenses_confirmed: true,
        }),
      ).rejects.toThrow('Payroll database constraint error');

      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
      expect(mockClient.query).not.toHaveBeenCalledWith('COMMIT');
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should reject trip closure and rollback if trip is already completed under FOR UPDATE row lock', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        company_id: 2,
        status: 'ongoing',
      });

      mockClient.query.mockImplementation((text: string) => {
        if (typeof text === 'string' && text.includes('FOR UPDATE')) {
          return Promise.resolve({ rows: [{ id: 101, status: 'completed' }] });
        }
        return Promise.resolve({ rows: [] });
      });

      await expect(
        service.closeTrip(101, {
          otp: '654321',
          closure_selfie_url: 'https://storage.hired.com/selfies/close_101.jpg',
          expenses_confirmed: true,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
      expect(mockClient.release).toHaveBeenCalled();
      expect(mockTripsRepo.completeTripWithClient).not.toHaveBeenCalled();
      expect(mockPayrollRepo.createRecordWithClient).not.toHaveBeenCalled();
      expect(mockWalletService.creditWalletWithClient).not.toHaveBeenCalled();
    });

    it('should reject invalid OTP when OTP does not match closing_otp and bypass is disabled', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'ongoing',
        closing_otp: '999999',
      });

      (mockOtpsService.verifyOtp as jest.Mock).mockRejectedValueOnce(
        new BadRequestException('Invalid OTP code'),
      );

      const origEnv = process.env.ALLOW_OTP_BYPASS;
      delete process.env.ALLOW_OTP_BYPASS;

      try {
        await expect(
          service.closeTrip(101, {
            otp: '123456',
          }),
        ).rejects.toThrow(BadRequestException);
      } finally {
        if (origEnv !== undefined) process.env.ALLOW_OTP_BYPASS = origEnv;
      }
    });

    it('should reject 123456 bypass OTP in production environment even if allow_otp_bypass is true', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'ongoing',
        closing_otp: '999999',
      });

      (mockOtpsService.verifyOtp as jest.Mock).mockRejectedValueOnce(
        new BadRequestException('Invalid OTP code'),
      );

      const origNodeEnv = process.env.NODE_ENV;
      const origBypass = process.env.ALLOW_OTP_BYPASS;
      process.env.NODE_ENV = 'production';
      process.env.ALLOW_OTP_BYPASS = 'true';

      try {
        await expect(
          service.closeTrip(101, {
            otp: '123456',
          }),
        ).rejects.toThrow(BadRequestException);
      } finally {
        process.env.NODE_ENV = origNodeEnv;
        if (origBypass !== undefined) {
          process.env.ALLOW_OTP_BYPASS = origBypass;
        } else {
          delete process.env.ALLOW_OTP_BYPASS;
        }
      }
    });

    it('should permit 123456 bypass OTP in non-production when allow_otp_bypass is explicitly enabled', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'ongoing',
        closing_otp: '999999',
      });

      (mockOtpsService.verifyOtp as jest.Mock).mockRejectedValueOnce(
        new BadRequestException('Invalid OTP code'),
      );

      const origNodeEnv = process.env.NODE_ENV;
      const origBypass = process.env.ALLOW_OTP_BYPASS;
      process.env.NODE_ENV = 'development';
      process.env.ALLOW_OTP_BYPASS = 'true';

      try {
        const res = await service.closeTrip(101, {
          otp: '123456',
          expenses_confirmed: true,
        });
        expect(res.status).toBe('closed');
      } finally {
        process.env.NODE_ENV = origNodeEnv;
        if (origBypass !== undefined) {
          process.env.ALLOW_OTP_BYPASS = origBypass;
        } else {
          delete process.env.ALLOW_OTP_BYPASS;
        }
      }
    });

    describe('Expense Logging & Confirmation Validation Before Closure (PRD D-08, D-09, #60)', () => {
      it('should reject trip closure with 400 Bad Request when no expenses exist and expenses_confirmed is omitted', async () => {
        jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
          ...mockTrip,
          driver_id: 7,
          status: 'ongoing',
          expenses: [],
        });
        (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [{ count: 0 }] });

        await expect(
          service.closeTrip(101, {
            otp: '654321',
          }),
        ).rejects.toMatchObject({
          response: expect.objectContaining({
            code: 'EXPENSES_REQUIRED_BEFORE_CLOSE',
            message: 'Trip expenses must be logged or confirmed before closing the trip.',
          }),
        });
      });

      it('should reject trip closure when expenses_confirmed is explicitly false and no expenses exist', async () => {
        jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
          ...mockTrip,
          driver_id: 7,
          status: 'ongoing',
          expenses: [],
        });
        (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [{ count: 0 }] });

        await expect(
          service.closeTrip(101, {
            otp: '654321',
            expenses_confirmed: false,
          }),
        ).rejects.toThrow(BadRequestException);
      });

      it('should allow trip closure when expenses exist in trip.expenses model', async () => {
        jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
          ...mockTrip,
          driver_id: 7,
          status: 'ongoing',
          expenses: [
            {
              id: 1,
              trip_id: 101,
              expense_type: 'toll',
              amount: 120,
              description: 'Toll fee',
              receipt_url: 'https://storage.hired.com/receipts/toll.jpg',
              created_at: new Date(),
            },
          ] as any,
        });

        const result = await service.closeTrip(101, {
          otp: '654321',
        });

        expect(result.status).toBe('closed');
        expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
      });

      it('should allow trip closure when expenses exist in trip_expenses database table', async () => {
        jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
          ...mockTrip,
          driver_id: 7,
          status: 'ongoing',
          expenses: [],
        });
        (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [{ count: 2 }] });

        const result = await service.closeTrip(101, {
          otp: '654321',
        });

        expect(result.status).toBe('closed');
        expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
      });

      it('should allow trip closure with zero expenses when expenses_confirmed is explicitly true', async () => {
        jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
          ...mockTrip,
          driver_id: 7,
          status: 'ongoing',
          expenses: [],
        });
        (pool.query as jest.Mock).mockResolvedValueOnce({ rows: [{ count: 0 }] });

        const result = await service.closeTrip(101, {
          otp: '654321',
          expenses_confirmed: true,
        });

        expect(result.status).toBe('closed');
        expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
      });
    });
  });

  describe('Trip Expenses with Mandatory Bill/Receipt Proof', () => {
    it('should reject logging expense if trip is not ongoing (e.g. assigned)', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'assigned',
      });

      await expect(
        service.addTripExpense(
          101,
          {
            expense_type: 'toll',
            amount: 150,
            receipt_url: 'https://storage.hired.com/receipts/toll_101.jpg',
          },
          { id: 7, role: 'driver' }
        )
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject logging expense if bill / receipt document is missing', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'ongoing',
      });

      await expect(
        service.addTripExpense(
          101,
          {
            expense_type: 'toll',
            amount: 150,
            description: 'Toll plaza',
          },
          { id: 7, role: 'driver' }
        )
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject logging expense if amount is zero or negative', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        driver_id: 7,
        status: 'ongoing',
      });

      await expect(
        service.addTripExpense(
          101,
          {
            expense_type: 'fuel',
            amount: -50,
            receipt_url: 'https://storage.hired.com/receipts/fuel_101.jpg',
          },
          { id: 7, role: 'driver' }
        )
      ).rejects.toThrow(BadRequestException);
    });

    it('should log expense when valid amount and bill receipt proof are supplied', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValue({
        ...mockTrip,
        driver_id: 7,
        status: 'ongoing',
        expenses: [
          {
            id: 1,
            trip_id: 101,
            expense_type: 'toll',
            amount: 180,
            description: 'Airport Expressway Toll',
            receipt_url: 'https://storage.hired.com/receipts/toll_101.jpg',
            created_at: new Date().toISOString(),
          },
        ],
      });

      const res = await service.addTripExpense(
        101,
        {
          expense_type: 'toll',
          amount: 180,
          description: 'Airport Expressway Toll',
          receipt_url: 'https://storage.hired.com/receipts/toll_101.jpg',
        },
        { id: 7, role: 'driver' }
      );

      expect(res.expenses).toHaveLength(1);
      expect(res.expenses![0].receipt_url).toBe('https://storage.hired.com/receipts/toll_101.jpg');
    });
  });

  describe('Company Trip Details & Report (COM-301)', () => {
    it.each([undefined, null, 0, -1, '', 'invalid', 1.5, true])('rejects invalid company scope %s before reading trips', async (companyId) => {
      const user = { id: 2, role: 'partner', company_id: companyId };
      await expect(service.getCompanyTrips(companyId as any)).rejects.toThrow(ForbiddenException);
      await expect(service.getTripById(101, user)).rejects.toThrow(ForbiddenException);
      await expect(service.getTripReport(101, user)).rejects.toThrow(ForbiddenException);
      expect(mockTripsRepo.findById).not.toHaveBeenCalled();
      expect(mockTripsRepo.findAll).not.toHaveBeenCalled();
    });

    it('rejects a trip without a company even when its historical snapshot matches', async () => {
      jest.spyOn(mockTripsRepo, 'findById').mockResolvedValueOnce({
        ...mockTrip,
        company_id: null,
        company_snapshot: { company_id: 5 },
      });
      await expect(service.getTripById(101, { role: 'partner', company_id: 5 }))
        .rejects.toThrow(NotFoundException);
    });

    it('should deny company access to trip belonging to another company', async () => {
      jest.spyOn(mockTripsRepo, 'findById').mockResolvedValueOnce({
        ...mockTrip,
        company_id: 99,
        status: 'assigned',
      });

      await expect(
        service.getTripById(101, { id: 2, role: 'partner', company_id: 5 })
      ).rejects.toThrow(NotFoundException);
    });

    it('should allow company to access trip belonging to their company', async () => {
      jest.spyOn(mockTripsRepo, 'findById').mockResolvedValueOnce({
        ...mockTrip,
        company_id: 5,
        status: 'assigned',
      });

      const trip = await service.getTripById(101, { id: 2, role: 'partner', company_id: 5 });
      expect(trip.id).toBe(101);
      expect(trip.company_id).toBe(5);
    });

    it('should return pending report message when trip is not completed', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        company_id: 5,
        status: 'ongoing',
      });

      const report = await service.getTripReport(101, { id: 2, role: 'partner', company_id: 5 });
      expect(report.is_closed).toBe(false);
      expect(report.status).toBe('ongoing');
      expect(report.message).toBe('Trip report is available after closure.');
    });

    it('should return full closure dossier report when trip is completed', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...mockTrip,
        company_id: 5,
        status: 'completed',
        driver_name: 'Fathah',
        start_time: new Date('2026-10-15T10:00:00Z'),
        end_time: new Date('2026-10-15T12:30:00Z'),
      });

      const report = await service.getTripReport(101, { id: 2, role: 'partner', company_id: 5 });
      expect(report.is_closed).toBe(true);
      expect(report.status).toBe('completed');
      expect(report.driver?.name).toBe('Fathah');
      expect(report.timings?.actual_duration_minutes).toBe(150);
    });
  });

  describe('Driver Financial Confidentiality & Sanitization', () => {
    const fullFinancialTrip: Trip = {
      ...mockTrip,
      id: 202,
      driver_id: 7,
      driver_name: 'Sidharth T',
      driver_phone: '8848096746',
      driver_license_number: 'KSGG35727VSGHEV',
      driver_address: 'Kannur, Kerala',
      status: 'ongoing',
      trip_amount: 10000,
      driver_share_percent: 80,
      driver_share_amount: 8000,
      platform_share_percent: 20,
      platform_share_amount: 2000,
      company_share_percent: 20,
      company_share_amount: 2000,
      closing_otp: '654321',
    };

    it('should sanitize active/ongoing trip for driver (hide trip_amount, driver_share_percent, driver_share_amount, platform_shares)', () => {
      const sanitized = service.sanitizeTripForUser(fullFinancialTrip, { id: 7, role: 'driver' });
      expect(sanitized).toBeDefined();
      expect(sanitized!.closing_otp).toBeUndefined();
      expect(sanitized!.trip_amount).toBeUndefined();
      expect(sanitized!.driver_share_percent).toBeUndefined();
      expect(sanitized!.driver_share_amount).toBeUndefined();
      expect(sanitized!.platform_share_percent).toBeUndefined();
      expect(sanitized!.platform_share_amount).toBeUndefined();
      expect(sanitized!.company_share_percent).toBeUndefined();
      expect(sanitized!.company_share_amount).toBeUndefined();
    });

    it('should reveal only driver_share_amount for completed/closed trip while keeping trip_amount and percentages unreadable', () => {
      const completedTrip: Trip = {
        ...fullFinancialTrip,
        status: 'closed',
      };

      const sanitized = service.sanitizeTripForUser(completedTrip, { id: 7, role: 'driver' });
      expect(sanitized).toBeDefined();
      expect(sanitized!.driver_share_amount).toBe(8000); // Payout is visible
      expect(sanitized!.trip_amount).toBeUndefined(); // Customer fare remains strictly hidden
      expect(sanitized!.driver_share_percent).toBeUndefined(); // Commission rate remains strictly hidden
      expect(sanitized!.platform_share_percent).toBeUndefined();
      expect(sanitized!.platform_share_amount).toBeUndefined();
      expect(sanitized!.closing_otp).toBeUndefined();
    });

    it('should preserve all financial details for admin and partner users', () => {
      const adminView = service.sanitizeTripForUser(fullFinancialTrip, { id: 1, role: 'admin' });
      expect(adminView!.trip_amount).toBe(10000);
      expect(adminView!.driver_share_percent).toBe(80);
      expect(adminView!.driver_share_amount).toBe(8000);
      expect(adminView!.platform_share_amount).toBe(2000);

      const partnerView = service.sanitizeTripForUser(fullFinancialTrip, { id: 2, role: 'partner' });
      expect(partnerView!.trip_amount).toBe(10000);
      expect(partnerView!.driver_share_percent).toBe(80);
      expect(partnerView!.platform_share_amount).toBe(2000);
      expect(partnerView!.driver_name).toBe('Sidharth T');
      // Driver personal contact details and license number must be strictly stripped for company partner
      expect(partnerView!.driver_phone).toBeUndefined();
      expect(partnerView!.driver_license_number).toBeUndefined();
      expect(partnerView!.driver_address).toBeUndefined();
      expect(adminView!.driver_phone).toBe('8848096746');
      expect(adminView!.driver_license_number).toBe('KSGG35727VSGHEV');
    });

    it('should strip driver contact and license details from getTripReport for partner role', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...fullFinancialTrip,
        status: 'completed',
        driver_name: 'Sidharth T',
        driver_phone: '8848096746',
        driver_license_number: 'KSGG35727VSGHEV',
        start_time: new Date('2026-10-15T10:00:00Z'),
        end_time: new Date('2026-10-15T12:00:00Z'),
      });

      const report = await service.getTripReport(202, { id: 2, role: 'partner', company_id: 1 });
      expect(report.is_closed).toBe(true);
      expect(report.driver.name).toBe('Sidharth T');
      expect((report.driver as any).phone).toBeUndefined();
      expect((report.driver as any).license_number).toBeUndefined();
    });

    it('should sanitize getTripReport for driver role to exclude agreed_fare and split percentages', async () => {
      jest.spyOn(service, 'getTripById').mockResolvedValueOnce({
        ...fullFinancialTrip,
        status: 'completed',
        driver_name: 'Driver 7',
        start_time: new Date('2026-10-15T10:00:00Z'),
        end_time: new Date('2026-10-15T12:00:00Z'),
      });

      const report = await service.getTripReport(202, { id: 7, role: 'driver' });
      expect(report.is_closed).toBe(true);
      expect((report.financials as any).driver_share_amount).toBe(8000);
      expect((report.financials as any).agreed_fare).toBeUndefined();
      expect((report.financials as any).driver_share_percent).toBeUndefined();
      expect((report.financials as any).platform_share_percent).toBeUndefined();
      expect((report.financials as any).platform_share_amount).toBeUndefined();
    });
  });
});
