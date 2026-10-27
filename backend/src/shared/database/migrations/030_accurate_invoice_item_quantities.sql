-- Migration 030: Fix invoice item quantities and unit prices to match statement total_trips and expense counts
-- Ensures commercial freight invoices reflect actual completed trips and reimbursed expense claims.

-- 1. Update freight item quantity and unit_price matching statement total_trips
UPDATE invoice_items ii
   SET quantity = GREATEST(COALESCE(s.total_trips, 1), 1),
       unit_price = CASE 
         WHEN COALESCE(s.total_trips, 0) > 0 THEN ROUND(ii.amount / s.total_trips, 2)
         ELSE ii.amount
       END
  FROM invoices i
  JOIN monthly_statements s ON i.statement_id = s.id
 WHERE ii.invoice_id = i.id
   AND ii.description ILIKE '%Freight Dispatch%'
   AND s.total_trips > 1;

-- 2. Update expenses item quantity, description, and unit_price matching statement expense count
WITH stmt_expenses AS (
  SELECT st.statement_id, COUNT(te.id)::int AS exp_count
    FROM statement_trips st
    JOIN trip_expenses te ON te.trip_id = st.trip_id
   GROUP BY st.statement_id
)
UPDATE invoice_items ii
   SET quantity = GREATEST(COALESCE(se.exp_count, 1), 1),
       unit_price = CASE 
         WHEN COALESCE(se.exp_count, 0) > 0 THEN ROUND(ii.amount / se.exp_count, 2)
         ELSE ii.amount
       END,
       description = REGEXP_REPLACE(ii.description, '(\s*\(\d+.*?\)|\s*\(.*?\))?$', ' (' || se.exp_count || ' expense claims)')
  FROM invoices i
  JOIN stmt_expenses se ON i.statement_id = se.statement_id
 WHERE ii.invoice_id = i.id
   AND ii.description ILIKE '%Route Expenses%'
   AND se.exp_count > 0;
