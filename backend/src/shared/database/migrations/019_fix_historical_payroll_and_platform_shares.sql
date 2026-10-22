-- 019_fix_historical_payroll_and_platform_shares.sql
-- Repairs any historical payroll records and trip share columns that were persisted with 0.00
-- Recalculates driver earnings and platform share from immutable trips trip_amount and applied rate.

-- 1. Repair payroll_records
UPDATE payroll_records pr
   SET trip_amount = t.trip_amount,
       applied_rate = COALESCE(t.driver_share_percent, 30.00),
       driver_amount = ROUND(t.trip_amount * (COALESCE(t.driver_share_percent, 30.00) / 100.0), 2),
       company_amount = ROUND(t.trip_amount - ROUND(t.trip_amount * (COALESCE(t.driver_share_percent, 30.00) / 100.0), 2), 2),
       platform_amount = ROUND(t.trip_amount - ROUND(t.trip_amount * (COALESCE(t.driver_share_percent, 30.00) / 100.0), 2), 2),
       total_amount = t.trip_amount,
       updated_at = NOW()
  FROM trips t
 WHERE pr.trip_id = t.id
   AND t.trip_amount > 0
   AND (pr.driver_amount = 0 OR pr.platform_amount IS NULL OR pr.trip_amount = 0);

-- 2. Repair trips table share columns
UPDATE trips
   SET driver_share_amount = ROUND(trip_amount * (COALESCE(driver_share_percent, 30.00) / 100.0), 2),
       platform_share_amount = ROUND(trip_amount - ROUND(trip_amount * (COALESCE(driver_share_percent, 30.00) / 100.0), 2), 2),
       company_share_amount = ROUND(trip_amount - ROUND(trip_amount * (COALESCE(driver_share_percent, 30.00) / 100.0), 2), 2),
       updated_at = NOW()
 WHERE status = 'completed'
   AND trip_amount > 0
   AND (driver_share_amount = 0 OR platform_share_amount = 0 OR company_share_amount = 0);
