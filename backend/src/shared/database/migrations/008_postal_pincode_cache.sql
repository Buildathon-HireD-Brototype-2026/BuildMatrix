-- 008_postal_pincode_cache.sql
-- Caching table for Indian Postal PIN code resolution to prevent repeated external API calls

CREATE TABLE IF NOT EXISTS postal_pincode_cache (
  pincode VARCHAR(6) PRIMARY KEY,
  state VARCHAR(100) NOT NULL,
  district VARCHAR(100) NOT NULL,
  localities JSONB DEFAULT '[]'::jsonb,
  source VARCHAR(50) DEFAULT 'india_post',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_postal_pincode_cache_state ON postal_pincode_cache(state);
