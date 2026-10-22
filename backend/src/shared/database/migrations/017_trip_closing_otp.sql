-- Migration 017: Add closing_otp to trips table for D-09 Trip Close via OTP
ALTER TABLE trips ADD COLUMN IF NOT EXISTS closing_otp VARCHAR(10);
