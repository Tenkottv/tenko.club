import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Stripe from "stripe";
import { getPlatformProxy, unstable_splitSqlQuery } from "wrangler";
import { reserveBasket } from "../cloudflare/reservations.js";
import { sandboxCheckout } from "../cloudflare/checkout.js";

// Public examples from stripe-node's README. The test transport never calls Stripe.
const api = "sk_test_...";
const signing = "whsec_test_secret";
const arc = { sku: "arc-pocket", quantity: 2 };
const twin = { sku: "twin-dock", quantity: 1 };

test("reject live or missing credentials before touching a basket", () => {
  for (const key of ["", "sk_live_", "rk_live_", "not_sk_test_"]) {
    assert.throws(
      () => sandboxCheckout(null, key, signing),
      /sandbox credentials/,
    );
  }
  assert.throws(() => sandboxCheckout(null, api, ""), /sandbox credentials/);
});

test("private checkout against disposable D1", async (t) => {
  const proxy = await getPlatformProxy({
    configPath: "cloudflare/wrangler.jsonc",
    persist: false,
    remoteBindings: false,
    envFiles: [],
  });
  t.after(() => proxy.dispose());
  const db = proxy.env.DB;
  const sql = (query, ...args) => db.prepare(query).bind(...args);
  for (const migration of [
    "0001_catalogue",
    "0002_stock_holds",
    "0003_sandbox_orders",
  ]) {
    const text = readFileSync(
      "cloudflare/migrations/" + migration + ".sql",
      "utf8",
    );
    await db.batch(unstable_splitSqlQuery(text).map((s) => db.prepare(s)));
  }
  await sql("UPDATE products SET stock=2, price_pence=100").run();
  const attempt = crypto.randomUUID();
  assert.equal((await reserveBasket(db, attempt, [arc, twin])).status, "held");
  const session = {
    id: "cs_test_1",
    mode: "payment",
    livemode: false,
    currency: "gbp",
    amount_total: 300,
    url: "https://checkout.stripe.com/c/pay/cs_test_1",
    payment_status: "unpaid",
    status: "open",
    payment_intent: null,
    line_items: {
      has_more: false,
      data: [twin, arc].map(({ sku, quantity }) => ({
        quantity,
        price: { unit_amount: 100, currency: "gbp", product: { name: sku } },
        amount_total: quantity * 100,
      })),
    },
  };
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    if (init.method === "POST")
      session.client_reference_id = new URLSearchParams(init.body).get(
        "client_reference_id",
      );
    return Response.json(session);
  };
  const shop = sandboxCheckout(db, api, signing, fetch);
  await sql("UPDATE products SET price_pence=999").run();
  assert.equal(await shop.open(attempt), session.url);
  assert.equal(
    new URLSearchParams(calls[0].init.body).get(
      "line_items[0][price_data][unit_amount]",
    ),
    "100",
  );
  await sql("UPDATE stock_holds SET expires_at=1").run();
  assert.equal(
    (await reserveBasket(db, crypto.randomUUID(), [arc])).status,
    "unavailable",
  );
  assert.equal(await shop.open(attempt), session.url);
  assert.equal(calls[1].init.method, "GET");
});
