import 'dotenv/config';
import { pool } from '../pool';
import { PasswordUtil } from '../../utils/password.util';

async function seed() {
  console.log('Seeding initial demo data...');
  const passwordHash = await PasswordUtil.hash('Password123');

  try {
    // 1. Seed Company
    let companyId: number;
    const existingCompany = await pool.query(
      `SELECT id FROM companies WHERE LOWER(TRIM(email)) = LOWER(TRIM('partner@apexlogistics.com'))`
    );
    if (existingCompany.rows.length > 0) {
      companyId = existingCompany.rows[0].id;
      console.log(`ℹ️ Apex Logistics company already exists (id: ${companyId})`);
    } else {
      const compRes = await pool.query(
        `INSERT INTO companies (name, contact_name, email, phone, address, driver_share_percent, company_share_percent, platform_share_percent, status)
         VALUES ('Apex Logistics Ltd', 'John Doe', 'partner@apexlogistics.com', '+91 9876543210', '123 Tech Park, Bangalore', 30.00, 70.00, 70.00, 'active')
         RETURNING id`
      );
      companyId = compRes.rows[0].id;
      console.log(`✅ Seeded company: Apex Logistics Ltd (id: ${companyId})`);
    }

    // 2. Seed Admin 1 User
    const existingAdmin1 = await pool.query(
      `SELECT id FROM users WHERE LOWER(TRIM(email)) = LOWER(TRIM('admin1@hired.com')) AND role = 'admin'`
    );
    if (existingAdmin1.rows.length === 0) {
      await pool.query(
        `INSERT INTO users (name, email, phone, password_hash, role, status)
         VALUES ('Admin Verifier 1', 'admin1@hired.com', '+91 9999911111', $1, 'admin', 'active')`,
        [passwordHash]
      );
      console.log('✅ Seeded admin: Admin Verifier 1');
    } else {
      console.log('ℹ️ Admin Verifier 1 already exists');
    }

    // 3. Seed Admin 2 User
    const existingAdmin2 = await pool.query(
      `SELECT id FROM users WHERE LOWER(TRIM(email)) = LOWER(TRIM('admin2@hired.com')) AND role = 'admin'`
    );
    
    if (existingAdmin2.rows.length === 0) {
      await pool.query(
        `INSERT INTO users (name, email, phone, password_hash, role, status)
         VALUES ('Admin Verifier 2', 'admin2@hired.com', '+91 9999922222', $1, 'admin', 'active')`,
        [passwordHash]
      );
      console.log('✅ Seeded admin: Admin Verifier 2');
    } else {
      console.log('ℹ️ Admin Verifier 2 already exists');
    }

    // Admin 3 User (Sidharth T)
    const existingAdmin3 = await pool.query(
      `SELECT id FROM users WHERE LOWER(TRIM(email)) = LOWER(TRIM('sidhartht900@gmail.com')) AND role = 'admin'`
    );
    if (existingAdmin3.rows.length === 0) {
      await pool.query(
        `INSERT INTO users (name, email, phone, password_hash, role, status)
         VALUES ('Sidharth T', 'sidhartht900@gmail.com', '8848096745', $1, 'admin', 'active')`,
        [passwordHash]
      );
      console.log('✅ Seeded admin: Sidharth T');
    } else {
      console.log('ℹ️ Sidharth T already exists');
    }

    // Admin 4 User (Abdul Fathah)
    const existingAdmin4 = await pool.query(
      `SELECT id FROM users WHERE LOWER(TRIM(email)) = LOWER(TRIM('abdulfathahmt313@gmail.com')) AND role = 'admin'`
    );
    if (existingAdmin4.rows.length === 0) {
      await pool.query(
        `INSERT INTO users (name, email, phone, password_hash, role, status)
         VALUES ('Abdul Fathah', 'abdulfathahmt313@gmail.com', '+91 9999933333', $1, 'admin', 'active')`,
        [passwordHash]
      );
      console.log('✅ Seeded admin: Abdul Fathah');
    } else {
      console.log('ℹ️ Abdul Fathah already exists');
    }

    // 4. Seed Partner User
    const existingPartner = await pool.query(
      `SELECT id FROM users WHERE LOWER(TRIM(email)) = LOWER(TRIM('partner@apexlogistics.com')) AND role = 'partner'`
    );
    if (existingPartner.rows.length === 0) {
      await pool.query(
        `INSERT INTO users (company_id, name, email, phone, password_hash, role, status)
         VALUES ($1, 'Apex Partner Account', 'partner@apexlogistics.com', '+91 9876543210', $2, 'partner', 'active')`,
        [companyId, passwordHash]
      );
      console.log('✅ Seeded partner: Apex Partner Account');
    } else {
      console.log('ℹ️ Apex Partner Account already exists');
    }

    // 4. Seed Partner Fayiz Shukoor 
    const existingPartner2 = await pool.query(
      `SELECT id FROM users WHERE LOWER(TRIM(email)) = LOWER(TRIM('fayizshukoorkk@gmail.com')) AND role = 'partner'`
    );
    if (existingPartner2.rows.length === 0) {
      await pool.query(
        `INSERT INTO users (company_id, name, email, phone, password_hash, role, status)
         VALUES ($1, 'Brotco"s', 'fayizshukoorkk@gmail.com', '+91 9876543210', $2, 'partner', 'active')`,
        [companyId, passwordHash]
      );
      console.log('✅ Seeded partner: Brotco"s');
    } else {
      console.log('ℹ️ Brotco"s already exists');
    }

    // 5. Seed Driver User & Driver Profile
    let driverUserId: number;
    const existingDriverUser = await pool.query(
      `SELECT id FROM users WHERE role = 'driver' AND RIGHT(REGEXP_REPLACE(phone, '\\D', '', 'g'), 10) = '9888877777'`
    );
    if (existingDriverUser.rows.length > 0) {
      driverUserId = existingDriverUser.rows[0].id;
      await pool.query(
        `UPDATE users SET name = 'Verified Driver 1', email = 'driver1@hired.com', password_hash = $1, status = 'active' WHERE id = $2`,
        [passwordHash, driverUserId]
      );
      console.log(`ℹ️ Verified Driver 1 user already exists (id: ${driverUserId})`);
    } else {
      const driverUserRes = await pool.query(
        `INSERT INTO users (name, email, phone, password_hash, role, status)
         VALUES ('Verified Driver 1', 'driver1@hired.com', '+91 9888877777', $1, 'driver', 'active')
         RETURNING id`,
        [passwordHash]
      );
      driverUserId = driverUserRes.rows[0].id;
      console.log(`✅ Seeded driver user: Verified Driver 1 (id: ${driverUserId})`);
    }

    if (driverUserId) {
      let driverId: number;
      const existingDriver = await pool.query(
        `SELECT id FROM drivers WHERE user_id = $1`,
        [driverUserId]
      );
      if (existingDriver.rows.length > 0) {
        driverId = existingDriver.rows[0].id;
        await pool.query(
          `UPDATE drivers SET status = 'active' WHERE id = $1`,
          [driverId]
        );
        console.log(`ℹ️ Driver profile already exists (id: ${driverId})`);
      } else {
        const driverRes = await pool.query(
          `INSERT INTO drivers (user_id, date_of_birth, license_number, license_expiry, license_types, status)
           VALUES ($1, '1992-05-15', 'DL-1420110012345', '2030-12-31', '{car,bike}', 'active')
           RETURNING id`,
          [driverUserId]
        );
        driverId = driverRes.rows[0].id;
        console.log(`✅ Seeded driver profile (id: ${driverId})`);
      }

      if (driverId) {
        // Auto-create Wallet
        const existingWallet = await pool.query(
          `SELECT id FROM wallets WHERE driver_id = $1`,
          [driverId]
        );
        if (existingWallet.rows.length === 0) {
          await pool.query(
            `INSERT INTO wallets (driver_id, balance) VALUES ($1, 1500.00)`,
            [driverId]
          );
          console.log(`✅ Seeded driver wallet for driver id ${driverId}`);
        } else {
          console.log(`ℹ️ Driver wallet already exists for driver id ${driverId}`);
        }
      }
    }

    // 6. Seed / ensure system settings (Strict mode OFF / OTP bypass enabled with demo OTP 123456)
    await pool.query(
      `INSERT INTO system_settings (key, value, description)
       VALUES 
         ('driver_signup_otp_verification_enabled', 'false', 'Require OTP verification for driver mobile signup. When disabled, strict mode is off and demo/test OTP is enabled.'),
         ('driver_signup_demo_otp', '123456', 'Configured demonstration/bypass OTP code when verification is disabled'),
         ('company_otp_verification_enabled', 'false', 'Require OTP verification for company forgot and reset password flow. When disabled, strict mode is off and demo/test OTP is enabled.'),
         ('company_demo_otp', '123456', 'Configured demonstration/bypass OTP code for company password reset when verification is disabled')
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`
    );
    console.log('✅ Configured system settings: Strict OTP mode disabled (Bypass active with OTP 123456)');

    console.log('✅ Database Seeding Completed Successfully!');
  } catch (error) {
    console.error('❌ Seeding Error:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

seed();
