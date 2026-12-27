import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getPlatformProxy, unstable_splitSqlQuery } from "wrangler";
import { reserveBasket } from "../cloudflare/reservations.js";

const id = () => crypto.randomUUID();
const arc = { sku: "arc-pocket", quantity: 1 };
const twin = { sku: "twin-dock", quantity: 1 };
const orbit = { sku: "orbit-tray", quantity: 1 };

test("reject malformed attempts and baskets before touching D1", async () => {
  const invalid = { status: "invalid" };
  for (const key of [null, 42, [], {}, "", " ", "a".repeat(65)]) {
    assert.deepEqual(await reserveBasket(null, key, [arc]), invalid);
  }
  for (const input of [
    null,
    {},
    "[]",
    1,
    [],
    [arc, arc, arc, arc],
    [null],
    [1],
    [false],
    ["arc"],
    [[]],
    [{}],
    [{ sku: arc.sku }],
    [{ quantity: 1 }],
    [{ sku: "", quantity: 1 }],
    [{ sku: " ", quantity: 1 }],
    [{ sku: " x", quantity: 1 }],
    [{ other: 1, quantity: 2 }],
    [{ sku: 1, quantity: 1 }],
    [{ sku: null, quantity: 1 }],
    [{ sku: ["x"], quantity: 1 }],
    [{ sku: "a".repeat(65), quantity: 1 }],
    [{ ...arc, price_pence: 1 }],
    [arc, { ...twin, coupon: "free" }],
    [{ ...arc, quantity: 99 }, arc],
    ...[
      null,
      "1",
      true,
      {},
      [],
      0,
      -1,
      1.5,
      NaN,
      Infinity,
      100,
      Number.MAX_SAFE_INTEGER + 1,
    ].map((quantity) => [{ ...arc, quantity }]),
  ])
    assert.deepEqual(await reserveBasket(null, id(), input), invalid);
});

test("only accept complete own fields and database-safe identifiers", async () => {
  const never = {
    prepare() {
      throw Error("invalid input reached D1");
    },
  };
  for (const bad of ["\0abc", "ab\0c", "bad\ud800"]) {
    assert.deepEqual(await reserveBasket(never, bad, [arc]), {
      status: "invalid",
    });
    assert.deepEqual(await reserveBasket(never, id(), [{ ...arc, sku: bad }]), {
      status: "invalid",
    });
  }
  for (const bad of [
    Object.assign(Object.create({ sku: arc.sku }), {
      quantity: 1,
      coupon: "free",
    }),
    Object.assign(Object.create({ quantity: 1 }), {
      sku: arc.sku,
      coupon: "free",
    }),
    Object.assign([], arc),
    Object.assign(() => {}, arc),
  ])
    assert.deepEqual(await reserveBasket(never, id(), [bad]), {
      status: "invalid",
    });
});

test("private reservation service uses atomic local D1 statements", async (t) => {
  const proxy = await getPlatformProxy({
    configPath: "cloudflare/wrangler.jsonc",
    persist: false,
    remoteBindings: false,
    envFiles: [],
  });
  t.after(() => proxy.dispose());
  const { DB: db } = proxy.env;
  const query = (sql, ...values) => db.prepare(sql).bind(...values);
  const count = async () =>
    db.prepare("SELECT COUNT(*) FROM stock_holds").first("COUNT(*)");
  const supply = async ({ sku }, price, stock) =>
    query(
      "UPDATE products SET price_pence=?, stock=? WHERE sku=?",
      price,
      stock,
      sku,
    ).run();
  const unavailable = { status: "unavailable" };
  const migrations = [
    "0001_catalogue",
    "0002_stock_holds",
    "0003_sandbox_orders",
  ];
  for (const file of migrations) {
    const sql = readFileSync("cloudflare/migrations/" + file + ".sql", "utf8");
    await db.batch(unstable_splitSqlQuery(sql).map((s) => db.prepare(s)));
  }
  await t.test(
    "a missing, unpriced or sold-out item prevents the entire hold",
    async () => {
      assert.deepEqual(await reserveBasket(db, id(), [arc]), unavailable);
      await supply(arc, 700, 100);
      await supply(twin, null, 1);
      await supply(orbit, 100, 0);
      for (const item of [
        twin,
        orbit,
        { sku: "unknown", quantity: 1 },
        { sku: "' OR 1=1 --", quantity: 1 },
      ]) {
        assert.deepEqual(
          await reserveBasket(db, id(), [arc, item]),
          unavailable,
        );
      }
      assert.equal(await count(), 0);
    },
  );
  await t.test(
    "merge lines before pricing, bind quantities and replay the original price once",
    async () => {
      await supply(twin, 900, 1);
      const key = id();
      const start = await db.prepare("SELECT unixepoch() AS now").first("now");
      const first = await reserveBasket(db, key, [
        twin,
        arc,
        { ...arc, quantity: 98 },
      ]);
      const end = await db.prepare("SELECT unixepoch() AS now").first("now");
      assert.ok(
        first.expiresAt >= start + 1800 && first.expiresAt <= end + 1800,
      );
      assert.deepEqual(first, {
        status: "held",
        expiresAt: first.expiresAt,
        subtotalPence: 70200,
        lines: [
          { ...arc, quantity: 99, unitPence: 700 },
          { ...twin, unitPence: 900 },
        ],
      });
      await supply(arc, 725, 100);
      assert.deepEqual(
        await reserveBasket(db, key, [{ ...arc, quantity: 99 }, twin]),
        first,
      );
      assert.deepEqual(await reserveBasket(db, key, [twin]), {
        status: "conflict",
      });
      assert.deepEqual(await reserveBasket(db, id(), [arc, twin]), unavailable);
      assert.equal(await count(), 1);
      assert.equal((await reserveBasket(db, id(), [arc])).subtotalPence, 725);
      assert.deepEqual(await reserveBasket(db, id(), [arc]), unavailable);
      assert.equal(await count(), 2);
      assert.equal(
        await query("SELECT stock FROM products WHERE sku=?", arc.sku).first(
          "stock",
        ),
        100,
      );
    },
  );
  await t.test(
    "expiry frees stock without renewing a previous attempt",
    async () => {
      const key = "c".repeat(64);
      await supply(orbit, 2100, 1);
      assert.equal((await reserveBasket(db, key, [orbit])).status, "held");
      await query(
        "UPDATE stock_holds SET expires_at=unixepoch() WHERE attempt_id=?",
        key,
      ).run();
      assert.deepEqual(await reserveBasket(db, key, [orbit]), {
        status: "expired",
      });
      assert.equal((await reserveBasket(db, "z", [orbit])).status, "held");
      assert.equal(await count(), 4);
    },
  );
  await t.test(
    "bound integer pence for both the line and the complete basket",
    async () => {
      await db.prepare("UPDATE stock_holds SET expires_at=unixepoch()-1").run();
      const max = Number.MAX_SAFE_INTEGER;
      await supply(arc, max, 3);
      await supply(twin, 1, 1);
      assert.deepEqual(await reserveBasket(db, id(), [arc, twin]), unavailable);
      assert.deepEqual(
        await reserveBasket(db, id(), [{ ...arc, quantity: 2 }]),
        unavailable,
      );
      assert.equal((await reserveBasket(db, id(), [arc])).subtotalPence, max);
      assert.equal((await reserveBasket(db, id(), [twin])).subtotalPence, 1);
      const long = { sku: "a".repeat(64), quantity: 1 };
      await query(
        "INSERT INTO products (sku,name,price_pence,stock) VALUES (?,?,?,?)",
        long.sku,
        "Long",
        100,
        1,
      ).run();
      assert.equal((await reserveBasket(db, id(), [long])).subtotalPence, 100);
    },
  );
  await t.test(
    "twenty simultaneous baskets compete for one complete set",
    async () => {
      await db.prepare("UPDATE stock_holds SET expires_at=unixepoch()-1").run();
      await supply(arc, 700, 1);
      await supply(twin, 900, 1);
      const before = await count();
      const attempts = await Promise.all(
        Array.from({ length: 20 }, () => reserveBasket(db, id(), [arc, twin])),
      );
      assert.equal(attempts.filter((x) => x.status === "held").length, 1);
      assert.equal(
        attempts.filter((x) => x.status === "unavailable").length,
        19,
      );
      assert.equal(await count(), before + 1);
      for (const item of [arc, twin])
        assert.deepEqual(await reserveBasket(db, id(), [item]), unavailable);
    },
  );
  await t.test(
    "concurrent retries and a lost response reserve only once",
    async () => {
      await supply(orbit, 1100, 25);
      const before = await count();
      const key = id();
      const attempts = await Promise.all(
        Array.from({ length: 20 }, () => reserveBasket(db, key, [orbit])),
      );
      assert.equal(attempts[0].status, "held");
      for (const result of attempts) assert.deepEqual(result, attempts[0]);
      assert.equal(await count(), before + 1);
      const lost = {
        prepare: (sql) => db.prepare(sql),
        async batch(statements) {
          await db.batch(statements);
          throw Error("timed out");
        },
      };
      const second = id();
      const log = t.mock.method(console, "error", () => {});
      await assert.rejects(reserveBasket(lost, second, [orbit]), /timed out/);
      assert.deepEqual(
        log.mock.calls.map((c) => c.arguments),
        [[{ event: "reservation_failed" }]],
      );
      assert.equal(await count(), before + 2);
      // Move the stored deadline back so a retry in the same second cannot
      // accidentally renew the hold and still appear to return the same time.
      await query(
        "UPDATE stock_holds SET expires_at=expires_at-60 WHERE attempt_id=?",
        second,
      ).run();
      const saved = await query(
        "SELECT subtotal_pence,expires_at FROM stock_holds WHERE attempt_id=?",
        second,
      ).first();
      assert.equal(saved.subtotal_pence, 1100);
      await supply(orbit, 1250, 25);
      assert.deepEqual(await reserveBasket(db, second, [orbit]), {
        status: "held",
        expiresAt: saved.expires_at,
        subtotalPence: 1100,
        lines: [{ ...orbit, unitPence: 1100 }],
      });
      assert.equal(await count(), before + 2);
    },
  );
});
