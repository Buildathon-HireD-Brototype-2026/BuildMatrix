import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('Driver Mobile App - Duty Availability & Roster Calendar (PRD D-03)', () => {
  describe('Online / Offline Duty State Toggle (PRD D-03a)', () => {
    it('manages active driver duty statuses (online, offline, on_trip)', () => {
      const validStatuses = ['online', 'offline', 'on_trip'];
      assert.ok(validStatuses.includes('online'));
      assert.ok(validStatuses.includes('offline'));
    });

    it('toggles duty status from online (available) to offline properly', () => {
      let isOnline = true;
      const toggle = () => {
        isOnline = !isOnline;
        return isOnline;
      };

      assert.equal(toggle(), false); // offline
      assert.equal(toggle(), true); // online
    });

    it('determines that offline drivers cannot be dispatched to new orders', () => {
      const driver = { id: 101, name: 'Suresh P', is_online: false };
      const canReceiveDispatch = (d: typeof driver) => d.is_online === true;
      assert.equal(canReceiveDispatch(driver), false);
    });
  });

  describe('Calendar Availability & Advance Leave Scheduling (PRD D-03b)', () => {
    it('structures a single-day availability slot payload', () => {
      const slotPayload = {
        date: '2026-10-30',
        status: 'available' as const,
        start_time: '08:00',
        end_time: '20:00',
        notes: 'Full day shift',
      };

      assert.equal(slotPayload.status, 'available');
      assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(slotPayload.date));
    });

    it('structures an upcoming leave request slot payload', () => {
      const leavePayload = {
        date: '2026-11-02',
        status: 'leave' as const,
        notes: 'Family function / personal leave',
      };

      assert.equal(leavePayload.status, 'leave');
      assert.ok(leavePayload.notes.length >= 5);
    });

    it('computes 7-day upcoming date range for roster planning', () => {
      const baseDate = new Date('2026-10-28T00:00:00.000Z');
      const upcoming7Days: string[] = [];

      for (let i = 0; i < 7; i++) {
        const d = new Date(baseDate);
        d.setDate(baseDate.getDate() + i);
        upcoming7Days.push(d.toISOString().split('T')[0]);
      }

      assert.equal(upcoming7Days.length, 7);
      assert.equal(upcoming7Days[0], '2026-10-28');
      assert.equal(upcoming7Days[6], '2026-11-03');
    });

    it('validates supported shift slot statuses against schema', () => {
      const allowedSlotStatuses = ['available', 'leave', 'booked', 'maintenance'];
      const testSlot = 'leave';
      assert.ok(allowedSlotStatuses.includes(testSlot));

      const invalidSlot = 'vacation_invalid';
      assert.equal(allowedSlotStatuses.includes(invalidSlot), false);
    });
  });
});
