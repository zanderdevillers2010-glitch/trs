-- Trading Simulator Database Setup Script
-- Run this after creating the database

-- Enable TimescaleDB extension
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- Create hypertables for time-series data (run after TypeORM creates tables)
-- Note: These commands should be run AFTER the first application start
-- when TypeORM has created the base tables

-- Convert candles table to hypertable
-- SELECT create_hypertable('candles', 'timestamp', if_not_exists => TRUE);

-- Convert ticks table to hypertable  
-- SELECT create_hypertable('ticks', 'timestamp', if_not_exists => TRUE);

-- Create indexes for better query performance
-- CREATE INDEX IF NOT EXISTS idx_candles_symbol_time ON candles (symbolId, timestamp DESC);
-- CREATE INDEX IF NOT EXISTS idx_ticks_symbol_time ON ticks (symbolId, timestamp DESC);
-- CREATE INDEX IF NOT EXISTS idx_orders_account_status ON orders (accountId, status);
-- CREATE INDEX IF NOT EXISTS idx_positions_account ON positions (accountId);

-- Set up retention policy (optional - keeps last 90 days of tick data)
-- SELECT add_retention_policy('ticks', INTERVAL '90 days', if_not_exists => TRUE);

-- Compression policy for older data (optional)
-- SELECT add_compression_policy('candles', INTERVAL '7 days', if_not_exists => TRUE);
-- SELECT add_compression_policy('ticks', INTERVAL '1 day', if_not_exists => TRUE);

COMMENT ON DATABASE trading_simulator IS 'Paper trading simulator with real-time market data';
