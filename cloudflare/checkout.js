import Stripe from "stripe";

// Server-only. The browser never supplies the order ID, line prices or redirect.
const claim = `
  INSERT INTO sandbox_orders(attempt_id)
  SELECT attempt_id FROM stock_holds
  WHERE attempt_id = ?1 AND expires_at > unixepoch()
    AND subtotal_pence BETWEEN 30 AND 99999999
  ON CONFLICT(attempt_id) DO NOTHING`;

const quote = `
  SELECT o.id, o.session_id, h.subtotal_pence,
         json_extract(line.value, '$.sku') AS sku,
         json_extract(line.value, '$.quantity') AS quantity,
         json_extract(line.value, '$.unitPence') AS price
  FROM sandbox_orders o JOIN stock_holds h USING(attempt_id), json_each(h.lines) line
  WHERE o.attempt_id = ?1 AND (o.state = 'pending'
    OR (o.state = 'creating' AND o.created_at > unixepoch() - 1800))
  ORDER BY sku`;

/**
 * @typedef {{id:string, session_id:string|null, subtotal_pence:number, sku:string, quantity:number, price:number}} Line
 * @param {import("@cloudflare/workers-types").D1Database} db
 * @param {string} key
 * @param {string} signingSecret
 * @param {typeof fetch} [transport]
 */
export function sandboxCheckout(db, key, signingSecret, transport) {
  if (!/^(sk|rk|rkcs)_test_/.test(key) || !signingSecret.startsWith("whsec_"))
    throw new Error("Expected Stripe sandbox credentials");
  const stripe = new Stripe(key, {
    httpClient: Stripe.createFetchHttpClient(transport),
    timeout: 8000,
    maxNetworkRetries: 0,
  });
  const sessions = stripe.checkout.sessions;

  /** @param {string} attempt */
  async function open(attempt) {
    /** @type {import("@cloudflare/workers-types").D1Result<Line>[]} */
    const [, { results: lines }] = await db.batch([
      db.prepare(claim).bind(attempt),
      db.prepare(quote).bind(attempt),
    ]);
    const order = lines[0];
    if (!order) return null;
    const session = order.session_id
      ? await sessions.retrieve(order.session_id)
      : await sessions.create(
          {
            mode: "payment",
            allowed_payment_method_types: ["card"],
            adaptive_pricing: { enabled: false },
            client_reference_id: order.id,
            success_url: "http://127.0.0.1:8787/#cart",
            cancel_url: "http://127.0.0.1:8787/#cart",
            line_items: lines.map((line) => ({
              quantity: line.quantity,
              metadata: { sku: line.sku },
              price_data: {
                currency: "gbp",
                unit_amount: line.price,
                product_data: { name: line.sku },
              },
            })),
          },
          { idempotencyKey: order.id },
        );
    if (
      session.livemode !== false ||
      session.client_reference_id !== order.id ||
      session.mode !== "payment" ||
      session.currency !== "gbp" ||
      session.amount_total !== order.subtotal_pence ||
      session.status !== "open" ||
      !session.id.startsWith("cs_test_") ||
      !session.url?.startsWith("https://checkout.stripe.com/")
    )
      throw new Error("Unexpected sandbox checkout");
    const bound = await db
      .prepare(
        `
      UPDATE sandbox_orders SET state='pending', session_id=?1
      WHERE id=?2 AND (state='creating' OR (state='pending' AND session_id=?1))
      RETURNING id`,
      )
      .bind(session.id, order.id)
      .first();
    return bound ? session.url : null;
  }
  return { open };
}
