# 4. Keep the store foundation isolated from the live catalogue

I chose a Cloudflare Worker with static assets and D1 for local staging on 26 December 2026. I still release the coming-soon desktop from GitHub. I will move the storefront off [GitHub Pages before commerce](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). I have no live order intake or payment processing in this change.

## Why I chose this boundary

- I can run the real Workers runtime and D1 migrations locally and review a single origin for the future shop. D1 gives me integer amounts, constraints and transactional batches. The three product names match the existing catalogue. I keep explicit SKUs so reordering an icon cannot reprice a future order.
- I considered a static storefront with fixed payment links. That would be quick for single items, but would leave me without an atomic stock reservation across this basket. I also considered a hosted commerce platform. It would reduce back-office work at a recurring cost and introduce another storefront integration. I will reconsider it if fulfilment or tax complexity outweighs running a small backend.
- I use Wrangler as a development dependency for local D1, the Worker runtime, generated bindings and packaging. I use TypeScript as a development dependency for strict checks on JavaScript against those bindings. I serve neither package to visitors.

## What I can prove locally

I allow only GET and HEAD. I check the products table on /api/health and return no records. I reject unknown API routes and forward other reads to the internal asset binding. There are no outbound internet requests in the Worker. I preserve status codes, validators and bodies. I log only a fixed binding_unavailable event on binding failure. I can count readiness failures and 5xx responses in local Wrangler output. No remote monitoring is active.

I use a restrictive default content policy, deny framing, forms, camera, microphone, location and browser payment access, suppress referrers and request no indexing. Existing desktop controls need inline handler and style attributes. I must remove those exceptions and test the resulting policy before exposing checkout. No indexing is a crawler hint. I will require authentication for remote staging.

I route every staging request through the Worker to test consistent headers, including errors. This consumes the dynamic invocation allowance if deployed. Before launch I will review the cost of [static asset headers](https://developers.cloudflare.com/workers/static-assets/headers/) and [selective Worker routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/). A Worker-only header cannot protect a response that bypasses the Worker.

I keep the [configuration](https://developers.cloudflare.com/workers/wrangler/configuration/) separate from the Pages artifact. The Free plan is a staging constraint. I have no public routes, workers.dev address or version URLs configured. Local mode and a dry run do not provision a remote database. A real deployment can auto-provision one. I will select the [D1 jurisdiction](https://developers.cloudflare.com/d1/configuration/data-location/) at creation and bind the verified staging database explicitly before any deployment. I will keep production separate.

## Verification record

I used Node 24.24.0, Wrangler 4.177.0 and TypeScript 6.0.3. I checked [Worker type generation](https://developers.cloudflare.com/workers/languages/typescript/), [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/), [prepared statements](https://developers.cloudflare.com/d1/worker-api/prepared-statements/), [SQLite STRICT tables](https://www.sqlite.org/stricttables.html) and the [Node SQLite test API](https://nodejs.org/docs/latest-v24.x/api/sqlite.html).

- I ran `node --test tests/cloudflare.test.js` before implementation. All seven failed with ENOENT or ERR_MODULE_NOT_FOUND. After correcting the expected sort order to compare by SKU, the same seven passed.
- I ran `npm run check` and got 30 passes, zero failures, including lint, build and a successful strict Worker typecheck. I ran `npm run coverage` and measured 100% of Worker lines, branches and functions. I ran `npm run mutate` and killed 49/49 Worker mutants, 198/198 across the configured JavaScript modules. Stryker does not mutate SQL. I exercised the migration with constraints, exact integer boundaries, nulls, invalid types and duplicate keys in SQLite, then applied it to local D1.
- I ran `npm run staging:check` and saw 10 assets, DB and ASSETS, followed by “--dry-run: exiting now.” I ran `npm run staging:dev` and counted three products with null prices and zero stock. I checked both readiness methods, both checkout methods, the API root and a blocked POST to the site root. I compared all ten response bodies with dist, including the nested missing-page response. All matched. In a browser I opened Collection, Orbit Tray, More Info and the cart confirmation, cancelled it and opened a nested missing path. The terminal showed the ASCII 404.
- I compared `npm run staging:dev` on 8787 with `npx wrangler dev --assets ./dist --ip 127.0.0.1 --port 8788 --local --compatibility-date=2026-12-01`. I timed full GET / bodies with Node fetch and performance.now(), a five-second timeout, ten warm-ups and 100 samples per listener in alternating order. I checked each body against dist/index.html. The local asset-only median was 2.90 ms and p95 was 4.15 ms. With the Worker they were 3.91 ms and 6.09 ms. These numbers describe one local run. I still need real network and load measurements.

## Rollback

I stop the local runtime and revert the change through a pull request. I leave its local database intact. This local step made no remote changes. I recorded the later [staging database setup and recovery](0006-remote-staging.md) separately. If I later deploy, I keep the previous Worker version and compatible schema available, restore into an isolated copy first and reconcile orders before reopening writes. I never use a database rollback as a refund.
