-- One reservation can issue only one hosted session. Do not store checkout URLs.
CREATE TABLE sandbox_orders (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  attempt_id TEXT NOT NULL UNIQUE REFERENCES stock_holds(attempt_id),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  retried INTEGER NOT NULL DEFAULT 0 CHECK(retried IN (0,1)),
  state TEXT NOT NULL DEFAULT 'creating' CHECK(state IN ('creating','pending','paid','expired','rejected')),
  session_id TEXT UNIQUE,
  event_id TEXT UNIQUE,
  payment_id TEXT UNIQUE,
  CHECK((state IN ('creating','rejected')) = (session_id IS NULL)),
  CHECK((state IN ('paid','expired')) = (event_id IS NOT NULL)),
  CHECK((state = 'paid') = (payment_id IS NOT NULL))
) STRICT;

-- Only ordinary baskets use the local timer. Ambiguous requests keep their stock.
CREATE INDEX sandbox_open_orders ON sandbox_orders(attempt_id)
  WHERE state IN ('creating','pending');

DROP VIEW held_stock;
CREATE VIEW held_stock AS
  WITH active AS (
    SELECT h.lines FROM stock_holds h
    WHERE h.expires_at > unixepoch()
      AND NOT EXISTS (SELECT 1 FROM sandbox_orders WHERE attempt_id = h.attempt_id)
    UNION ALL
    SELECT h.lines FROM sandbox_orders o JOIN stock_holds h USING(attempt_id)
    WHERE o.state IN ('creating','pending')
  )
  SELECT json_extract(line.value, '$.sku') AS sku,
         sum(json_extract(line.value, '$.quantity')) AS units
  FROM active, json_each(active.lines) AS line
  GROUP BY sku;

-- A test queue only. There is no dispatch consumer or customer information.
CREATE TABLE sandbox_dispatch (
  order_id TEXT PRIMARY KEY REFERENCES sandbox_orders(id)
) STRICT;

CREATE TRIGGER sandbox_paid AFTER UPDATE OF state ON sandbox_orders
WHEN OLD.state = 'pending' AND NEW.state = 'paid'
BEGIN
  UPDATE products SET stock = stock - json_extract(line.value, '$.quantity')
    FROM stock_holds AS h, json_each(h.lines) AS line
    WHERE h.attempt_id = NEW.attempt_id AND products.sku = json_extract(line.value, '$.sku');
  SELECT RAISE(ABORT, 'Missing product during payment')
    WHERE changes() <> (SELECT json_array_length(lines) FROM stock_holds WHERE attempt_id=NEW.attempt_id);
  INSERT INTO sandbox_dispatch(order_id) VALUES (NEW.id);
END;
