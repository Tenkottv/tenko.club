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
  const errors = t.mock.method(console, "error", () => {});
  const metrics = t.mock.method(console, "info", () => {});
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
        metadata: { sku },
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
  const openSession = structuredClone(session);
  assert.equal(await shop.open("missing"), null);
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
  const body = Object.fromEntries(new URLSearchParams(calls[0].init.body));
  const ref = session.client_reference_id;
  assert.match(ref, /^[a-f0-9]{32}$/);
  assert.equal(new Headers(calls[0].init.headers).get("Idempotency-Key"), ref);
  assert.deepEqual(body, {
    mode: "payment",
    "allowed_payment_method_types[0]": "card",
    "adaptive_pricing[enabled]": "false",
    client_reference_id: ref,
    success_url: "http://127.0.0.1:8787/#cart",
    cancel_url: "http://127.0.0.1:8787/#cart",
    ...Object.fromEntries(
      [arc, twin].flatMap(({ sku, quantity }, i) => [
        ["line_items[" + i + "][quantity]", String(quantity)],
        ["line_items[" + i + "][metadata][sku]", sku],
        ["line_items[" + i + "][price_data][currency]", "gbp"],
        ["line_items[" + i + "][price_data][unit_amount]", "100"],
        ["line_items[" + i + "][price_data][product_data][name]", sku],
      ]),
    ),
  });
  const signer = new Stripe(api).webhooks;
  const message = (overrides = {}, timestamp) => {
    const payload = JSON.stringify({
      id: "evt_1",
      object: "event",
      type: "checkout.session.completed",
      livemode: false,
      data: { object: { id: "cs_test_1" } },
      ...overrides,
    });
    return [
      payload,
      signer.generateTestHeaderString({ payload, secret: signing, timestamp }),
    ];
  };
  const state = () =>
    sql("SELECT state FROM sandbox_orders WHERE attempt_id=?", attempt).first(
      "state",
    );
  const stock = async () =>
    (await sql("SELECT stock FROM products ORDER BY sku").all()).results.map(
      (row) => row.stock,
    );
  const jobs = () =>
    sql("SELECT COUNT(*) AS count FROM sandbox_dispatch").first("count");
  await t.test(
    "verify the original message before any API read or write",
    async () => {
      const [payload, signature] = message();
      for (const args of [
        [payload, ""],
        [payload + " ", signature],
        message({}, Math.floor(Date.now() / 1000) - 301),
        message({ livemode: true }),
        message({ id: "" }),
        message({ id: 0 }),
        message({ data: {} }),
        message({ data: null }),
        message({ data: { object: { id: 1 } } }),
        message({ account: "acct_other" }),
        message({ context: "other" }),
        message({ type: "payment_intent.succeeded" }),
        message({ data: { object: { id: "cs_live_" } } }),
      ]) {
        assert.equal(await shop.receive(...args), "rejected");
      }
      assert.equal(calls.length, 2);
      assert.equal(await state(), "pending");
      assert.equal(
        await shop.receive(
          ...message({ data: { object: { id: "cs_test_unknown" } } }),
        ),
        "unmatched",
      );
      assert.equal(calls.length, 2);
    },
  );
  await t.test(
    "never mark a return, incomplete intent or mismatched charge paid",
    async () => {
      assert.equal(await shop.receive(...message()), "review");
      Object.assign(session, {
        status: "complete",
        payment_status: "paid",
        url: null,
        payment_intent: {
          id: "pi_1",
          status: "succeeded",
          currency: "gbp",
          amount_received: 300,
          livemode: false,
        },
      });
      const item = session.line_items.data[0];
      const pi = session.payment_intent;
      for (const [obj, changes] of [
        [
          session,
          {
            id: "cs_test_other",
            mode: "setup",
            currency: "eur",
            amount_total: 301,
            client_reference_id: "wrong",
            livemode: true,
            status: "open",
            payment_status: "unpaid",
            payment_intent: null,
            line_items: null,
          },
        ],
        [session, { payment_intent: "pi_unexpanded" }],
        [session.line_items, { data: [...session.line_items.data, item] }],
        [session.line_items, { has_more: true, data: [item] }],
        [item, { price: null, quantity: 2, amount_total: 101, metadata: null }],
        [item.price, { unit_amount: 99, currency: "usd" }],
        [item.metadata, { sku: "arc-pocket" }],
        [
          pi,
          {
            id: "bad",
            status: "requires_action",
            amount_received: 299,
            currency: "eur",
            livemode: true,
          },
        ],
      ]) {
        for (const [field, value] of Object.entries(changes)) {
          const saved = obj[field];
          obj[field] = value;
          assert.equal(await shop.receive(...message()), "review", field);
          obj[field] = saved;
        }
      }
      assert.equal(
        await shop.receive(...message({ type: "checkout.session.expired" })),
        "review",
      );
      assert.deepEqual(
        new URL(calls.at(-1).url).searchParams.getAll("expand[0]"),
        ["line_items"],
      );
      assert.equal(
        new URL(calls.at(-1).url).searchParams.get("expand[1]"),
        "payment_intent",
      );
      assert.equal(await state(), "pending");
      assert.deepEqual(await stock(), [2, 2, 2]);
      assert.equal(await jobs(), 0);
    },
  );
  await t.test(
    "one atomic stock deduction and dispatch record, even after rollback and concurrent redelivery",
    async () => {
      await sql("UPDATE products SET stock=0 WHERE sku=?", twin.sku).run();
      await assert.rejects(shop.receive(...message()), /CHECK/);
      assert.deepEqual(await stock(), [2, 2, 0]);
      assert.equal(await jobs(), 0);
      assert.equal(await state(), "pending");
      await sql("UPDATE products SET stock=2").run();
      await sql(
        "UPDATE products SET sku=? WHERE sku=?",
        "moved",
        twin.sku,
      ).run();
      await assert.rejects(shop.receive(...message()), /Missing product/);
      assert.equal(await jobs(), 0);
      assert.equal(await state(), "pending");
      await sql(
        "UPDATE products SET sku=? WHERE sku=?",
        twin.sku,
        "moved",
      ).run();
      assert.deepEqual(await stock(), [2, 2, 2]);
      const results = await Promise.all(
        Array.from({ length: 8 }, (_, i) =>
          shop.receive(...message({ id: "evt_" + (i % 2) })),
        ),
      );
      assert.equal(results.filter((result) => result === "paid").length, 1);
      assert.equal(
        results.filter((result) => result === "duplicate").length,
        7,
      );
      const oldReads = calls.length;
      assert.equal(await shop.receive(...message()), "duplicate");
      assert.equal(calls.length, oldReads);
      assert.equal(await shop.open(attempt), null);
      assert.equal(await state(), "paid");
      assert.deepEqual(await stock(), [0, 2, 1]);
      assert.equal(await jobs(), 1);
      const saved = await sql(
        "SELECT event_id, payment_id FROM sandbox_orders WHERE attempt_id=?",
        attempt,
      ).first();
      assert.match(saved.event_id, /^evt_[01]$/);
      assert.equal(saved.payment_id, "pi_1");
    },
  );
  await t.test(
    "the paid order supersedes the basket timer on replay",
    async () => {
      await sql(
        "UPDATE stock_holds SET expires_at=unixepoch()+300 WHERE attempt_id=?",
        attempt,
      ).run();
      assert.deepEqual(await reserveBasket(db, attempt, [arc, twin]), {
        status: "paid",
      });
      assert.deepEqual(await reserveBasket(db, attempt, [twin]), {
        status: "conflict",
      });
    },
  );
  const orbit = { sku: "orbit-tray", quantity: 1 };
  const hold = async (pence) => {
    const id = crypto.randomUUID();
    await sql(
      "UPDATE products SET price_pence=? WHERE sku=?",
      pence,
      orbit.sku,
    ).run();
    assert.equal((await reserveBasket(db, id, [orbit])).status, "held");
    Object.assign(session, structuredClone(openSession), {
      id: "cs_test_" + id,
      amount_total: pence,
    });
    return id;
  };
  const overdue = (id) =>
    sql("UPDATE stock_holds SET expires_at=1 WHERE attempt_id=?", id).run();
  const expired = () =>
    message({
      id: "evt_" + session.id,
      type: "checkout.session.expired",
      data: { object: { id: session.id } },
    });
  await t.test(
    "expired quotes and out-of-range subtotals cannot call Stripe",
    async () => {
      const count = calls.length;
      for (const pence of [1, 29, 100000000]) {
        const id = await hold(pence);
        assert.equal(await shop.open(id), null);
        await overdue(id);
      }
      const id = await hold(30);
      await overdue(id);
      assert.equal(await shop.open(id), null);
      assert.equal(calls.length, count);
    },
  );
  await t.test(
    "exact bounds, replays and verified expiry without payment",
    async () => {
      for (const price of [30, 99999999]) {
        const id = await hold(price);
        for (const [k, v] of Object.entries({
          livemode: true,
          mode: "setup",
          currency: "eur",
          amount_total: 1,
          id: "cs_live_",
          status: "expired",
          url: null,
        })) {
          const saved = session[k];
          session[k] = v;
          await assert.rejects(shop.open(id), /Unexpected sandbox checkout/);
          session[k] = saved;
        }
        session.url = "https://checkout.stripe.com.invalid/";
        await assert.rejects(shop.open(id), /Unexpected sandbox checkout/);
        session.url = openSession.url;
        assert.equal(await shop.open(id), session.url);
        const actual = session.id;
        session.id = "cs_test_wrong";
        assert.equal(await shop.open(id), null);
        session.id = actual;
        assert.equal(await shop.receive(...expired()), "review");
        session.status = "expired";
        session.payment_intent = "pi_unknown";
        assert.equal(await shop.receive(...expired()), "review");
        session.payment_intent = null;
        session.payment_status = "paid";
        assert.equal(await shop.receive(...expired()), "review");
        session.payment_status = "unpaid";
        assert.equal(await shop.receive(...expired()), "expired");
        assert.equal(await shop.receive(...expired()), "duplicate");
        assert.equal(await shop.open(id), null);
        assert.deepEqual(await stock(), [0, 2, 1]);
        assert.equal(await jobs(), 1);
        assert.equal(
          await sql(
            "SELECT units FROM held_stock WHERE sku=?",
            orbit.sku,
          ).first(),
          null,
        );
      }
    },
  );
  await t.test(
    "reuse the same parameters and key after a provider timeout",
    async (t) => {
      const id = await hold(150);
      let failed;
      const timer = t.mock.method(globalThis, "setTimeout");
      const outage = sandboxCheckout(
        db,
        "rk_test_...",
        signing,
        async (url, init) => {
          failed = init;
          throw new DOMException("timeout", "AbortError");
        },
      );
      await assert.rejects(outage.open(id), /timeout|timed out/i);
      assert.ok(timer.mock.calls.some((call) => call.arguments[1] === 8000));
      timer.mock.restore();
      await overdue(id);
      assert.equal(
        await sql("SELECT units FROM held_stock WHERE sku=?", orbit.sku).first(
          "units",
        ),
        1,
      );
      const count = calls.length;
      const gate = Promise.withResolvers();
      const concurrent = sandboxCheckout(
        db,
        api,
        signing,
        async (url, init) => {
          const result = fetch(url, init);
          if (calls.length === count + 2) gate.resolve();
          await gate.promise;
          return result;
        },
      );
      const results = await Promise.all([
        concurrent.open(id),
        concurrent.open(id),
      ]);
      assert.deepEqual(results, [session.url, session.url]);
      assert.equal(calls.length, count + 2);
      for (const { init } of calls.slice(count)) {
        assert.equal(init.body, failed.body);
        assert.equal(
          new Headers(init.headers).get("idempotency-key"),
          new Headers(failed.headers).get("idempotency-key"),
        );
      }
      session.status = "expired";
      assert.equal(await shop.receive(...expired()), "expired");
    },
  );
  await t.test(
    "verified cancellation needs zero funds, a sandbox intent, and an expired unpaid session",
    async () => {
      const id = await hold(200);
      await shop.open(id);
      assert.deepEqual(await reserveBasket(db, id, [orbit]), {
        status: "pending",
      });
      session.status = "expired";
      const cancelled = {
        id: "pi_canceled",
        status: "canceled",
        amount_received: 0,
        livemode: false,
        currency: "gbp",
      };
      for (const override of [
        { status: "processing" },
        { amount_received: 1 },
        { currency: "eur" },
        { livemode: true },
      ]) {
        session.payment_intent = { ...cancelled, ...override };
        assert.equal(await shop.receive(...expired()), "review");
      }
      session.payment_intent = cancelled;
      const duplicate = await sql(
        "SELECT event_id FROM sandbox_orders WHERE attempt_id=?",
        attempt,
      ).first("event_id");
      await assert.rejects(
        shop.receive(
          ...message({
            id: duplicate,
            type: "checkout.session.expired",
            data: { object: { id: session.id } },
          }),
        ),
        /UNIQUE/,
      );
      assert.equal(await shop.receive(...expired()), "expired");
      assert.deepEqual(await reserveBasket(db, id, [orbit]), {
        status: "expired",
      });
    },
  );
  const rejected = (code, status = 400, type = "invalid_request_error") =>
    sandboxCheckout(db, api, signing, async () =>
      Response.json(
        {
          error: { code, type, message: "invalid request" },
        },
        { status },
      ),
    );
  await t.test(
    "release stock only for definitive validation errors on the first create",
    async () => {
      for (const code of [
        "parameter_unknown",
        "parameter_missing",
        "amount_too_small",
        "amount_too_large",
      ]) {
        const id = await hold(250);
        await assert.rejects(rejected(code).open(id), /invalid request/);
        assert.deepEqual(await reserveBasket(db, id, [orbit]), {
          status: "rejected",
        });
        assert.equal(await shop.open(id), null);
        assert.equal(
          await sql(
            "SELECT units FROM held_stock WHERE sku=?",
            orbit.sku,
          ).first(),
          null,
        );
      }
    },
  );
  await t.test(
    "never release after an ambiguous or concurrent request",
    async () => {
      for (const [code, status, type] of [
        ["amount_too_small", 400, "api_error"],
        ["amount_too_small", 409],
        ["amount_too_small", 404],
        ["idempotency_key_in_use", 400],
      ]) {
        const id = await hold(250);
        await assert.rejects(
          rejected(code, status, type).open(id),
          /invalid request/,
        );
        await assert.rejects(
          rejected("parameter_missing").open(id),
          /invalid request/,
        );
        assert.deepEqual(await reserveBasket(db, id, [orbit]), {
          status: "creating",
        });
        assert.equal(await shop.open(id), session.url);
        session.status = "expired";
        assert.equal(await shop.receive(...expired()), "expired");
      }
    },
  );
  await t.test(
    "stop ambiguous creates before key pruning and hold for manual review",
    async () => {
      const id = await hold(200);
      let calls = 0;
      const failure = sandboxCheckout(
        db,
        "rkcs_test_...",
        signing,
        async () => {
          calls++;
          return Response.json(
            { error: { message: "failure", type: "api_error" } },
            { status: 500 },
          );
        },
      );
      await assert.rejects(failure.open(id), /failure/);
      assert.equal(calls, 1);
      await sql(
        "UPDATE sandbox_orders SET created_at=unixepoch()-1800 WHERE attempt_id=?",
        id,
      ).run();
      await overdue(id);
      assert.equal(await failure.open(id), null);
      assert.equal(calls, 1);
      assert.equal(
        await sql("SELECT units FROM held_stock WHERE sku=?", orbit.sku).first(
          "units",
        ),
        1,
      );
    },
  );
  assert.ok(
    errors.mock.calls.some(
      (call) => call.arguments[0].event === "sandbox_open_failed",
    ),
  );
  assert.ok(
    errors.mock.calls.some(
      (call) => call.arguments[0].event === "sandbox_notification_failed",
    ),
  );
  assert.ok(
    metrics.mock.calls.some(
      (call) =>
        call.arguments[0].event === "sandbox_notification" &&
        call.arguments[0].outcome === "paid",
    ),
  );
  assert.ok(
    metrics.mock.calls.some(
      (call) =>
        call.arguments[0].event === "sandbox_open" &&
        call.arguments[0].ready === true,
    ),
  );
  for (const call of [...metrics.mock.calls, ...errors.mock.calls]) {
    assert.doesNotMatch(
      JSON.stringify(call.arguments),
      /https|evt_|cs_|pi_|whsec_|arc-pocket|body|signature/i,
    );
  }
});
