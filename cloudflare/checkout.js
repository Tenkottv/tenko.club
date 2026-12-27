import Stripe from "stripe";

// Server-only. The browser never supplies the order ID, line prices or redirect.
const claim = `
  INSERT INTO sandbox_orders(attempt_id)
  SELECT attempt_id FROM stock_holds
  WHERE attempt_id = ?1 AND expires_at > unixepoch()
    AND subtotal_pence BETWEEN 30 AND 99999999
  ON CONFLICT(attempt_id) DO NOTHING`;

const snapshot = `
  SELECT o.id, o.state, o.session_id, h.subtotal_pence,
         json_extract(line.value, '$.sku') AS sku,
         json_extract(line.value, '$.quantity') AS quantity,
         json_extract(line.value, '$.unitPence') AS price
  FROM sandbox_orders o JOIN stock_holds h USING(attempt_id), json_each(h.lines) line`;

const quote = `${snapshot}
  WHERE o.attempt_id = ?1 AND (o.state = 'pending'
    OR (o.state = 'creating' AND o.created_at > unixepoch() - 1800))
  ORDER BY sku`;

/**
 * @typedef {{id:string, state:string, session_id:string|null, subtotal_pence:number, sku:string, quantity:number, price:number}} Line
 */

/** @param {Stripe.Checkout.Session} session @param {Line} order */
function matches(session, order) {
  return (
    session.livemode === false &&
    session.client_reference_id === order.id &&
    session.mode === "payment" &&
    session.currency === "gbp" &&
    session.amount_total === order.subtotal_pence
  );
}

/** @param {Stripe.Checkout.Session} session @param {Line[]} lines */
function paidIntent(session, lines) {
  const intent = session.payment_intent;
  const items = session.line_items;
  if (
    session.status !== "complete" ||
    session.payment_status !== "paid" ||
    !intent ||
    typeof intent === "string" ||
    !intent.id.startsWith("pi_") ||
    intent.livemode !== false ||
    intent.status !== "succeeded" ||
    intent.currency !== "gbp" ||
    intent.amount_received !== session.amount_total ||
    items?.has_more !== false ||
    items.data.length !== lines.length
  )
    return null;
  // Each snapshot SKU is unique. Check every SKU, regardless of Stripe's ordering.
  return lines.every((line) =>
    items.data.some(
      (item) =>
        item.metadata?.sku === line.sku &&
        item.quantity === line.quantity &&
        item.price?.currency === "gbp" &&
        item.price.unit_amount === line.price &&
        item.amount_total === line.quantity * line.price,
    ),
  )
    ? intent.id
    : null;
}

/**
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
    const [, , { results: lines }] = await db.batch([
      // Before any second call, a validation error can no longer prove absence of a session.
      db
        .prepare(
          "UPDATE sandbox_orders SET retried=1 WHERE attempt_id=? AND state='creating'",
        )
        .bind(attempt),
      db.prepare(claim).bind(attempt),
      db.prepare(quote).bind(attempt),
    ]);
    const order = lines[0];
    if (!order) return null;
    const session = order.session_id
      ? await sessions.retrieve(order.session_id)
      : await sessions
          .create(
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
          )
          .catch(async (/** @type {unknown} */ error) => {
            if (
              error instanceof Stripe.errors.StripeInvalidRequestError &&
              error.statusCode === 400 &&
              error.rawType === "invalid_request_error" &&
              [
                "parameter_missing",
                "parameter_unknown",
                "amount_too_small",
                "amount_too_large",
              ].some((code) => code === error.code)
            ) {
              await db
                .prepare(
                  "UPDATE sandbox_orders SET state='rejected' WHERE id=? AND state='creating' AND retried=0",
                )
                .bind(order.id)
                .run();
            }
            throw error;
          });
    if (
      !matches(session, order) ||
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
  /** @param {string|Uint8Array} raw @param {string} signature */
  async function receive(raw, signature) {
    let event;
    try {
      event = await stripe.webhooks.constructEventAsync(
        raw,
        signature,
        signingSecret,
      );
    } catch {
      return "rejected";
    }
    if (
      event.livemode !== false ||
      typeof event.id !== "string" ||
      !event.id.startsWith("evt_") ||
      event.account ||
      event.context ||
      (event.type !== "checkout.session.completed" &&
        event.type !== "checkout.session.expired") ||
      typeof event.data?.object?.id !== "string" ||
      !event.data.object.id.startsWith("cs_test_")
    )
      return "rejected";
    const id = event.data.object.id;
    /** @type {import("@cloudflare/workers-types").D1Result<Line>} */
    const { results: lines } = await db
      .prepare(`${snapshot} WHERE o.session_id=?1`)
      .bind(id)
      .all();
    const order = lines[0];
    if (!order) return "unmatched";
    if (order.state !== "pending") return "duplicate";

    const session = await sessions.retrieve(id, {
      expand: ["line_items", "payment_intent"],
    });
    if (session.id !== id || !matches(session, order)) return "review";
    const expired = event.type === "checkout.session.expired";
    const payment = paidIntent(session, lines);
    const intent = session.payment_intent;
    if (
      expired
        ? session.status !== "expired" ||
          session.payment_status !== "unpaid" ||
          !(
            intent === null ||
            (typeof intent === "object" &&
              intent.livemode === false &&
              intent.currency === "gbp" &&
              intent.status === "canceled" &&
              intent.amount_received === 0)
          )
        : !payment
    )
      return "review";

    const state = expired ? "expired" : "paid";
    const changed = await db
      .prepare(
        `
      UPDATE sandbox_orders SET state=?1, event_id=?2, payment_id=?3
      WHERE session_id=?4 AND state='pending' RETURNING id`,
      )
      .bind(state, event.id, payment, id)
      .first();
    return changed ? state : "duplicate";
  }
  return {
    /** @param {string} attempt */
    async open(attempt) {
      try {
        const url = await open(attempt);
        console.info({ event: "sandbox_open", ready: Boolean(url) });
        return url;
      } catch (error) {
        console.error({ event: "sandbox_open_failed" });
        throw error;
      }
    },
    /** @param {string|Uint8Array} raw @param {string} signature */
    async receive(raw, signature) {
      try {
        const outcome = await receive(raw, signature);
        console.info({ event: "sandbox_notification", outcome });
        return outcome;
      } catch (error) {
        console.error({ event: "sandbox_notification_failed" });
        throw error;
      }
    },
  };
}
