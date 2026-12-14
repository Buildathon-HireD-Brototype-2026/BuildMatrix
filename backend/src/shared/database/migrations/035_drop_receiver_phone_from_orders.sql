-- Migration 035: Drop receiver_phone column from orders table
-- Destination contact is unified under pickup coordinator (contact_person, contact_phone).
-- receiver_phone is not captured or submitted by client applications.

ALTER TABLE orders DROP COLUMN IF EXISTS receiver_phone;
