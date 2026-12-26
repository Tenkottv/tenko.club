-- No customer records or sellable stock. The browser's product index is not a SKU.
CREATE TABLE products (
  sku TEXT PRIMARY KEY CHECK (length(trim(sku)) > 0),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  price_pence INTEGER CHECK (price_pence BETWEEN 1 AND 9007199254740991),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock BETWEEN 0 AND 9007199254740991)
) STRICT;

INSERT INTO products (sku, name) VALUES
  ('arc-pocket', 'Arc Pocket'),
  ('twin-dock', 'Twin Dock'),
  ('orbit-tray', 'Orbit Tray');
