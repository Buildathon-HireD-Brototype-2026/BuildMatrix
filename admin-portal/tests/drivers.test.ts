import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { driverKycService } from '../src/features/drivers/services/driverKyc.service';
import { driversRosterApi } from '../src/features/drivers/services/driversRosterApi';
import { apiClient } from '../src/services/apiClient';
import type { KycQueueItem, AdminKycDossier, Driver, DriverRosterItem, DriverCalendarMonth } from '../src/features/drivers/types';

describe('Admin Drivers & Onboarding KYC Unit Tests (PRD Section 5.4, A-07, A-09)', () => {
  describe('Driver KYC FIFO Onboarding Queue', () => {
    it('fetches paginated KYC queue of drivers awaiting verification', async () => {
      const mockQueueResponse = {
        success: true,
        data: {
          drivers: [
            {
              driver_id: 10,
              user_id: 110,
              name: 'Arjun Das',
              phone: '+91 98450 11223',
              email: 'arjun@example.com',
              status: 'under_review',
              kyc_current_step: 4,
              submitted_at: '2026-10-27T10:00:00Z',
              created_at: '2026-10-27T08:00:00Z',
            } as KycQueueItem,
          ],
          pagination: {
            page: 1,
            limit: 50,
            total: 1,
            totalPages: 1,
          },
        },
      };

      const originalGet = apiClient.get;
      try {
        apiClient.get = async (endpoint: string, params?: any) => {
          assert.equal(endpoint, '/admin/drivers/kyc/queue');
          assert.equal(params?.page, 1);
          assert.equal(params?.limit, 50);
          return mockQueueResponse as any;
        };

        const res = await driverKycService.getKycQueue(1, 50);
        assert.equal(res.success, true);
        assert.equal(res.data.drivers.length, 1);
        assert.equal(res.data.drivers[0].name, 'Arjun Das');
        assert.equal(res.data.drivers[0].kyc_current_step, 4);
      } finally {
        apiClient.get = originalGet;
      }
    });

    it('retrieves detailed inspection dossier with uploaded documents and presigned URLs', async () => {
      const mockDossier: AdminKycDossier = {
        driver_id: 10,
        user_id: 110,
        name: 'Arjun Das',
        email: 'arjun@example.com',
        phone: '+91 98450 11223',
        status: 'under_review',
        kyc_current_step: 4,
        date_of_birth: '1992-05-15',
        gender: 'male',
        address: '12th Cross, Indiranagar, Bangalore 560038',
        selfie_url: 'https://r2.storage.example.com/selfies/arjun.jpg',
        nominee_name: 'Lakshmi Das',
        nominee_relationship: 'Spouse',
        documents: [
          {
            id: 1,
            document_type: 'driving_licence',
            document_url: 'https://r2.storage.example.com/docs/dl.pdf',
            document_number: 'KA-0420120005544',
            status: 'pending',
          },
          {
            id: 2,
            document_type: 'pan_card',
            document_url: 'https://r2.storage.example.com/docs/pan.jpg',
            document_number: 'ABCDE1234F',
            status: 'verified',
          },
        ],
      };

      const originalGet = apiClient.get;
      try {
        apiClient.get = async (endpoint: string) => {
          assert.equal(endpoint, '/admin/drivers/kyc/10');
          return { success: true, data: mockDossier } as any;
        };

        const res = await driverKycService.getKycDossier(10);
        assert.equal(res.data.driver_id, 10);
        assert.equal(res.data.name, 'Arjun Das');
        assert.equal(res.data.documents.length, 2);
        assert.equal(res.data.documents[0].document_number, 'KA-0420120005544');
      } finally {
        apiClient.get = originalGet;
      }
    });
  });

  describe('Admin KYC Decisions: Approve & Reject Flow', () => {
    it('approves driver KYC and activates driver account', async () => {
      let capturedEndpoint = '';
      let capturedPayload: any = null;
      const originalPost = apiClient.post;
      try {
        apiClient.post = async (endpoint: string, payload: any) => {
          capturedEndpoint = endpoint;
          capturedPayload = payload;
          return { success: true, message: 'Driver approved successfully' } as any;
        };

        const res = await driverKycService.approveDriverKyc(10, { note: 'All KYC documents clear and validated' });
        assert.equal(capturedEndpoint, '/admin/drivers/kyc/10/approve');
        assert.equal(capturedPayload.note, 'All KYC documents clear and validated');
        assert.equal(res.success, true);
      } finally {
        apiClient.post = originalPost;
      }
    });

    it('rejects driver KYC with specific reason and flagged rejected fields', async () => {
      let capturedEndpoint = '';
      let capturedPayload: any = null;
      const originalPost = apiClient.post;
      try {
        apiClient.post = async (endpoint: string, payload: any) => {
          capturedEndpoint = endpoint;
          capturedPayload = payload;
          return { success: true, message: 'Driver rejected successfully' } as any;
        };

        const res = await driverKycService.rejectDriverKyc(10, {
          rejection_reason: 'Driving license image is blurred and unreadable',
          rejected_fields: ['driving_licence'],
        });
        assert.equal(capturedEndpoint, '/admin/drivers/kyc/10/reject');
        assert.equal(capturedPayload.rejection_reason, 'Driving license image is blurred and unreadable');
        assert.deepEqual(capturedPayload.rejected_fields, ['driving_licence']);
        assert.equal(res.success, true);
      } finally {
        apiClient.post = originalPost;
      }
    });

    it('rejects invalid driver ID when calling approve or reject', async () => {
      await assert.rejects(
        async () => {
          await driverKycService.approveDriverKyc(NaN as any);
        },
        /Invalid driver ID/
      );

      await assert.rejects(
        async () => {
          await driverKycService.rejectDriverKyc('invalid' as any, { rejection_reason: 'test' });
        },
        /Invalid driver ID/
      );
    });
  });

  describe('Fleet Directory, Blocking and Unblocking Drivers', () => {
    it('queries fleet directory with status and search filters', async () => {
      const mockDrivers: Driver[] = [
        {
          id: 10,
          name: 'Arjun Das',
          phone: '+91 98450 11223',
          email: 'arjun@example.com',
          status: 'active',
          license_number: 'KA-0420120005544',
          rating: 4.8,
          totalTrips: 120,
        },
      ];

      const originalGet = apiClient.get;
      try {
        apiClient.get = async (endpoint: string, params?: any) => {
          assert.equal(endpoint, '/drivers');
          assert.equal(params?.status, 'active');
          assert.equal(params?.search, 'Arjun');
          return { success: true, data: mockDrivers } as any;
        };

        const res = await driverKycService.getAllDrivers({ status: 'active', search: 'Arjun' });
        assert.equal(res.success, true);
        assert.equal(res.data.length, 1);
        assert.equal(res.data[0].name, 'Arjun Das');
      } finally {
        apiClient.get = originalGet;
      }
    });

    it('suspends or blocks a driver with reason', async () => {
      let capturedPayload: any = null;
      const originalPost = apiClient.post;
      try {
        apiClient.post = async (endpoint: string, payload: any) => {
          assert.equal(endpoint, '/admin/drivers/10/block');
          capturedPayload = payload;
          return { success: true, message: 'Driver has been blocked' } as any;
        };

        const res = await driverKycService.blockDriver(10, 'Multiple delayed pickups without notification');
        assert.equal(capturedPayload.reason, 'Multiple delayed pickups without notification');
        assert.equal(res.success, true);
      } finally {
        apiClient.post = originalPost;
      }
    });

    it('unblocks a previously suspended driver', async () => {
      const originalPost = apiClient.post;
      try {
        apiClient.post = async (endpoint: string) => {
          assert.equal(endpoint, '/admin/drivers/10/allow');
          return { success: true, message: 'Driver has been unblocked' } as any;
        };

        const res = await driverKycService.unblockDriver(10);
        assert.equal(res.success, true);
      } finally {
        apiClient.post = originalPost;
      }
    });
  });

  describe('Driver Roster & Availability Calendar Scheduling', () => {
    it('fetches daily driver availability roster by date and district', async () => {
      const mockRoster: DriverRosterItem[] = [
        {
          driver_id: 10,
          user_id: 110,
          name: 'Arjun Das',
          phone: '+91 98450 11223',
          license_number: 'KA-0420120005544',
          effective_status: 'available',
          total_shifts: 1,
          total_trips: 0,
          shifts: [
            {
              id: 1,
              start_time: '2026-10-28T08:00:00Z',
              end_time: '2026-10-28T17:00:00Z',
              status: 'scheduled',
            },
          ],
          trips: [],
        },
      ];

      const originalGet = apiClient.get;
      try {
        apiClient.get = async (endpoint: string, params?: any) => {
          assert.equal(endpoint, '/admin/drivers/roster');
          assert.equal(params?.date, '2026-10-28');
          return { data: mockRoster } as any;
        };

        const roster = await driversRosterApi.getRoster({ date: '2026-10-28' });
        assert.equal(roster.length, 1);
        assert.equal(roster[0].name, 'Arjun Das');
        assert.equal(roster[0].effective_status, 'available');
      } finally {
        apiClient.get = originalGet;
      }
    });

    it('retrieves monthly calendar of shifts and trips for an individual driver', async () => {
      const mockCalendar: DriverCalendarMonth = {
        driver_id: 10,
        month: '2026-10',
        days: [
          {
            date: '2026-10-28',
            effective_status: 'booked',
            shifts: [],
            trips: [
              {
                id: 101,
                trip_number: 'TRP-101',
                order_number: 'ORD-201',
                pickup_location: 'Indiranagar',
                drop_location: 'Whitefield',
                scheduled_at: '2026-10-28T09:00:00Z',
                requested_time: '09:00',
                estimated_duration_minutes: 45,
                trip_status: 'ongoing',
              },
            ],
          },
        ],
      };

      const originalGet = apiClient.get;
      try {
        apiClient.get = async (endpoint: string, params?: any) => {
          assert.equal(endpoint, '/admin/drivers/10/calendar');
          assert.equal(params?.month, '2026-10');
          return { data: mockCalendar } as any;
        };

        const calendar = await driversRosterApi.getDriverCalendar(10, '2026-10');
        assert.equal(calendar.driver_id, 10);
        assert.equal(calendar.month, '2026-10');
        assert.equal(calendar.days.length, 1);
        assert.equal(calendar.days[0].effective_status, 'booked');
      } finally {
        apiClient.get = originalGet;
      }
    });
  });
});
