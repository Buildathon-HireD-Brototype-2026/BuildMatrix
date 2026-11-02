-- Migration 034: Disable strict mode / turn on OTP bypass mode by default
INSERT INTO system_settings (key, value, description)
VALUES 
  ('driver_signup_otp_verification_enabled', 'false', 'Require OTP verification for driver mobile signup. When disabled, strict mode is off and demo/test OTP is enabled.'),
  ('driver_signup_demo_otp', '123456', 'Configured demonstration/bypass OTP code when verification is disabled'),
  ('company_otp_verification_enabled', 'false', 'Require OTP verification for company forgot and reset password flow. When disabled, strict mode is off and demo/test OTP is enabled.'),
  ('company_demo_otp', '123456', 'Configured demonstration/bypass OTP code for company password reset when verification is disabled')
ON CONFLICT (key) DO UPDATE SET value = 'false';

UPDATE system_settings
SET value = 'false'
WHERE key IN ('driver_signup_otp_verification_enabled', 'company_otp_verification_enabled');
