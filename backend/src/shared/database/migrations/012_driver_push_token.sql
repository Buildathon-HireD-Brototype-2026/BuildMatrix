-- Migration 012: Add expo push notification token to drivers table
-- Used to send KYC approval/rejection push notifications via Expo Push API

ALTER TABLE drivers
  ADD COLUMN IF NOT EXISTS expo_push_token TEXT DEFAULT NULL;

COMMENT ON COLUMN drivers.expo_push_token IS 'Expo push notification token registered from the driver mobile app';
