-- Temporary pre-payment holds only. Expired keys cannot start a new attempt.
CREATE TABLE stock_holds (
  attempt_id TEXT PRIMARY KEY CHECK (length(attempt_id) BETWEEN 1 AND 64),
  basket TEXT NOT NULL CHECK (json_valid(basket) AND json_type(basket) = 'array'),
  lines TEXT NOT NULL CHECK (json_valid(lines) AND json_type(lines) = 'array'
    AND json_array_length(lines) BETWEEN 1 AND 3
    AND json_array_length(lines) = json_array_length(basket)),
  subtotal_pence INTEGER NOT NULL CHECK (subtotal_pence BETWEEN 1 AND 9007199254740991),
  expires_at INTEGER NOT NULL CHECK (expires_at > 0)
) STRICT;

CREATE INDEX stock_holds_by_expiry ON stock_holds(expires_at);

CREATE VIEW held_stock AS
  SELECT json_extract(line.value, '$.sku') AS sku,
         sum(json_extract(line.value, '$.quantity')) AS units
  FROM stock_holds AS hold, json_each(hold.lines) AS line
  WHERE hold.expires_at > unixepoch()
  GROUP BY sku;
