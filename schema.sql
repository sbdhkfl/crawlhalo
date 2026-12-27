-- CrawlHalo D1 schema. Apply with: npm run db:local (local) or npm run db:remote (production).

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  plan TEXT NOT NULL,
  email TEXT,
  price_usd REAL NOT NULL,
  btc_usd REAL NOT NULL,
  base_sats INTEGER NOT NULL,
  amount_sats INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | confirming | paid | expired | refunded
  txid TEXT,
  confirmations INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  paid_at INTEGER,
  last_checked_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
-- Only one live invoice may use a given satoshi amount at a time.
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_active_amount
  ON orders(amount_sats) WHERE status IN ('pending', 'confirming');

CREATE TABLE IF NOT EXISTS licenses (
  jti TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE,
  plan TEXT NOT NULL,
  email TEXT,
  issued_at INTEGER NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0,
  license_key TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_licenses_order_id ON licenses(order_id);

-- Per-audit crawl credits. Guests get 5 pages; licensed users get their plan cap per audit.
CREATE TABLE IF NOT EXISTS crawl_usage (
  audit_id TEXT NOT NULL,
  principal TEXT NOT NULL, -- 'guest' or 'lic:<jti>'
  pages_used INTEGER NOT NULL DEFAULT 0,
  max_pages INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (audit_id, principal)
);

CREATE INDEX IF NOT EXISTS idx_crawl_usage_created_at ON crawl_usage(created_at);
