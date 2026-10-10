import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { DriversService } from './drivers.service';
import { DriversRepository } from '../repository/drivers.repository';

describe('DriversService - Availability Calendar (3.20)', () => {
  let service: DriversService;
  let mockDriversRepository: Partial<DriversRepository>;

  const mockDriver = {
    id: 42,
    user_id: 100,
    license_types: ['car' as const],
    status: 'active' as const,
    created_at: new Date(),
    updated_at: new Date(),
  };

  const mockSlot = {
    id: 1,
    driver_id: 42,
    date: '2026-10-15',
    start_time: '08:00',
    end_time: '17:00',
    status: 'available',
    notes: 'Regular shift',
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeEach(() => {
    mockDriversRepository = {
      findByUserId: jest.fn().mockResolvedValue(mockDriver),
      findAvailabilitySlots: jest.fn().mockResolvedValue([mockSlot]),
      findAvailabilitySlotById: jest.fn().mockResolvedValue(mockSlot),
      createAvailabilitySlot: jest.fn().mockResolvedValue(mockSlot),
      updateAvailabilitySlot: jest.fn().mockResolvedValue({ ...mockSlot, notes: 'Updated notes' }),
      deleteAvailabilitySlot: jest.fn().mockResolvedValue(true),
    };

    service = new DriversService(
      mockDriversRepository as DriversRepository,
      {} as any,
      {} as any,
      {} as any,
    );
  });

  describe('getAvailability', () => {
    it('returns availability slots for driver', async () => {
      const result = await service.getAvailability(100, '2026-10-01', '2026-10-31');
      expect(mockDriversRepository.findByUserId).toHaveBeenCalledWith(100);
      expect(mockDriversRepository.findAvailabilitySlots).toHaveBeenCalledWith(42, '2026-10-01', '2026-10-31');
      expect(result).toEqual([mockSlot]);
    });

    it('throws NotFoundException if driver profile does not exist', async () => {
      (mockDriversRepository.findByUserId as jest.Mock).mockResolvedValue(null);
      await expect(service.getAvailability(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('createAvailability', () => {
    it('successfully creates an availability slot', async () => {
      const result = await service.createAvailability(100, {
        date: '2026-10-15',
        start_time: '08:00',
        end_time: '17:00',
        status: 'available',
        notes: 'Regular shift',
      });
      expect(mockDriversRepository.createAvailabilitySlot).toHaveBeenCalledWith(
        42,
        '2026-10-15',
        '08:00',
        '17:00',
        'available',
        'Regular shift',
      );
      expect(result).toEqual(mockSlot);
    });

    it('rejects if start_time is greater than or equal to end_time', async () => {
      await expect(
        service.createAvailability(100, {
          date: '2026-10-15',
          start_time: '18:00',
          end_time: '08:00',
          status: 'available',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('updateAvailability', () => {
    it('updates slot if owned by driver', async () => {
      const result = await service.updateAvailability(100, 1, { notes: 'Updated notes' });
      expect(mockDriversRepository.updateAvailabilitySlot).toHaveBeenCalledWith(1, 42, { notes: 'Updated notes' });
      expect(result.notes).toBe('Updated notes');
    });

    it('throws ForbiddenException if slot belongs to another driver', async () => {
      (mockDriversRepository.findAvailabilitySlotById as jest.Mock).mockResolvedValue({
        ...mockSlot,
        driver_id: 999,
      });
      await expect(service.updateAvailability(100, 1, { notes: 'Hack' })).rejects.toThrow(ForbiddenException);
    });

    it('throws BadRequestException if trying to alter a booked slot', async () => {
      (mockDriversRepository.findAvailabilitySlotById as jest.Mock).mockResolvedValue({
        ...mockSlot,
        status: 'booked',
      });
      await expect(
        service.updateAvailability(100, 1, { status: 'leave' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('deleteAvailability', () => {
    it('deletes slot if owned by driver and unbooked', async () => {
      const result = await service.deleteAvailability(100, 1);
      expect(mockDriversRepository.deleteAvailabilitySlot).toHaveBeenCalledWith(1, 42);
      expect(result).toBe(true);
    });

    it('throws BadRequestException if trying to delete a booked slot', async () => {
      (mockDriversRepository.findAvailabilitySlotById as jest.Mock).mockResolvedValue({
        ...mockSlot,
        status: 'booked',
      });
      await expect(service.deleteAvailability(100, 1)).rejects.toThrow(BadRequestException);
    });
  });
});
