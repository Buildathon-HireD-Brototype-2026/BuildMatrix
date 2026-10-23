-- 020_reconcile_driver_wallets_for_completed_trips.sql
-- Backfill and reconcile driver wallets and wallet_transactions for all historical completed trips.

-- 1. Ensure wallets exist for all drivers who have completed trips
INSERT INTO wallets (driver_id, balance, currency, status)
SELECT DISTINCT t.driver_id, 0.00, 'INR', 'active'
FROM trips t
WHERE t.status = 'completed'
  AND t.driver_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM wallets w WHERE w.driver_id = t.driver_id
  );

-- 2. Insert missing wallet transactions for completed trips that haven't been credited yet
INSERT INTO wallet_transactions (wallet_id, trip_id, transaction_type, amount, balance_after, description, created_at)
SELECT 
  w.id,
  t.id,
  'credit',
  COALESCE(t.driver_share_amount, ROUND(COALESCE(t.trip_amount, 0) * (COALESCE(t.driver_share_percent, 30.00) / 100.0), 2)),
  0.00,
  'Trip payout for #' || COALESCE(t.trip_number, t.id::text),
  COALESCE(t.end_time, t.updated_at, NOW())
FROM trips t
JOIN wallets w ON w.driver_id = t.driver_id
WHERE t.status = 'completed'
  AND (
    COALESCE(t.driver_share_amount, 0) > 0 
    OR (COALESCE(t.trip_amount, 0) > 0 AND COALESCE(t.driver_share_percent, 30.00) > 0)
  )
  AND NOT EXISTS (
    SELECT 1 
    FROM wallet_transactions wt 
    WHERE wt.trip_id = t.id 
      AND wt.transaction_type = 'credit'
  );

-- 3. Update balance_after in wallet_transactions to match cumulative sum per wallet
WITH running_calc AS (
  SELECT 
    id,
    SUM(CASE WHEN transaction_type = 'credit' THEN amount ELSE -amount END) OVER (
      PARTITION BY wallet_id 
      ORDER BY id ASC, created_at ASC
      ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    ) as calculated_balance_after
  FROM wallet_transactions
)
UPDATE wallet_transactions wt
SET balance_after = rc.calculated_balance_after
FROM running_calc rc
WHERE wt.id = rc.id;

-- 4. Recompute wallet balances accurately based on all credited and debited transactions
UPDATE wallets w
SET balance = COALESCE((
  SELECT SUM(CASE WHEN transaction_type = 'credit' THEN amount ELSE -amount END)
  FROM wallet_transactions wt
  WHERE wt.wallet_id = w.id
), 0.00),
updated_at = NOW()
WHERE w.driver_id IS NOT NULL;
