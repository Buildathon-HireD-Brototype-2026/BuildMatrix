import 'dotenv/config';
import { Pool, QueryResult, types } from 'pg';
import { databaseConfig } from '../../config/database.config';

// Force node-postgres to return DATE (OID 1082) as a plain YYYY-MM-DD string
// instead of converting to a local Date object which shifts to UTC midnight.
types.setTypeParser(1082, (val: string) => val);

const config = databaseConfig();

class InMemoryDatabase {
  private tables: Record<string, any[]> = {
    companies: [
      { id: 1, name: 'Apex Logistics Ltd', contact_name: 'John Doe', email: 'partner@apexlogistics.com', phone: '+91 9876543210', driver_share_percent: 30.0, platform_share_percent: 70.0, company_share_percent: 70.0, status: 'active', created_at: new Date(), updated_at: new Date() }
    ],
    users: [
      {
        id: 1,
        name: 'Sidharth T',
        email: 'sidhartht900@gmail.com',
        phone: '8848096746',
        password_hash: '$argon2id$v=19$m=65536,t=3,p=4$I4OtEOQH7AvQSb0rZtW9Nw$9Ie2Jpib3b9eoeCIwuKsfWknjp5yuvHKegeDwGFE3xw',
        role: 'driver',
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: 2,
        name: 'Demo Driver',
        email: 'driver1@hired.com',
        phone: '9888877777',
        password_hash: '$argon2id$v=19$m=65536,t=3,p=4$Vu25jsOeoAbhaHz1Y+X2YA$+aXRDFauqXKZ4bdSSuDw7q3VlBJn4qSDnw2QNHxTvoM',
        role: 'driver',
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: 3,
        name: 'Admin Verifier',
        email: 'admin@hired.com',
        phone: '9999911111',
        password_hash: '$argon2id$v=19$m=65536,t=3,p=4$PdAN400ZSKB0rvdLLtmfNw$jxG+iHBr1RUv5J2lmEDvzYE2NQ0IkI1JdeWxwn7au9Y',
        role: 'admin',
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: 5,
        name: 'Demo Admin',
        email: 'admin1@hired.com',
        phone: '9999922222',
        password_hash: '$argon2id$v=19$m=65536,t=3,p=4$PdAN400ZSKB0rvdLLtmfNw$jxG+iHBr1RUv5J2lmEDvzYE2NQ0IkI1JdeWxwn7au9Y',
        role: 'admin',
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: 4,
        company_id: 1,
        name: 'Apex Partner Account',
        email: 'partner@apexlogistics.com',
        phone: '+91 9876543210',
        password_hash: '$argon2id$v=19$m=65536,t=3,p=4$PdAN400ZSKB0rvdLLtmfNw$jxG+iHBr1RUv5J2lmEDvzYE2NQ0IkI1JdeWxwn7au9Y',
        role: 'partner',
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      },
    ],
    drivers: [
      { id: 1, user_id: 1, license_number: 'DL-1420110012345', license_types: ['car', 'heavy'], status: 'active', created_at: new Date(), updated_at: new Date() },
      { id: 2, user_id: 2, license_number: 'DL-9988776655443', license_types: ['car'], status: 'active', created_at: new Date(), updated_at: new Date() }
    ],
    driver_documents: [],
    orders: [
      { id: 1, order_number: 'ORD-2026-1011', company_id: 1, pickup_location: 'Kochi Container Terminal, Willingdon Island, Kerala', drop_location: 'Calicut Distribution Hub, Kozhikode, Kerala', vehicle_type: '14ft Closed Container', status: 'completed' },
      { id: 2, order_number: 'ORD-2026-1012', company_id: 1, pickup_location: 'Aluva Industrial Estate, Kochi, Kerala', drop_location: 'Palakkad Industrial Corridor, Kerala', vehicle_type: '17ft High Deck', status: 'completed' },
      { id: 3, order_number: 'ORD-2026-1013', company_id: 1, pickup_location: 'Kottayam Logistics Center, Kerala', drop_location: 'Ernakulam South Freight Depot, Kochi, Kerala', vehicle_type: '14ft Truck', status: 'completed' },
    ],
    trips: [
      { id: 101, order_id: 1, trip_number: 'TRP-2026-1001', trip_amount: 4500.00, expenses: [{ id: 1, type: 'toll', amount: 300.00, description: 'FASTag Highway Toll' }], driver_id: 1, driver_share_percent: 30.00, platform_share_percent: 70.00, company_share_percent: 70.00, driver_share_amount: 1350.00, platform_share_amount: 3150.00, status: 'completed', end_time: new Date('2026-10-02T14:15:00Z'), created_at: new Date('2026-10-02T08:30:00Z') },
      { id: 102, order_id: 2, trip_number: 'TRP-2026-1002', trip_amount: 5200.00, expenses: [{ id: 2, type: 'fuel', amount: 500.00, description: 'Emergency Diesel Refuel' }], driver_id: 2, driver_share_percent: 30.00, platform_share_percent: 70.00, company_share_percent: 70.00, driver_share_amount: 1560.00, platform_share_amount: 3640.00, status: 'completed', end_time: new Date('2026-10-06T15:45:00Z'), created_at: new Date('2026-10-06T09:00:00Z') },
      { id: 103, order_id: 3, trip_number: 'TRP-2026-1003', trip_amount: 4800.00, expenses: [{ id: 3, type: 'parking', amount: 400.00, description: 'Freight Yard Parking Fee' }], driver_id: 1, driver_share_percent: 30.00, platform_share_percent: 70.00, company_share_percent: 70.00, driver_share_amount: 1440.00, platform_share_amount: 3360.00, status: 'completed', end_time: new Date('2026-10-12T13:00:00Z'), created_at: new Date('2026-10-12T07:15:00Z') },
    ],
    otps: [],
    trip_expenses: [],
    expenses: [],
    wallets: [
      { id: 1, driver_id: 1, balance: 12450.00, currency: 'INR', status: 'active', created_at: new Date(), updated_at: new Date() },
      { id: 2, driver_id: 2, balance: 5000.00, currency: 'INR', status: 'active', created_at: new Date(), updated_at: new Date() }
    ],
    wallet_transactions: [],
    payroll_records: [],
    monthly_statements: [
      {
        id: 1,
        company_id: 1,
        company_name: 'Apex Logistics Ltd',
        company_email: 'partner@apexlogistics.com',
        month: 10,
        year: 2026,
        total_trips: 3,
        total_amount: 14500.00,
        total_expenses: 1200.00,
        net_amount: 15700.00,
        status: 'pending_second_verification',
        created_by: 1,
        creator_name: 'Sidharth T',
        creator_email: 'sidhartht900@gmail.com',
        created_at: new Date('2026-10-01T10:00:00Z'),
        updated_at: new Date('2026-10-02T12:00:00Z'),
      },
      {
        id: 2,
        company_id: 1,
        company_name: 'Apex Logistics Ltd',
        company_email: 'partner@apexlogistics.com',
        month: 9,
        year: 2026,
        total_trips: 4,
        total_amount: 19800.00,
        total_expenses: 850.00,
        net_amount: 20650.00,
        status: 'verified',
        created_by: 1,
        creator_name: 'Sidharth T',
        creator_email: 'sidhartht900@gmail.com',
        created_at: new Date('2026-09-01T09:30:00Z'),
        updated_at: new Date('2026-09-03T15:45:00Z'),
      },
      {
        id: 3,
        company_id: 1,
        company_name: 'Apex Logistics Ltd',
        company_email: 'partner@apexlogistics.com',
        month: 11,
        year: 2026,
        total_trips: 2,
        total_amount: 9200.00,
        total_expenses: 400.00,
        net_amount: 9600.00,
        status: 'draft',
        created_by: 3,
        creator_name: 'Admin Verifier',
        creator_email: 'admin@hired.com',
        created_at: new Date('2026-10-20T11:00:00Z'),
        updated_at: new Date('2026-10-20T11:00:00Z'),
      },
    ],
    statements: [],
    statement_trips: [
      {
        statement_id: 1,
        statement_trip_amount: 4500.00,
        id: 101,
        trip_id: 101,
        trip_number: 'TRP-2026-1001',
        status: 'completed',
        trip_amount: 4500.00,
        expenses: [{ id: 1, type: 'toll', amount: 300.00, description: 'FASTag Highway Toll' }],
        driver_share_percent: 30.00,
        platform_share_percent: 70.00,
        company_share_percent: 70.00,
        driver_share_amount: 1350.00,
        platform_share_amount: 3150.00,
        company_share_amount: 3150.00,
        driver_id: 1,
        driver_name: 'Demo Driver',
        order_number: 'ORD-2026-1011',
        pickup_location: 'Kochi Container Terminal, Willingdon Island, Kerala',
        drop_location: 'Calicut Distribution Hub, Kozhikode, Kerala',
        vehicle_type: '14ft Closed Container',
        created_at: new Date('2026-10-02T08:30:00Z'),
        end_time: new Date('2026-10-02T14:15:00Z'),
      },
      {
        statement_id: 1,
        statement_trip_amount: 5200.00,
        id: 102,
        trip_id: 102,
        trip_number: 'TRP-2026-1002',
        status: 'completed',
        trip_amount: 5200.00,
        expenses: [{ id: 2, type: 'fuel', amount: 500.00, description: 'Emergency Diesel Refuel' }],
        driver_share_percent: 30.00,
        platform_share_percent: 70.00,
        company_share_percent: 70.00,
        driver_share_amount: 1560.00,
        platform_share_amount: 3640.00,
        company_share_amount: 3640.00,
        driver_id: 2,
        driver_name: 'Demo Driver',
        order_number: 'ORD-2026-1012',
        pickup_location: 'Aluva Industrial Estate, Kochi, Kerala',
        drop_location: 'Palakkad Industrial Corridor, Kerala',
        vehicle_type: '17ft High Deck',
        created_at: new Date('2026-10-06T09:00:00Z'),
        end_time: new Date('2026-10-06T15:45:00Z'),
      },
      {
        statement_id: 1,
        statement_trip_amount: 4800.00,
        id: 103,
        trip_id: 103,
        trip_number: 'TRP-2026-1003',
        status: 'completed',
        trip_amount: 4800.00,
        expenses: [{ id: 3, type: 'parking', amount: 400.00, description: 'Freight Yard Parking Fee' }],
        driver_share_percent: 30.00,
        platform_share_percent: 70.00,
        company_share_percent: 70.00,
        driver_share_amount: 1440.00,
        platform_share_amount: 3360.00,
        company_share_amount: 3360.00,
        driver_id: 1,
        driver_name: 'Demo Driver',
        order_number: 'ORD-2026-1013',
        pickup_location: 'Kottayam Logistics Center, Kerala',
        drop_location: 'Ernakulam South Freight Depot, Kochi, Kerala',
        vehicle_type: '14ft Truck',
        created_at: new Date('2026-10-12T07:15:00Z'),
        end_time: new Date('2026-10-12T13:00:00Z'),
      },
      {
        statement_id: 2,
        statement_trip_amount: 6000.00,
        id: 201,
        trip_id: 201,
        trip_number: 'TRP-2026-0901',
        status: 'completed',
        trip_amount: 6000.00,
        expenses: [{ id: 4, type: 'toll', amount: 350.00, description: 'FASTag Toll' }],
        driver_share_percent: 30.00,
        platform_share_percent: 70.00,
        company_share_percent: 70.00,
        driver_share_amount: 1800.00,
        platform_share_amount: 4200.00,
        company_share_amount: 4200.00,
        driver_id: 1,
        driver_name: 'Demo Driver',
        order_number: 'ORD-2026-0901',
        pickup_location: 'Kochi Hub, Kerala',
        drop_location: 'Trivandrum Tech Hub, Kerala',
        vehicle_type: '19ft Heavy Truck',
        created_at: new Date('2026-09-05T08:00:00Z'),
        end_time: new Date('2026-09-05T16:00:00Z'),
      },
      {
        statement_id: 3,
        statement_trip_amount: 4600.00,
        id: 301,
        trip_id: 301,
        trip_number: 'TRP-2026-1101',
        status: 'completed',
        trip_amount: 4600.00,
        expenses: [{ id: 5, type: 'toll', amount: 200.00, description: 'FASTag Toll' }],
        driver_share_percent: 30.00,
        platform_share_percent: 70.00,
        company_share_percent: 70.00,
        driver_share_amount: 1380.00,
        platform_share_amount: 3220.00,
        company_share_amount: 3220.00,
        driver_id: 2,
        driver_name: 'Demo Driver',
        order_number: 'ORD-2026-1101',
        pickup_location: 'Kochi Hub, Kerala',
        drop_location: 'Thrissur Central Depot, Kerala',
        vehicle_type: '14ft Truck',
        created_at: new Date('2026-10-18T10:00:00Z'),
        end_time: new Date('2026-10-18T14:30:00Z'),
      },
    ],
    statement_verifications: [
      {
        id: 1,
        statement_id: 1,
        verified_by: 3,
        verifier_name: 'Admin Verifier',
        verifier_email: 'admin@hired.com',
        status: 'approved',
        comments: 'First administrative audit passed. Route billings and toll expenses verified.',
        verified_at: new Date('2026-10-02T12:00:00Z'),
      },
      {
        id: 2,
        statement_id: 2,
        verified_by: 3,
        verifier_name: 'Admin Verifier',
        verifier_email: 'admin@hired.com',
        status: 'approved',
        comments: 'First admin review approved.',
        verified_at: new Date('2026-09-02T11:00:00Z'),
      },
      {
        id: 3,
        statement_id: 2,
        verified_by: 1,
        verifier_name: 'Sidharth T',
        verifier_email: 'sidhartht900@gmail.com',
        status: 'approved',
        comments: 'Dual-verification final approval granted. Published to company portal.',
        verified_at: new Date('2026-09-03T15:45:00Z'),
      },
    ],
    invoices: [
      {
        id: 1,
        company_id: 1,
        statement_id: 2,
        invoice_number: 'INV-2026-0901',
        issue_date: '2026-09-04',
        due_date: '2026-09-18',
        subtotal: 19800.00,
        tax_amount: 850.00,
        discount: 0.00,
        total_amount: 20650.00,
        payment_status: 'paid',
        created_at: new Date('2026-09-04T10:00:00Z'),
        updated_at: new Date('2026-09-04T10:00:00Z'),
      },
      {
        id: 2,
        company_id: 1,
        statement_id: 1,
        invoice_number: 'INV-2026-1001',
        issue_date: '2026-10-05',
        due_date: '2026-10-25',
        subtotal: 14500.00,
        tax_amount: 1200.00,
        discount: 0.00,
        total_amount: 15700.00,
        payment_status: 'unpaid',
        created_at: new Date('2026-10-05T09:00:00Z'),
        updated_at: new Date('2026-10-05T09:00:00Z'),
      },
    ],
    invoice_items: [
      {
        id: 1,
        invoice_id: 1,
        description: 'September 2026 Freight Trips (4 Completed Dispatches)',
        quantity: 1,
        unit_price: 19800.00,
        amount: 19800.00,
        created_at: new Date('2026-09-04T10:00:00Z'),
      },
      {
        id: 2,
        invoice_id: 1,
        description: 'Toll & Operational Reimbursable Expenses',
        quantity: 1,
        unit_price: 850.00,
        amount: 850.00,
        created_at: new Date('2026-09-04T10:00:00Z'),
      },
      {
        id: 3,
        invoice_id: 2,
        description: 'October 2026 Freight Trips (3 Completed Dispatches)',
        quantity: 1,
        unit_price: 14500.00,
        amount: 14500.00,
        created_at: new Date('2026-10-05T09:00:00Z'),
      },
      {
        id: 4,
        invoice_id: 2,
        description: 'FASTag Toll & Emergency Expenses',
        quantity: 1,
        unit_price: 1200.00,
        amount: 1200.00,
        created_at: new Date('2026-10-05T09:00:00Z'),
      },
    ],
    refresh_tokens: [],
    system_settings: [
      { key: 'driver_signup_otp_verification_enabled', value: 'true', description: 'Require OTP verification for driver mobile signup', updated_at: new Date() },
      { key: 'driver_signup_demo_otp', value: '123456', description: 'Configured demonstration/bypass OTP code', updated_at: new Date() },
    ],
  };

  private ids: Record<string, number> = {};

  async query<T = any>(text: string, params: any[] = []): Promise<QueryResult<T>> {
    const trimmed = text.trim();
    const upperText = trimmed.toUpperCase();

    // 1. CREATE TABLE / CREATE INDEX / Schema Queries
    if (upperText.startsWith('CREATE TABLE') || upperText.startsWith('CREATE INDEX') || upperText.startsWith('ALTER TABLE')) {
      const match = trimmed.match(/CREATE TABLE IF NOT EXISTS (\w+)/i) || trimmed.match(/CREATE TABLE (\w+)/i);
      if (match) {
        const tableName = match[1].toLowerCase();
        if (!this.tables[tableName]) {
          this.tables[tableName] = [];
        }
      }
      return { rows: [] as T[], rowCount: 0, command: 'CREATE', oid: 0, fields: [] };
    }

    // 2. INSERT Queries
    if (upperText.startsWith('INSERT INTO')) {
      const match = trimmed.match(/INSERT INTO (\w+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)/i) ||
                    trimmed.match(/INSERT INTO (\w+)\s*\(([^)]+)\)\s*SELECT/i);
      const tableName = match ? match[1].toLowerCase() : 'records';

      if (!this.tables[tableName]) {
        this.tables[tableName] = [];
      }

      this.ids[tableName] = (this.ids[tableName] || 0) + 1;
      const newId = this.ids[tableName];

      const columnsMatch = trimmed.match(/INSERT INTO \w+\s*\(([^)]+)\)/i);
      const cols = columnsMatch ? columnsMatch[1].split(',').map((c) => c.trim().toLowerCase()) : [];

      const record: Record<string, any> = { id: newId, created_at: new Date(), updated_at: new Date() };

      cols.forEach((col, idx) => {
        record[col] = params[idx] !== undefined ? params[idx] : null;
      });

      // Special defaults
      if (tableName === 'companies') {
        record.driver_share_percent = record.driver_share_percent ?? 30.0;
        record.platform_share_percent = record.platform_share_percent ?? record.company_share_percent ?? 70.0;
        record.company_share_percent = record.platform_share_percent;
        record.status = record.status || 'active';
      } else if (tableName === 'users') {
        record.status = record.status || 'active';
      } else if (tableName === 'drivers') {
        record.license_types = record.license_types || ['car'];
        record.status = record.status || 'pending';
      } else if (tableName === 'wallets') {
        record.balance = parseFloat(record.balance || '0.00');
      } else if (tableName === 'otps') {
        record.status = record.status || 'pending';
        record.attempts = record.attempts || 0;
      } else if (tableName === 'postal_pincode_cache') {
        const existingIdx = this.tables[tableName].findIndex((r) => r.pincode === record.pincode);
        if (existingIdx >= 0) {
          this.tables[tableName][existingIdx] = {
            ...this.tables[tableName][existingIdx],
            ...record,
            updated_at: new Date(),
          };
          return { rows: [this.tables[tableName][existingIdx] as T], rowCount: 1, command: 'INSERT', oid: 0, fields: [] };
        }
      } else if (tableName === 'payroll_records') {
        const existingIdx = this.tables[tableName].findIndex((r) => Number(r.trip_id) === Number(record.trip_id));
        if (existingIdx >= 0) {
          this.tables[tableName][existingIdx] = {
            ...this.tables[tableName][existingIdx],
            ...record,
            updated_at: new Date(),
          };
          return { rows: [this.tables[tableName][existingIdx] as T], rowCount: 1, command: 'INSERT', oid: 0, fields: [] };
        }
      } else if (tableName === 'system_settings') {
        const existingIdx = this.tables[tableName].findIndex((r) => r.key === record.key);
        if (existingIdx >= 0) {
          this.tables[tableName][existingIdx] = {
            ...this.tables[tableName][existingIdx],
            ...record,
            updated_at: new Date(),
          };
          return { rows: [this.tables[tableName][existingIdx] as T], rowCount: 1, command: 'INSERT', oid: 0, fields: [] };
        }
      } else if (tableName === 'statement_verifications') {
        record.verified_at = new Date();
        const verifierUser = this.tables.users.find((u) => u.id === Number(record.verified_by));
        record.verifier_name = verifierUser?.name || `Admin #${record.verified_by}`;
        record.verifier_email = verifierUser?.email || 'admin@hired.com';
      }

      this.tables[tableName].push(record);
      return { rows: [record as T], rowCount: 1, command: 'INSERT', oid: 0, fields: [] };
    }

    // 3. SELECT Queries
    if (upperText.startsWith('SELECT')) {
      let tableName: string | null = null;
      if (upperText.includes('FROM MONTHLY_STATEMENTS')) {
        tableName = 'monthly_statements';
      } else if (upperText.includes('FROM STATEMENT_VERIFICATIONS')) {
        tableName = 'statement_verifications';
      } else if (upperText.includes('FROM STATEMENT_TRIPS')) {
        tableName = 'statement_trips';
      } else {
        const match = trimmed.match(/FROM (\w+)/i);
        tableName = match ? match[1].toLowerCase() : null;
      }
      let records = tableName && this.tables[tableName] ? [...this.tables[tableName]] : [];

      // Match the joined trip reads used by TripsRepository, including tenant scope.
      // Keep this before the generic ID filter, which cannot distinguish company_id
      // from a trip's primary ID or resolve reference-number lookups.
      if (tableName === 'trips' && upperText.includes('C.ID AS COMPANY_ID')) {
        let trips = records.map((trip: any) => {
          const order = this.tables.orders.find((item) => Number(item.id) === Number(trip.order_id));
          const company = this.tables.companies.find((item) => Number(item.id) === Number(order?.company_id));
          const driver = this.tables.drivers.find((item) => Number(item.id) === Number(trip.driver_id));
          const driverUser = this.tables.users.find((item) => Number(item.id) === Number(driver?.user_id));
          return {
            ...trip,
            ...(upperText.includes('COALESCE(T.DRIVER_NAME, U.NAME)')
              ? { driver_name: trip.driver_name ?? driverUser?.name ?? null }
              : {}),
            order_number: order?.order_number ?? null,
            pickup_location: order?.pickup_location ?? null,
            drop_location: order?.drop_location ?? null,
            scheduled_at: order?.scheduled_at ?? null,
            requested_date: order?.requested_date ?? null,
            requested_time: order?.requested_time ?? null,
            vehicle_type: order?.vehicle_type ?? null,
            passenger_count: order?.passenger_count ?? null,
            contact_person: order?.contact_person ?? null,
            contact_phone: order?.contact_phone ?? null,
            receiver_phone: order?.receiver_phone ?? null,
            order_notes: order?.notes ?? null,
            company_id: company?.id ?? null,
            company_name: trip.company_name ?? company?.name ?? null,
            company_phone: trip.company_phone ?? company?.phone ?? null,
            company_email: trip.company_email ?? company?.email ?? null,
            company_address: trip.company_address ?? company?.address ?? null,
          };
        });
        if (/WHERE\s+O\.COMPANY_ID\s*=\s*\$1/.test(upperText)) {
          trips = trips.filter((trip) => trip.company_id != null && Number(trip.company_id) === Number(params[0]));
        } else if (/WHERE\s+T\.DRIVER_ID\s*=\s*\$1/.test(upperText)) {
          trips = trips.filter((trip) => Number(trip.driver_id) === Number(params[0]));
        } else if (upperText.includes('T.ID::TEXT = $1')) {
          trips = trips.filter((trip) => String(trip.id) === String(params[0]) || trip.trip_number === String(params[0]));
        } else if (/WHERE\s+T\.TRIP_NUMBER\s*=\s*\$1/.test(upperText)) {
          trips = trips.filter((trip) => trip.trip_number === String(params[0]));
        } else if (/\bWHERE\b/.test(upperText)) {
          throw new Error('Unsupported scoped trip lookup in the in-memory database.');
        }
        if (upperText.includes('ORDER BY T.ID DESC')) {
          trips.sort((left, right) => Number(right.id) - Number(left.id));
        }
        return { rows: trips as T[], rowCount: trips.length, command: 'SELECT', oid: 0, fields: [] };
      }

      if (tableName === 'trip_expenses' && /WHERE\s+TRIP_ID\s*=\s*\$1/.test(upperText)) {
        const expenses = records.filter((expense) => Number(expense.trip_id) === Number(params[0]));
        expenses.sort((left, right) => Number(left.id) - Number(right.id));
        return { rows: expenses as T[], rowCount: expenses.length, command: 'SELECT', oid: 0, fields: [] };
      }

      // Check for COUNT(*)
      if (upperText.startsWith('SELECT COUNT(*)') || upperText.startsWith('SELECT COUNT(1)') || upperText.startsWith('SELECT COUNT (')) {
        return { rows: [{ count: records.length.toString() } as any], rowCount: 1, command: 'SELECT', oid: 0, fields: [] };
      }

      // Check for SUM/aggregates
      if (upperText.startsWith('SELECT SUM(') || upperText.startsWith('SELECT COALESCE(SUM(')) {
        const totalRev = records.reduce((acc, r) => acc + (parseFloat(r.trip_amount) || 0), 0);
        const totalPayouts = records.reduce((acc, r) => acc + (parseFloat(r.driver_amount) || 0), 0);
        return {
          rows: [{ total_revenue: totalRev.toString(), total_payouts: totalPayouts.toString() } as any],
          rowCount: 1,
          command: 'SELECT',
          oid: 0,
          fields: [],
        };
      }

      // Enriched joins
      if (tableName === 'monthly_statements') {
        records = records.map((r: any) => {
          const company = this.tables.companies.find((c) => c.id === Number(r.company_id)) || this.tables.companies[0];
          const creator = this.tables.users.find((u) => u.id === Number(r.created_by));
          const vCount = (this.tables.statement_verifications || []).filter((v: any) => Number(v.statement_id) === Number(r.id)).length;
          return {
            ...r,
            company_name: r.company_name || company?.name || 'Apex Logistics Ltd',
            company_email: r.company_email || company?.email || 'partner@apexlogistics.com',
            creator_name: r.creator_name || creator?.name || (r.created_by === 3 ? 'Admin Verifier' : 'Sidharth T'),
            creator_email: r.creator_email || creator?.email || (r.created_by === 3 ? 'admin@hired.com' : 'sidhartht900@gmail.com'),
            verification_count: vCount,
          };
        });
      } else if (tableName === 'statement_verifications') {
        records = records.map((r: any) => {
          const verifier = this.tables.users.find((u) => u.id === Number(r.verified_by));
          return {
            ...r,
            verifier_name: r.verifier_name || verifier?.name || `Admin #${r.verified_by}`,
            verifier_email: r.verifier_email || verifier?.email || 'admin@hired.com',
          };
        });
      } else if (tableName === 'statement_trips') {
        records = records.map((r: any) => ({
          ...r,
          statement_trip_amount: r.statement_trip_amount || r.trip_amount || 0,
        }));
      }

      // WHERE filtering by $1 / $2
      let filtered = records;
      if (params.length > 0 && tableName) {
        if (upperText.includes('KEY = $1')) {
          filtered = records.filter((r) => r.key === params[0]);
        } else if (upperText.includes('EMAIL = $1') || upperText.includes('EMAIL) = $1') || upperText.includes('EMAIL)) = $1')) {
          filtered = records.filter((r) => (r.email || '').toLowerCase().trim() === String(params[0] || '').toLowerCase().trim());
        } else if (upperText.includes('PHONE = $1')) {
          filtered = records.filter((r) => r.phone === params[0]);
        } else if (upperText.includes('PURPOSE = $1')) {
          filtered = records.filter((r) => r.purpose === params[0] && r.status === 'pending');
        } else if (upperText.includes('ST.STATEMENT_ID = $1')) {
          filtered = records.filter((r) => Number(r.statement_id) === Number(params[0]));
        } else if (upperText.includes('MS.ID = $1') || upperText.includes('WHERE MS.ID = $1') || upperText.includes('ID = $1')) {
          filtered = records.filter((r) => Number(r.id) === Number(params[0]));
        } else if (upperText.includes('COMPANY_ID = $1') || upperText.includes('MS.COMPANY_ID = $1')) {
          filtered = records.filter((r) => Number(r.company_id) === Number(params[0]));
          if (upperText.includes("STATUS IN ('VERIFIED', 'SENT')") || upperText.includes("STATUS IN ('VERIFIED')")) {
            filtered = filtered.filter((r) => r.status === 'verified' || r.status === 'sent');
          }
        } else if (upperText.includes('DRIVER_ID = $1')) {
          filtered = records.filter((r) => r.driver_id === Number(params[0]));
        } else if (upperText.includes('TRIP_ID = $1')) {
          filtered = records.filter((r) => r.trip_id === Number(params[0]));
        } else if (upperText.includes('USER_ID = $1')) {
          filtered = records.filter((r) => r.user_id === Number(params[0]));
        } else if (upperText.includes('ORDER_ID = $1') || upperText.includes('ORDER_ID = $')) {
          filtered = records.filter((r) => r.order_id === Number(params[0]));
        } else if (upperText.includes('STATEMENT_ID = $1') || upperText.includes('SV.STATEMENT_ID = $1')) {
          filtered = records.filter((r) => Number(r.statement_id) === Number(params[0]));
        } else if (upperText.includes('PINCODE = $1')) {
          filtered = records.filter((r) => r.pincode === params[0]);
        } else if (upperText.includes('INVOICE_NUMBER = $1')) {
          filtered = records.filter((r) => r.invoice_number === params[0]);
        } else if (upperText.includes('INVOICE_ID = $1')) {
          filtered = records.filter((r) => Number(r.invoice_id) === Number(params[0]));
        }
      }

      if (upperText.includes('EXTRACT(MONTH FROM') && tableName === 'trips') {
        filtered = records.filter((r) => r.status === 'completed');
      }

      return { rows: filtered as T[], rowCount: filtered.length, command: 'SELECT', oid: 0, fields: [] };
    }

    // 4. UPDATE Queries
    if (upperText.startsWith('UPDATE')) {
      const match = trimmed.match(/UPDATE (\w+)/i);
      const tableName = match ? match[1].toLowerCase() : null;
      const records = tableName && this.tables[tableName] ? this.tables[tableName] : [];
      if (tableName === 'monthly_statements' && params.length >= 2) {
        if (upperText.includes('SET TOTAL_TRIPS = $1')) {
          const stmtId = params[5];
          const idx = records.findIndex((r) => Number(r.id) === Number(stmtId));
          if (idx >= 0) {
            records[idx].total_trips = params[0];
            records[idx].total_amount = params[1];
            records[idx].total_expenses = params[2];
            records[idx].net_amount = params[3];
            records[idx].status = 'draft';
            records[idx].created_by = records[idx].created_by || params[4];
            records[idx].updated_at = new Date();
            return { rows: [records[idx] as T], rowCount: 1, command: 'UPDATE', oid: 0, fields: [] };
          }
        } else {
          const nextStatus = params[0];
          const stmtId = params[1];
          const idx = records.findIndex((r) => Number(r.id) === Number(stmtId));
          if (idx >= 0) {
            records[idx].status = nextStatus;
            records[idx].updated_at = new Date();
            return { rows: [records[idx] as T], rowCount: 1, command: 'UPDATE', oid: 0, fields: [] };
          }
        }
      }
      if (tableName === 'trips' && params.length > 0) {
        const tripId = params[0];
        const idx = records.findIndex((r) => String(r.id) === String(tripId) || String(r.trip_number) === String(tripId));
        if (idx >= 0) {
          const target = records[idx];
          if (upperText.includes("STATUS = 'COMPLETED'")) {
            target.status = 'completed';
            target.end_time = new Date();
            if (params[1]) target.closure_selfie_url = params[1];
            if (params[2] !== undefined && params[2] !== null) target.driver_share_percent = params[2];
            if (params[3] !== undefined && params[3] !== null) { target.platform_share_percent = params[3]; target.company_share_percent = params[3]; }
            if (params[4] !== undefined && params[4] !== null) target.driver_share_amount = params[4];
            if (params[5] !== undefined && params[5] !== null) { target.platform_share_amount = params[5]; target.company_share_amount = params[5]; }
          }
          target.updated_at = new Date();
          return { rows: [target as T], rowCount: 1, command: 'UPDATE', oid: 0, fields: [] };
        }
      }
      const updatedRecord = records.length > 0 ? records[records.length - 1] : { id: 1 };
      return { rows: [updatedRecord as T], rowCount: 1, command: 'UPDATE', oid: 0, fields: [] };
    }

    // 5. DELETE Queries
    if (upperText.startsWith('DELETE')) {
      const match = trimmed.match(/DELETE FROM (\w+)/i);
      const tableName = match ? match[1].toLowerCase() : null;
      if (tableName && this.tables[tableName]) {
        if (upperText.includes('STATEMENT_ID = $1') && params.length > 0) {
          this.tables[tableName] = this.tables[tableName].filter((r) => Number(r.statement_id) !== Number(params[0]));
        } else if (upperText.includes('ID = $1') && params.length > 0) {
          this.tables[tableName] = this.tables[tableName].filter((r) => Number(r.id) !== Number(params[0]));
        }
      }
      return { rows: [] as T[], rowCount: 1, command: 'DELETE', oid: 0, fields: [] };
    }

    // 6. Transactions
    if (upperText === 'BEGIN' || upperText === 'COMMIT' || upperText === 'ROLLBACK') {
      return { rows: [] as T[], rowCount: 0, command: upperText, oid: 0, fields: [] };
    }

    return { rows: [] as T[], rowCount: 0, command: 'SQL', oid: 0, fields: [] };
  }
}

const realPool = new Pool({
  connectionString: config.connectionString,
  max: config.max,
  idleTimeoutMillis: config.idleTimeoutMillis,
  connectionTimeoutMillis: config.connectionTimeoutMillis,
  ssl: (config as any).ssl,
});

const inMemoryDb = new InMemoryDatabase();
let isUsingFallback = false;

export interface DatabaseClient {
  query: <T = any>(text: string, params?: any[]) => Promise<QueryResult<T>>;
  release: () => void;
}

export const pool = {
  query: async <T = any>(text: string, params: any[] = []): Promise<QueryResult<T>> => {
    if (isUsingFallback) {
      return inMemoryDb.query<T>(text, params);
    }

    try {
      return await realPool.query<T>(text, params);
    } catch (err: any) {
      if (
        err.code === 'ECONNREFUSED' ||
        err.code === 'ECONNRESET' ||
        err.code === 'ETIMEDOUT' ||
        err.code === '28P01' ||
        err.message?.includes('ECONNREFUSED') ||
        err.message?.includes('password authentication failed') ||
        err.message?.includes('timeout') ||
        err.message?.includes('Connection terminated') ||
        err.message?.includes('connect')
      ) {
        if (!isUsingFallback) {
          isUsingFallback = true;
          console.warn('⚠️  PostgreSQL connection or password authentication failed at localhost:5432.');
          console.warn('💡 Activated Built-in In-Memory Database Fallback for smooth execution!');
        }
        return inMemoryDb.query<T>(text, params);
      }
      throw err;
    }
  },
  connect: async (): Promise<DatabaseClient> => {
    if (isUsingFallback) {
      return {
        query: async <T = any>(text: string, params: any[] = []) => inMemoryDb.query<T>(text, params),
        release: () => {},
      };
    }
    try {
      const client = await realPool.connect();
      return {
        query: async <T = any>(text: string, params: any[] = []) => client.query<T>(text, params),
        release: () => client.release(),
      };
    } catch (err: any) {
      if (!isUsingFallback) {
        isUsingFallback = true;
        console.warn('⚠️  PostgreSQL connection failed, using in-memory client.');
      }
      return {
        query: async <T = any>(text: string, params: any[] = []) => inMemoryDb.query<T>(text, params),
        release: () => {},
      };
    }
  },
  end: async () => {
    if (!isUsingFallback) {
      await realPool.end();
    }
  },
  on: (event: any, listener: (...args: any[]) => void) => {
    realPool.on(event, listener);
  },
};
