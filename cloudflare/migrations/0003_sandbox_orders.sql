-- One reservation can issue only one hosted session. Do not store checkout URLs.
CREATE TABLE sandbox_orders (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  attempt_id TEXT NOT NULL UNIQUE REFERENCES stock_holds(attempt_id),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  state TEXT NOT NULL DEFAULT 'creating' CHECK(state IN ('creating','pending','paid','expired')),
  session_id TEXT UNIQUE,
  event_id TEXT UNIQUE,
  payment_id TEXT UNIQUE,
  CHECK((state = 'creating') = (session_id IS NULL)),
  CHECK((state IN ('paid','expired')) = (event_id IS NOT NULL)),
  CHECK((state = 'paid') = (payment_id IS NOT NULL))
) STRICT;

-- Only ordinary baskets use the local timer. Ambiguous requests keep their stock.
DROP VIEW held_stock;
CREATE VIEW held_stock AS
  SELECT json_extract(line.value, '$.sku') AS sku,
         sum(json_extract(line.value, '$.quantity')) AS units
  FROM stock_holds AS hold LEFT JOIN sandbox_orders AS o USING(attempt_id),
       json_each(hold.lines) AS line
  WHERE (o.id IS NULL AND hold.expires_at > unixepoch())
     OR o.state IN ('creating','pending')
  GROUP BY sku;
