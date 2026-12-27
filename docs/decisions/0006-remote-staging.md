# 6. Separate the staging database from public hosting

I provisioned an isolated Cloudflare D1 database and deployed a private Worker on 27 December 2026. I wanted to verify the real migration and recovery path before receiving orders. I kept the existing catalogue, DNS, email routing and GitHub Pages deployment unchanged. No customer or payment data is in this database.

## Hosting and access

I chose the [EU jurisdiction](https://developers.cloudflare.com/d1/configuration/data-location/) for staging at creation. A location hint would not constrain the database. Jurisdiction cannot be edited afterwards. This choice applies to test data only. I still need a separate review of production processing, access, backups and transfers.

I used a separate [Wrangler profile](https://developers.cloudflare.com/workers/wrangler/profiles/) for this account and the [system keychain](https://developers.cloudflare.com/workers/wrangler/commands/general/#storing-oauth-credentials-in-the-os-keychain) for encrypted OAuth storage. I limited the optional permissions to account read, D1 write and Workers Scripts write. Wrangler also requires user read and background access. I did not grant DNS, route or billing write scopes. I can revoke the connection from Cloudflare's Connected Applications and reauthorise the named profile if needed.

I considered automatically creating resources on deploy. That could create a second database outside my selected jurisdiction. I also considered testing against the remote database during development. That could mix disposable test prices and inventory with the shared staging catalogue. Instead I keep the checked-in configuration local and supply the exact staging binding separately for remote operations. I keep both environments outside the production release workflow.

## How I reproduce the checks

I use the repository's pinned Wrangler version from the repository root. I verify the selected user and account with `wrangler whoami`, then compare `wrangler d1 list` and `wrangler d1 info tenko-club-staging` with my private configuration. I never rely on the default login or assume that a matching database name identifies the account.

My untracked configuration at `.wrangler/tenko-staging.jsonc` copies the checked-in staging settings. I set the exact account ID and database ID, keep the DB binding and use these paths relative to the configuration file.

| Field | Path |
| --- | --- |
| main | ../cloudflare/worker.js |
| assets.directory | ../dist |
| d1_databases[0].migrations_dir | ../cloudflare/migrations |

I keep `workers_dev` and `preview_urls` false, declare no routes and keep `remote` false on the local binding. The last setting controls development bindings. Explicit remote commands still affect the hosted database. I check that only the expected ten files are in the built site and that the private configuration, database exports and credentials are outside dist and Git.

I set `CLOUDFLARE_AUTH_PROFILE=tenko-club-staging` and `CLOUDFLARE_AUTH_USE_KEYRING=true` for these checks. I confirm the account matches the private configuration before running any remote command. The following checks do not change remote resources.

```sh
npm run check
npx --no-install wrangler deploy --config .wrangler/tenko-staging.jsonc --dry-run
npx --no-install wrangler d1 migrations list DB --config .wrangler/tenko-staging.jsonc --remote
npx --no-install wrangler d1 execute DB --config .wrangler/tenko-staging.jsonc --remote --command="PRAGMA quick_check"
npx --no-install wrangler deployments list --config .wrangler/tenko-staging.jsonc --json
npx --no-install wrangler versions list --config .wrangler/tenko-staging.jsonc --json
```

For the initial empty database I reviewed the two pending files before running `wrangler d1 migrations apply DB --remote --config .wrangler/tenko-staging.jsonc`. I will check the migration list and take a backup before any future change. I will stop if the target, plan, migration names or contents differ from what I reviewed.

## Evidence and operating limits

- I ran `npm run check` at revision 389734d. All 39 tests passed. I checked both configurations with a dry run. Both packaged ten assets with DB and ASSETS bindings. The tests and mutation results for this revision are in [my reservation checks](0005-stock-holds.md#verification-record).
- I verified both [migrations](https://developers.cloudflare.com/d1/reference/migrations/) in the remote history and found no pending migrations. The remote integrity check returned ok. Arc Pocket, Twin Dock and Orbit Tray each had a null price and zero stock. No holds existed. The database used the expiry index for active stock.
- I verified the availability of a [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) recovery point. I restored a [remote SQL export](https://developers.cloudflare.com/d1/best-practices/import-export-data/) into a separate in-memory SQLite database. I compared the two tables, view, index, migration list and catalogue rows with a clean local migration. The schema and data matched. Integrity and foreign-key checks passed. I did not roll back the hosted database. A complete recovery drill on a separate hosted database remains a launch check.
- I confirmed that the staging target had zero versions and zero deployments before I published the first version. I checked the account, plan, database identity, asset list and deployment settings again after email verification.
- I confirmed Workers Free as the current plan and used the included [D1 allowance](https://developers.cloudflare.com/d1/platform/pricing/). I did not start a paid subscription. I will check usage and the actual plan before increasing traffic. I have not enabled customer-facing writes, scheduled jobs or payment processing.

## First private deployment

I ran `npm run check` at revision ebae6da and all 39 tests passed. I ran `wrangler deploy --config .wrangler/tenko-staging.jsonc --dry-run` with Wrangler 4.177.0 and verified the asset list and bindings. After those checks I used the same configuration for deployment. Wrangler reported no targets. I checked the deployment and version lists, then inspected the active version with `wrangler versions view`. Version 1 had the full deployment allocation, the ASSETS binding and the exact D1 ID I expected. This allocation applies only to the staging Worker.

I checked the Domains tab for the staging Worker. The [default Worker URL](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) and [preview URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/) were both off. There were no custom domains or zone routes. I also checked that the dashboard showed Ready and No URLs enabled. The public website stayed on GitHub Pages.

I tested the deployed version through a [remote service binding](https://developers.cloudflare.com/workers/development-testing/#remote-bindings). For this check I used a temporary local configuration with a single service binding named STAGING targeting tenko-club-staging, with `remote` true. I opened it using [getPlatformProxy](https://developers.cloudflare.com/workers/wrangler/api/#getplatformproxy) with remote bindings enabled, no environment files and persistence off. I sent only the checks below through the binding, with a nine-second request timeout, then disposed of the proxy. I did not enable a temporary public route.

| Check | Observed result |
| --- | --- |
| GET and HEAD /api/health | Both returned 204 with empty bodies, confirming that the Worker could read the remote products table. |
| GET and POST /api/checkout | GET returned 404. POST returned 405 with Allow set to GET and HEAD. Both bodies were empty. |
| The homepage, eight supporting assets and a missing nested path | The first nine returned 200. The missing path returned 404. All ten response bodies matched the corresponding local files by SHA-256. |
| Response controls | All 14 responses denied framing and indexing and disabled content sniffing. All API responses set no-store. |
| After the checks | D1 still had three unpriced products, zero stock and zero holds. Both public HTTPS names returned 200. Authoritative DNS and the three mail exchangers were unchanged. |

The service binding tests cover internal application behaviour. I still need authenticated browser access and staff access checks before sharing any staging address. The reservation service remains private to local tests. I have not connected it to an HTTP route or payment session.

## Recovery

I can keep both public URL switches off, leave the Worker unrouted and stop calling it. This is the first deployment, so there is no previous Worker version to switch to. For later releases I will verify the prior version and schema compatibility before moving staging traffic back. Reverting the Git branch does not undo hosted resources. I will preserve the database and migration history, verify recovery on a separate copy and use a reviewed forward change for any schema correction. I will get explicit approval before deleting stored data or changing production.
