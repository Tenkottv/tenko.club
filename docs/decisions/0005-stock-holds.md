# 5. Reserve a complete basket in one database write

I added a private, local stock reservation on 27 December 2026. My storefront still has no checkout route. This is the part I can verify before setting real prices, connecting a payment provider or moving the website.

## Boundary and decisions

I call `reserveBasket(db, attemptId, items)` inside the server process. I use a fresh random UUID per checkout attempt and retain it for retries. It belongs to the server. I do not treat it as evidence of customer identity. The function accepts a nonblank, well-formed identifier of at most 64 UTF-16 code units with no NUL or surrounding whitespace and an array of one to three product lines. Each line must own exactly the sku and quantity fields. I apply the same identifier checks to SKUs and require a positive integer quantity. I combine duplicates before enforcing the desktop limit of 99 per SKU. I sort by SKU and use that normalised JSON as the exact comparison for retries. I never take an amount from a caller.

I return one of five results.

| Result | What I do |
| --- | --- |
| invalid | I reject the malformed basket before contacting D1. |
| unavailable | I leave every unit free if any SKU is unknown, unpriced or short of stock, or if the subtotal is unsafe. |
| held | I return the original quantities, unit prices and merchandise subtotal in integer GBP pence, plus the expiry time in UTC epoch seconds. |
| conflict | I reject a changed basket under a previously successful attempt ID. |
| expired | I require a fresh attempt. A retry never extends the original hold. |

I chose 30 minutes for this local pre-payment experiment. A hold counts against available stock while its expiry is strictly later than the database clock. I leave physical stock unchanged. An expired snapshot remains available to detect a stale retry. An unsuccessful attempt writes no snapshot. I can retry after a transient database failure with the same attempt ID and basket. If the first write committed but its response was lost, I receive the original hold.

I checked [D1 SQL support](https://developers.cloudflare.com/d1/sql-api/sql-statements/), [D1 JSON queries](https://developers.cloudflare.com/d1/sql-api/query-json/), [transactional batches](https://developers.cloudflare.com/d1/worker-api/d1-database/), [ambiguous write timeouts](https://developers.cloudflare.com/d1/best-practices/retry-queries/), [SQLite isolation](https://www.sqlite.org/isolation.html), [JSON table functions](https://www.sqlite.org/json1.html) and [integer sums](https://www.sqlite.org/lang_aggfunc.html).

## Why a single snapshot

I use one parameterised INSERT with a stock and price condition on every line. I require the number of available lines to equal the number requested. At most three lines of 99 units each at the catalogue's maximum integer price still fit a signed 64-bit SQLite sum. I reject a subtotal above JavaScript's safe integer limit before returning it to JavaScript. A unique attempt ID prevents double holds. I look up the result in the same D1 batch.

I rejected reading stock first and writing later because two buyers could observe the same last unit. A batch of independent conditional inserts could still commit only part of a basket, since a zero-row write succeeds. I also considered deducting physical stock immediately and running an expiry job. A missed job would make abandoned baskets hide real stock. Instead I index expiry and count only active quantities. I will measure the cost of expanding active snapshots before launch and consider indexed line rows if the active set grows.

## Operating limits and rollback

I log only the fixed event `reservation_failed` on database exceptions and propagate the failure to the internal caller. I will count outcomes and latency at the eventual checkout boundary, keep raw errors out of public responses and avoid recording baskets, IDs or addresses in telemetry. I have no remote metrics or automated retries here.

I must implement provider-aware pending, paid, cancelled and expired states before issuing any payment session. Once a buyer can pay, I cannot release stock on this timer alone. I will verify provider state, enforce order ownership, set channel allocations, include delivery and tax, define data retention and test recovery before opening checkout. I will leave the browser basket, stock holds and paid orders independent.

I can stop using this module and revert its caller through a pull request. The additive migration does not change the products table. I leave existing holds and migration history intact and use a reviewed forward migration for any future schema correction.

## Verification record

I used Wrangler 4.177.0 with [getPlatformProxy](https://developers.cloudflare.com/workers/wrangler/api/#getplatformproxy), remote bindings off, persistence off and no environment files. I applied both migrations to disposable local D1. The test uses Wrangler's version-pinned SQL splitter. I will recheck its unstable API whenever I update Wrangler.

- `node --test tests/reservations.test.js` failed before implementation with ERR_MODULE_NOT_FOUND. A follow-up test reproduced “invalid input reached D1” with invalid identifiers. I rejected malformed strings, arrays and inherited fields before passing values to SQL.
- I ran `npm run check` on Node 24.24.0. The build, syntax checks, strict types and all 39 tests passed. I ran `npm run coverage` and measured 100% of reservation lines, branches and functions. I ran `npm run staging:db` and `npm run staging:check`. The local migration applied and the dry run packaged ten assets. I separately counted three persistent product rows, zero priced products, zero stock and zero reservations.
- I checked duplicate and reordered lines, invalid shapes, price injection, quantity boundaries, exact maximum amounts, partial stock, simultaneous buyers, a changed basket, replays after repricing and expiry. I simulated a lost response after committing to D1, confirmed the row existed before retrying, changed the catalogue price and verified the original amount and expiry were returned.
- I repeated the two-SKU last-set test with 100 independent rounds of 20 concurrent attempts on one disposable D1 binding. I expired each previous round's hold and checked the active quantities after each batch. Exactly 100 attempts held complete sets and the other 1,900 returned unavailable. EXPLAIN QUERY PLAN confirmed use of the expiry index. I ran this as a stress check alongside mutation tests, so I do not treat it as a production latency estimate.
- I ran `npm run mutate -- --concurrency 3`. All 120 reservation mutants and all 318 configured JavaScript mutants were killed, with no survivors or timeouts. This test does not mutate individual SQL operators. I separately injected an in-memory change to renew an active hold on conflict. My original test could miss the renewal when a retry arrived within the same second. I moved the test deadline back by 60 seconds. The injected change then failed the expiry assertion and the unchanged implementation passed all nine reservation tests.
- I repeated the 100-round stress check after validation changes with no mutation run in progress. The same 100 full holds and 1,900 unavailable responses were observed. I timed the entire group of twenty calls with Node performance.now() and Promise.all. The local median was 73.06 ms per group and p95 was 161.96 ms. There was no reservation service to benchmark on the original desktop.
