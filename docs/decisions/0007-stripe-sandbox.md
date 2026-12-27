# 7. Keep payment testing separate from the catalogue

I chose [Stripe-hosted Checkout](https://docs.stripe.com/api/checkout/sessions/create) for guest orders and a [claimable sandbox](https://docs.stripe.com/cli/sandbox) for provider tests. On 27 December 2026 I opened a seven-day test environment without activating a merchant account, purchasing a plan or entering card details. I used an isolated Stripe CLI profile with owner-only permissions outside the repository. I keep account access, Checkout URLs and credentials out of the site and test output. I can let this temporary environment expire.

I rejected fixed Payment Links because the order must follow my server-side stock decision. An embedded form adds a merchant-controlled page to the card-entry flow. I also considered testing entirely offline. That would have missed provider contract changes. I use Stripe 23.4.0 for request encoding and signature verification. I import the existing Cloudflare D1 types explicitly in a separate strict TypeScript check because the SDK's Node globals conflict with the generated Worker globals. I still check the Worker against Wrangler's generated declarations.

## Reservation to redirect

I test only in a disposable local D1 database. I apply the third migration there. My private remote database remains on the first two migrations. No payment code runs on the deployed Worker or GitHub Pages.

I promote a current hold in one guarded D1 write. I use integer pence, [Stripe's 30p GBP minimum](https://docs.stripe.com/currencies) and a conservative internal limit of 99,999,999p. I generate an opaque order reference inside SQLite and send the original lines sorted by SKU, a card-only allowlist and fixed loopback return addresses. Neither address confirms payment. I disable adaptive pricing, bound each SDK request to eight seconds and leave retries to the caller.

I reuse the [same idempotency key](https://docs.stripe.com/api/idempotent_requests) and immutable parameters for up to 30 minutes after starting an order. I then require manual investigation, well before Stripe can prune the key at 24 hours. A pending order retrieves its existing session. I bind the session before returning a hosted URL. A creating or pending order holds stock even after the basket timer runs out. I check stalled orders against Stripe before releasing any stock. This deliberately risks temporary underselling when the provider is unavailable.

## Decide from provider evidence

I use Stripe's [error guidance](https://docs.stripe.com/error-low-level) and [error codes](https://docs.stripe.com/error-codes). I release an order on its first failed creation only for a Stripe HTTP 400 invalid request with a missing or unknown parameter or an amount outside limits. I mark a retry before sending it, in the same [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/) as the claim and quote. This prevents a second caller's error from releasing a first caller's potentially payable order. On timeout, server errors or uncertain rejections I keep the reservation and require retry or review. Replaying the same basket returns its current order state. Reusing the attempt with another basket returns a conflict.

I verify the [webhook signature](https://docs.stripe.com/webhooks) over the original bytes with Stripe's SDK and its timestamp tolerance. I accept only test Checkout completion and expiry from the direct account. I look up the session ID already attached to my order and [retrieve the current session](https://docs.stripe.com/api/checkout/sessions/retrieve) using the server's credentials. I check the order reference, mode, currency, total and session identity. A completed session must also be paid, with a succeeded test PaymentIntent for the full GBP amount, and an untruncated exact set of SKUs, unit amounts, quantities and line totals. A mismatch keeps stock reserved. I release an expired, unpaid session only if there is no intent or the expanded test GBP intent is cancelled with zero funds received.

I use a guarded transition from pending and unique session, event and payment references. A [SQLite trigger](https://www.sqlite.org/lang_createtrigger.html) deducts every purchased unit and writes one dispatch record in that statement. Missing or insufficient stock aborts the statement. A second delivery cannot debit inventory again. This test queue has no consumer, so it sends nothing. I skip expired baskets via the existing deadline index and use a [partial index](https://www.sqlite.org/partialindex.html) for orders still awaiting a provider decision.

## Operating the test

I run `npm run staging:checkout` with no credentials. Stripe's public SDK examples sign offline fixtures locally, and a test transport supplies responses without an external request. For the provider check I used [Stripe CLI forwarding](https://docs.stripe.com/cli/listen) on loopback for checkout.session.expired alone. I kept the temporary listener signing material in the test process, forwarded only the unmodified event bytes and signature to the service and shut down the listener. I verified the two original SKUs, prices and quantities against Stripe's expanded lines. I checked all three sessions afterwards. All were expired and unpaid with no payment intent. I did not run a card or customer transaction. The successful payment path was simulated offline.

I count `sandbox_open` by readiness and `sandbox_notification` by outcome. I log fixed `sandbox_open_failed` and `sandbox_notification_failed` events on exceptions. No telemetry includes customer information, identifiers or raw requests. I investigate unmatched sessions and review outcomes, reconcile uncertain creates and retry transient failures with the original attempt. I keep internal exceptions away from public responses and logs. I will require a durable retry path and operator alerts before exposing callbacks. There is no Internet-facing listener or automatic recovery job here.

## Verification and recovery

I saw `ERR_MODULE_NOT_FOUND` on the first `node --test tests/checkout.test.js` run. Both initial tests then passed. I ran `npm run typecheck` with the Worker and SDK checked separately. I verified a real sandbox request by forwarding SDK request parameters through a separate Stripe CLI 1.57.0 profile at API version 2026-12-16.endive. I opened a £2 two-line synthetic checkout, retrieved the same unpaid session and expired it. I used no live payment method. I made no price or stock change outside disposable data.

I can stop calling the module, reconcile outstanding sessions and roll back code by pull request. I retain order records and use a forward migration for schema repairs. I will keep public checkout disabled until authentication, shipping, tax, refunds, reconciliation, alerting, legal disclosures and provider approval are complete.

### Verification record

- I ran `node --test tests/checkout.test.js` before the callback existed and got “shop.receive is not a function”. I also reproduced “held” instead of “paid” on replay. I corrected the lifecycle lookup, first-request rejection and zero-funds cancellation handling. I ran `npm run staging:checkout` and all 13 tests passed. Eight concurrent signed notifications with two event IDs produced one deduction and one test dispatch record. I verified rollback on missing stock, a missing SKU and a repeated event ID across orders.
- I ran `npm run check` on Node 24.24.0 with 57 tests passing. I ran `npm run coverage` and measured 100% of reported lines, branches and functions, including both order modules. I ran `npm run staging:check` and saw ten assets and a successful dry run. `npm audit --audit-level=low` reported zero known vulnerabilities. I checked all ten release files for sandbox code and credential markers and found none.
- I ran `npm run staging:db -- --persist-to "$TEMP_DB"` twice against a new local directory. The second invocation reported “No migrations to apply!” I queried three product rows with no stock or prices, zero orders and zero dispatch jobs. I did not run remote migrations.
- I ran `node --test tests/cloudflare.test.js` after adding a query plan check. The first implementation returned “SCAN hold” and failed. After I split the two disjoint sets with UNION ALL and added the partial index, all eight tests passed. The checkout tests verify both paths and rule out counting a basket twice.

### Performance

I timed `SELECT units FROM held_stock WHERE sku=?` using Node 24's in-memory SQLite, one prepared statement, 10,000 expired and 20 current single-item baskets, 20 warm-up calls and 300 measured calls. I checked the returned count on every call. The initial order-aware join scanned the entire history. Its median was 2.9924 ms under concurrent mutation testing. With indexed lookups the median under that workload was 0.0230 ms. I repeated the comparison without the mutation run. The earlier basket-only schema measured 0.0137 ms median and 0.0168 ms p95. The final order-aware schema measured 0.0147 ms median and 0.0155 ms p95. I use the query plan as the regression check because local microbenchmarks vary with system load and cannot predict hosted D1 response times.

### Mutation checks

I tested all changed application JavaScript. I used the repository's 90% threshold. Stryker mutates the JavaScript, so I checked SQL separately using D1 rollback, contention, replay and SQLite query plan assertions.

```sh
npm run mutate -- --mutate cloudflare/checkout.js,cloudflare/reservations.js --commandRunner.command "node --test tests/checkout.test.js tests/reservations.test.js" --concurrency 4 --reporters clear-text,json
npm run mutate -- --mutate cloudflare/checkout.js:127-135,cloudflare/checkout.js:177-187,cloudflare/checkout.js:214-251 --commandRunner.command "node --test tests/checkout.test.js" --concurrency 3 --reporters clear-text,json
npm run mutate -- --mutate cloudflare/reservations.js:5-10,cloudflare/reservations.js:93-93 --commandRunner.command "node --test tests/reservations.test.js" --concurrency 3 --reporters clear-text,json
```

I measured 99.77% over 433 mutations. The joint run caught 376 directly, timed out on 56 and left one survivor. Separate runs caught all 86 and 32 mutations in the affected ranges, with no timeouts. I matched the original 38 checkout and 18 reservation timeouts to those detections by file, location, mutator and replacement. That gives me 432 detections across both modules. I checked the final SQL index revision with the full test and coverage suites.

The one survivor removes the object type check for the expanded cancelled intent. A string ID still fails the strict test-mode check because it has no livemode field. I retain the guard for TypeScript narrowing.
