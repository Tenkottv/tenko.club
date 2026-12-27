import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const read = (path) => readFileSync(path, "utf8");
function catalogue(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(read("cloudflare/migrations/0001_catalogue.sql"));
  return db;
}

test("staging has no public or production routing, remote database or secrets", () => {
  const config = JSON.parse(read("cloudflare/wrangler.jsonc"));
  assert.deepEqual(config, {
    name: "tenko-club-staging",
    main: "worker.js",
    compatibility_date: "2026-12-01",
    workers_dev: false,
    preview_urls: false,
    assets: {
      directory: "../dist",
      binding: "ASSETS",
      run_worker_first: true,
      not_found_handling: "404-page",
    },
    d1_databases: [
      { binding: "DB", database_name: "tenko-club-staging", remote: false },
    ],
  });
});

test("every product has a stable SKU with no price or stock at installation", (t) => {
  const db = catalogue(t);
  const products = JSON.parse(read("site/products.json"));
  assert.deepEqual(
    db
      .prepare("SELECT * FROM products ORDER BY sku")
      .all()
      .map((row) => ({ ...row })),
    products
      .map(({ name }, i) => ({
        sku: ["arc-pocket", "twin-dock", "orbit-tray"][i],
        name,
        price_pence: null,
        stock: 0,
      }))
      .sort((a, b) => a.sku.localeCompare(b.sku)),
  );
});

test("D1 rejects duplicate or blank identities, invalid stock and imprecise prices", (t) => {
  const db = catalogue(t);
  const insert = db.prepare("INSERT INTO products (sku,name) VALUES (?,?)");
  for (const pair of [
    ["arc-pocket", "ABC"],
    ["", "ABC"],
    ["  ", "ABC"],
    [null, "ABC"],
    ["new", null],
    ["new", " "],
    ["new", ""],
  ]) {
    assert.throws(() => insert.run(...pair), /constraint failed/);
  }
  const change = db.prepare(
    "UPDATE products SET price_pence=?,stock=? WHERE sku=?",
  );
  for (const price of [0, -1, 0.5, "ten", Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(
      () => change.run(price, 0, "arc-pocket"),
      /constraint failed|cannot store/,
    );
  }
  for (const stock of [null, -1, 0.5, "ten", Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(
      () => change.run(1, stock, "arc-pocket"),
      /constraint failed|cannot store/,
    );
  }
  for (const pair of [
    [1, 0],
    [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
    [null, 1],
  ]) {
    assert.equal(change.run(...pair, "arc-pocket").changes, 1);
    assert.deepEqual(
      Object.values(
        db
          .prepare("SELECT price_pence,stock FROM products WHERE sku=?")
          .get("arc-pocket"),
      ),
      pair,
    );
  }
});

async function fetchLocal(path, env = {}, method = "GET") {
  const { default: worker } = await import("../cloudflare/worker.js");
  const response = await worker.fetch(
    new Request("https://example.test" + path, { method }),
    env,
  );
  const headers = response.headers;
  assert.equal(
    headers.get("content-security-policy"),
    "default-src 'none'; script-src 'self'; script-src-attr 'unsafe-inline'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  );
  assert.equal(
    headers.get("permissions-policy"),
    "camera=(), microphone=(), geolocation=(), payment=()",
  );
  assert.equal(headers.get("x-frame-options"), "DENY");
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.get("referrer-policy"), "no-referrer");
  assert.equal(headers.get("x-robots-tag"), "noindex, nofollow");
  return response;
}

async function empty(response, status, allow = null) {
  assert.equal(response.status, status);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("allow"), allow);
  assert.equal(response.body, null);
}

test("readiness checks the migrated database without returning any rows", async (t) => {
  const db = catalogue(t);
  const env = {
    DB: {
      prepare(sql) {
        assert.equal(sql, "SELECT 1 FROM products LIMIT 1");
        return { first: () => db.prepare(sql).get() };
      },
    },
  };
  for (const method of ["GET", "HEAD"])
    await empty(await fetchLocal("/api/health?a=b", env, method), 204);
});

test("unknown endpoints and write methods stay closed, including checkout", async () => {
  for (const path of [
    "/api",
    "/api/",
    "/api/checkout",
    "/api/health/",
    "/api/healthz",
  ]) {
    await empty(await fetchLocal(path), 404);
  }
  for (const method of ["POST", "PUT", "DELETE", "PATCH", "OPTIONS"]) {
    for (const path of ["/", "/api/health", "/api/checkout"]) {
      await empty(await fetchLocal(path, {}, method), 405, "GET, HEAD");
    }
  }
});

test("asset forwarding preserves the request, response, validators and real 404 status", async () => {
  for (const [path, method, status] of [
    ["/", "GET", 200],
    ["/apiary", "GET", 404],
    ["/unknown", "GET", 404],
    ["/app.js", "HEAD", 200],
    ["/styles.css", "GET", 304],
  ]) {
    const body = method === "HEAD" || status === 304 ? null : "original";
    const env = {
      ASSETS: {
        fetch(request) {
          assert.equal(request.url, "https://example.test" + path);
          assert.equal(request.method, method);
          return new Response(body, { status, headers: { ETag: "test" } });
        },
      },
    };
    const result = await fetchLocal(path, env, method);
    assert.equal(result.status, status);
    assert.equal(result.headers.get("etag"), "test");
    assert.equal(await result.text(), body ?? "");
  }
});

test("binding failures return no details and log only a fixed event", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  const fail = async () => {
    throw new Error("private diagnostic");
  };
  const env = {
    DB: { prepare: () => ({ first: fail }) },
    ASSETS: { fetch: fail },
  };
  await empty(await fetchLocal("/api/health", env), 503);
  await empty(await fetchLocal("/?private", env), 503);
  assert.deepEqual(
    log.mock.calls.map((c) => c.arguments),
    [[{ event: "binding_unavailable" }], [{ event: "binding_unavailable" }]],
  );
});

test("availability uses indexed holds and open orders without scanning history", (t) => {
  const db = catalogue(t);
  db.exec(read("cloudflare/migrations/0002_stock_holds.sql"));
  db.exec(read("cloudflare/migrations/0003_sandbox_orders.sql"));
  const plan = db
    .prepare("EXPLAIN QUERY PLAN SELECT units FROM held_stock WHERE sku=?")
    .all("arc-pocket")
    .map((row) => row.detail)
    .join("\n");
  assert.match(plan, /USING INDEX stock_holds_by_expiry/);
  assert.match(plan, /USING (?:COVERING )?INDEX sandbox_open_orders/);
});
