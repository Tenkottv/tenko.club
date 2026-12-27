# 6. Separate the staging database from public hosting

I provisioned an isolated Cloudflare D1 database on 27 December 2026. I wanted to verify the real migration and recovery path before receiving orders. I kept the existing catalogue, DNS, email routing and GitHub Pages deployment unchanged. No customer or payment data is in this database.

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
- I confirmed that the Worker had zero published versions and zero deployments at this checkpoint. The database is independent of Worker deployment. I will confirm account readiness, inspect the exact target and check [Workers hosts](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/), [version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/) and custom routes before treating staging as private and ready.
- I used the included [D1 allowance](https://developers.cloudflare.com/d1/platform/pricing/) and did not start a paid subscription. I will check usage and the actual plan before increasing traffic. I have not enabled customer-facing writes, scheduled jobs or payment processing.

## Recovery

I can stop deployment activity and leave the database unused. Reverting the Git branch does not undo hosted resources. I will preserve the database and migration history, verify recovery on a separate copy and use a reviewed forward change for any schema correction. I will get explicit approval before deleting stored data or changing production.
