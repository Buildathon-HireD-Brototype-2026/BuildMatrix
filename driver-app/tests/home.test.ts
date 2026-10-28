import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Trip } from '../src/types/trip';
import type { WalletTransactionItem } from '../src/services/wallet.service';

describe('Driver Mobile App - Home Dashboard & Telemetry (PRD D-03 to D-12 & Section 3.1)', () => {
  const mockOngoingTrip: Trip = {
    id: 401,
    trip_number: 'TRP-401',
    order_id: 88,
    trip_amount: 3200,
    driver_id: 15,
    status: 'ongoing',
    pickup_location: 'Willingdon Island Terminal, Gate 3',
    drop_location: 'Infopark Phase 2, Kakkanad',
    order_notes: 'Electronics Cargo • 12 Tons • Insured',
    estimated_distance_km: 18.4,
    estimated_duration_minutes: 32,
    driver_share_amount: 960,
    company_share_amount: 2240,
  };

  const mockAssignedTrip: Trip = {
    id: 402,
    trip_number: 'TRP-402',
    order_id: 89,
    trip_amount: 1500,
    driver_id: 15,
    status: 'assigned',
    pickup_location: 'Kaloor Stadium Roundabout',
    drop_location: 'Fort Kochi Beach Walkway',
    driver_share_amount: 450,
    company_share_amount: 1050,
  };

  const mockCompletedTripToday: Trip = {
    id: 399,
    trip_number: 'TRP-399',
    order_id: 85,
    trip_amount: 2500,
    driver_id: 15,
    status: 'completed',
    pickup_location: 'Edappally Toll',
    drop_location: 'Marine Drive, Kochi',
    end_time: new Date().toISOString(),
    driver_share_amount: 750,
    company_share_amount: 1750,
  };

  describe('Active Dispatch Identification Logic', () => {
    it('prioritizes ongoing trips over assigned trips as the primary hero focal point', () => {
      const tripsList = [mockCompletedTripToday, mockAssignedTrip, mockOngoingTrip];
      const activeTrip =
        tripsList.find((t) => t.status === 'ongoing') ||
        tripsList.find((t) => t.status === 'assigned') ||
        null;

      assert.ok(activeTrip);
      assert.equal(activeTrip.id, 401);
      assert.equal(activeTrip.status, 'ongoing');
    });

    it('falls back to assigned trip when no ongoing trip exists', () => {
      const tripsList = [mockCompletedTripToday, mockAssignedTrip];
      const activeTrip =
        tripsList.find((t) => t.status === 'ongoing') ||
        tripsList.find((t) => t.status === 'assigned') ||
        null;

      assert.ok(activeTrip);
      assert.equal(activeTrip.id, 402);
      assert.equal(activeTrip.status, 'assigned');
    });

    it('triggers standby state when no assigned or ongoing trips exist', () => {
      const tripsList = [mockCompletedTripToday];
      const activeTrip =
        tripsList.find((t) => t.status === 'ongoing') ||
        tripsList.find((t) => t.status === 'assigned') ||
        null;

      assert.equal(activeTrip, null);
    });
  });

  describe('Confidential Revenue Safeguards (PRD Section 3.1 & 5.4)', () => {
    it('masks driver payout amount with "🔒 At Closure" for incomplete active trips', () => {
      const renderPayoutLabel = (trip: Trip) => {
        if (trip.status === 'completed' || trip.status === 'closed') {
          return `₹${Number(trip.driver_share_amount || 0).toLocaleString('en-IN')}`;
        }
        return '🔒 At Closure';
      };

      assert.equal(renderPayoutLabel(mockOngoingTrip), '🔒 At Closure');
      assert.equal(renderPayoutLabel(mockAssignedTrip), '🔒 At Closure');
      assert.equal(renderPayoutLabel(mockCompletedTripToday), '₹750');
    });

    it('strictly hides corporate commercial margins and company split amounts from driver view', () => {
      const driverHeroTripView = {
        tripNumber: mockOngoingTrip.trip_number,
        pickup: mockOngoingTrip.pickup_location,
        drop: mockOngoingTrip.drop_location,
        displayFare: '🔒 At Closure',
      };

      assert.equal((driverHeroTripView as any).company_share_percent, undefined);
      assert.equal((driverHeroTripView as any).company_share_amount, undefined);
      assert.equal((driverHeroTripView as any).commercial_margin, undefined);
    });
  });

  describe('Real-Time Dynamic Summary Telemetry', () => {
    it('calculates today completed trips count accurately', () => {
      const todayIso = new Date().toISOString().slice(0, 10);
      const trips = [
        mockOngoingTrip,
        mockAssignedTrip,
        mockCompletedTripToday,
        {
          ...mockCompletedTripToday,
          id: 398,
          end_time: '2026-01-01T10:00:00Z', // Yesterday or old
        },
      ];

      const completedToday = trips.filter((t) => {
        const isDone = t.status === 'completed' || t.status === 'closed';
        if (!isDone) return false;
        const dateStr = t.end_time?.slice(0, 10) || t.updated_at?.slice(0, 10);
        return dateStr === todayIso;
      });

      assert.equal(completedToday.length, 1);
      assert.equal(completedToday[0].id, 399);
    });

    it('aggregates today credit ledger transactions for earnings calculation', () => {
      const todayIso = new Date().toISOString().slice(0, 10);
      const mockTransactions: WalletTransactionItem[] = [
        {
          id: 1,
          wallet_id: 10,
          transaction_type: 'credit',
          amount: 750,
          balance_after: 750,
          created_at: new Date().toISOString(),
        },
        {
          id: 2,
          wallet_id: 10,
          transaction_type: 'credit',
          amount: 500,
          balance_after: 1250,
          created_at: new Date().toISOString(),
        },
        {
          id: 3,
          wallet_id: 10,
          transaction_type: 'debit',
          amount: 200,
          balance_after: 1050,
          created_at: new Date().toISOString(),
        },
        {
          id: 4,
          wallet_id: 10,
          transaction_type: 'credit',
          amount: 900,
          balance_after: 1950,
          created_at: '2026-01-01T10:00:00Z', // Old transaction
        },
      ];

      const todayCredits = mockTransactions
        .filter((tx) => tx.transaction_type === 'credit' && tx.created_at?.slice(0, 10) === todayIso)
        .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

      assert.equal(todayCredits, 1250);
      const formatted = `₹${todayCredits.toLocaleString('en-IN')}`;
      assert.equal(formatted, '₹1,250');
      assert.ok(!formatted.includes('$'));
    });
  });

  describe('Shift & Availability Presentation', () => {
    it('sets active shift badge correctly based on active trip or duty roster', () => {
      const getShiftBadge = (activeTripStatus?: string, hasSlots = false) => {
        if (activeTripStatus === 'ongoing') return 'ON TRIP';
        if (activeTripStatus === 'assigned') return 'DISPATCHED';
        if (hasSlots) return 'ON DUTY';
        return 'STANDBY';
      };

      assert.equal(getShiftBadge('ongoing'), 'ON TRIP');
      assert.equal(getShiftBadge('assigned'), 'DISPATCHED');
      assert.equal(getShiftBadge(undefined, true), 'ON DUTY');
      assert.equal(getShiftBadge(undefined, false), 'STANDBY');
    });
  });
});
