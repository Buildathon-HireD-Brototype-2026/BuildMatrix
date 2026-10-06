import 'dotenv/config';
import { pool } from '../pool';
import { PasswordUtil } from '../../utils/password.util';

async function seed() {
  console.log('Seeding initial demo data...');
  const passwordHash = await PasswordUtil.hash('password123');

  try {
    // 1. Seed Company
    const compRes = await pool.query(
      `INSERT INTO companies (name, contact_name, email, phone, address, driver_share_percent, company_share_percent)
       VALUES ('Apex Logistics Ltd', 'John Doe', 'partner@apexlogistics.com', '+91 9876543210', '123 Tech Park, Bangalore', 30.00, 70.00)
       ON CONFLICT DO NOTHING RETURNING id`
    );
    const companyId = compRes.rows[0]?.id || 1;

    // 2. Seed Admin 1 User
    await pool.query(
      `INSERT INTO users (name, email, phone, password_hash, role, status)
       VALUES ('Admin Verifier 1', 'admin1@hired.com', '+91 9999911111', $1, 'admin', 'active')
       ON CONFLICT (email) DO NOTHING`,
      [passwordHash]
    );

    // 3. Seed Admin 2 User
    await pool.query(
      `INSERT INTO users (name, email, phone, password_hash, role, status)
       VALUES ('Admin Verifier 2', 'admin2@hired.com', '+91 9999922222', $1, 'admin', 'active')
       ON CONFLICT (email) DO NOTHING`,
      [passwordHash]
    );

    // 4. Seed Partner User
    await pool.query(
      `INSERT INTO users (company_id, name, email, phone, password_hash, role, status)
       VALUES ($1, 'Apex Partner Account', 'partner@apexlogistics.com', '+91 9876543210', $2, 'partner', 'active')
       ON CONFLICT (email) DO NOTHING`,
      [companyId, passwordHash]
    );

    // 5. Seed Driver User & Driver Profile
    const driverUserRes = await pool.query(
      `INSERT INTO users (name, email, phone, password_hash, role, status)
       VALUES ('Verified Driver 1', 'driver1@hired.com', '+91 9888877777', $1, 'driver', 'active')
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [passwordHash]
    );
    const driverUserId = driverUserRes.rows[0]?.id;

    if (driverUserId) {
      const driverRes = await pool.query(
        `INSERT INTO drivers (user_id, date_of_birth, license_number, license_expiry, license_types, status)
         VALUES ($1, '1992-05-15', 'DL-1420110012345', '2030-12-31', '{car,bike}', 'active')
         ON CONFLICT (user_id) DO UPDATE SET status = 'active' RETURNING id`,
        [driverUserId]
      );
      const driverId = driverRes.rows[0]?.id;

      if (driverId) {
        // Auto-create Wallet
        await pool.query(
          `INSERT INTO wallets (driver_id, balance) VALUES ($1, 1500.00) ON CONFLICT (driver_id) DO NOTHING`,
          [driverId]
        );
      }
    }

    console.log('✅ Database Seeding Completed Successfully!');
  } catch (error) {
    console.error('❌ Seeding Error:', error);
  } finally {
    await pool.end();
  }
}

seed();
