-- Migration 010: System Settings Table
-- Stores global system configuration flags such as driver OTP verification toggle and demo OTP content.

CREATE TABLE IF NOT EXISTS system_settings (
  key VARCHAR(100) PRIMARY KEY,
  value TEXT NOT NULL,
  description TEXT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed default settings
INSERT INTO system_settings (key, value, description)
VALUES 
  ('driver_signup_otp_verification_enabled', 'false', 'Require OTP verification for driver mobile signup. When disabled, strict mode is off and demo/test OTP is enabled.'),
  ('driver_signup_demo_otp', '123456', 'Configured demonstration/bypass OTP code when verification is disabled'),
  ('company_otp_verification_enabled', 'false', 'Require OTP verification for company forgot and reset password flow. When disabled, strict mode is off and demo/test OTP is enabled.'),
  ('company_demo_otp', '123456', 'Configured demonstration/bypass OTP code for company password reset when verification is disabled')
ON CONFLICT (key) DO NOTHING;
