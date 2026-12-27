// An attempt belongs to the server. This module is deliberately not an HTTP route.
/** @param {unknown} value @returns {value is string} */
function validId(value) {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 64 &&
    value.trim() === value &&
    value.isWellFormed() &&
    !value.includes("\0")
  );
}

/** @param {unknown} item @returns {item is Record<string, unknown>} */
function hasLineFields(item) {
  return (
    typeof item === "object" &&
    item !== null &&
    !Array.isArray(item) &&
    Object.keys(item).length === 2 &&
    Object.hasOwn(item, "sku") &&
    Object.hasOwn(item, "quantity")
  );
}

/** @param {unknown} value @returns {value is number} */
function isWholeNumber(value) {
  return Number.isSafeInteger(value);
}

/** @param {unknown} items */
function canonicalBasket(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 3)
    return null;
  /** @type {Map<string, number>} */
  const quantities = new Map();
  for (const item of items) {
    if (!hasLineFields(item)) return null;
    const { sku, quantity } = item;
    if (!validId(sku) || !isWholeNumber(quantity) || quantity < 1) return null;
    const total = (quantities.get(sku) ?? 0) + quantity;
    if (total > 99) return null;
    quantities.set(sku, total);
  }
  return JSON.stringify(
    [...quantities.keys()]
      .sort()
      .map((sku) => ({ sku, quantity: quantities.get(sku) })),
  );
}

// Write one snapshot only if all requested lines are priced and available.
// At most 3 x 99 x MAX_SAFE_INTEGER fits SQLite's signed 64-bit accumulator.
const reserve = `
  WITH requested AS (
    SELECT json_extract(value, '$.sku') AS sku,
           json_extract(value, '$.quantity') AS quantity
    FROM json_each(?2)
  ), available AS (
    SELECT p.sku, r.quantity, p.price_pence
    FROM requested r JOIN products p ON p.sku = r.sku
    LEFT JOIN held_stock h ON h.sku = p.sku
    WHERE p.price_pence IS NOT NULL
      AND p.stock - coalesce(h.units, 0) >= r.quantity
  )
  INSERT INTO stock_holds(attempt_id, basket, lines, subtotal_pence, expires_at)
  SELECT ?1, ?2, json_group_array(json_object(
           'sku', sku, 'quantity', quantity, 'unitPence', price_pence
         )), sum(quantity * price_pence), unixepoch() + 1800
  FROM available
  HAVING count(*) = json_array_length(?2)
    AND sum(quantity * price_pence) <= 9007199254740991
  ON CONFLICT(attempt_id) DO NOTHING`;

const lookup = `
  SELECT h.basket, h.expires_at AS expiresAt,
         coalesce(o.state, CASE WHEN h.expires_at <= unixepoch() THEN 'expired' END) AS lifecycle,
         h.subtotal_pence AS subtotalPence, json_extract(line.value, '$.sku') AS sku,
         json_extract(line.value, '$.quantity') AS quantity,
         json_extract(line.value, '$.unitPence') AS unitPence
  FROM stock_holds h LEFT JOIN sandbox_orders o USING(attempt_id), json_each(h.lines) AS line
  WHERE h.attempt_id = ?1 ORDER BY sku`;

/**
 * @typedef {{basket:string, expiresAt:number, lifecycle:string|null, subtotalPence:number,
 *            sku:string, quantity:number, unitPence:number}} HoldLine
 * @param {D1Database} db
 * @param {string} attemptId
 * @param {unknown} items
 */
export async function reserveBasket(db, attemptId, items) {
  const basket = canonicalBasket(items);
  if (!basket || !validId(attemptId)) return { status: "invalid" };
  try {
    /** @type {D1Result<HoldLine>[]} */
    const [, { results }] = await db.batch([
      db.prepare(reserve).bind(attemptId, basket),
      db.prepare(lookup).bind(attemptId),
    ]);
    const hold = results[0];
    if (!hold) return { status: "unavailable" };
    if (hold.basket !== basket) return { status: "conflict" };
    if (hold.lifecycle) return { status: hold.lifecycle };
    return {
      status: "held",
      expiresAt: hold.expiresAt,
      subtotalPence: hold.subtotalPence,
      lines: results.map(({ sku, quantity, unitPence }) => ({
        sku,
        quantity,
        unitPence,
      })),
    };
  } catch (error) {
    console.error({ event: "reservation_failed" });
    throw error;
  }
}
