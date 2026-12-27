# Tenko Club

I built the Collection 001 desktop as a coming-soon catalogue. I can browse the three products, switch to their ASCII descriptions, save items locally, remove them and restore or empty the bin. I can tap the confirmation buttons or type Y or N. Orders, prices, personal information forms and payments are disabled.

## Policy Centre and materials

I open Policies on the desktop or Start menu, or use /#policies. I can open /#terms, /#shipping, /#returns, /#care, /#privacy, /#contact (device storage) and /#complaints directly. The sale terms and GBP postage examples are proposals. I have not enabled purchases, collected addresses or promised overseas delivery. I keep the [release checks and research](docs/decisions/0008-policy-centre.md) separate from customer copy.

I open More Info to see MATERIALS beneath the description. I use PET-G (FDM) and chrome vinyl trim for all three designs. The care guide is also available from the product window. I check this specification against the finished pieces before sale.

I keep basket and speaker changes in memory unless I enable their separate options in Storage. Turning an option on saves the current state over any earlier copy. Turning it off removes the saved copy. Older records without permission are ignored. I can clear site data in the browser to remove all records. The two choices use the matching storage key with a .remember suffix.

For Great Britain I allow 14 calendar days from acceptance to delivery, including making, finishing and packing. I check capacity and carrier cut-offs before accepting an order. The cancellation window is separate. I treat the coffee tool station as storage for a cooled, dry portafilter until I validate the production assembly under tamping loads.

## Launch timer

I show the launch date as white ASCII on black when the desktop first opens. I can dismiss it with × or Escape and reopen it from Start → Launch timer or the taskbar clock. Direct links and missing pages keep their own view.

I leave `data-launch` on `#launchTimer` in `site/index.html` empty until the launch is confirmed. To start the countdown I set it to the confirmed UTC timestamp in `YYYY-MM-DDTHH:mm:ssZ` format and publish through the usual pull request. I check the time zone before publishing. The timer uses the visitor’s clock, stops at zero and never opens orders. Clearing the value and republishing restores TBC.

## Sound effects

I use the pixel speaker beside the basket to mute or enable the interface. The clock hides on narrow phones to leave room for the controls. I play all eight effects at 80% of their original amplitude. Sounds start enabled but wait for interaction. If I open a missing URL directly, the alert waits for my first click. I opt in through Storage to remember my choice on this device. When browser storage is blocked the choice lasts for the current page. Reduced motion also skips the typing taps.

## Local checks

I use Node 24.15 or later in the Node 24 line. I run `npm ci`, then `npm run check`. This checks JavaScript syntax, creates the deployable site in dist, checks the Worker against its generated types and runs the Node tests. I use `npm run coverage` for the covered modules and `npm run mutate` for the Worker, stock holds, sandbox checkout, launch timer, sound engine and basket decoder. I run the assembled scripts in jsdom with a test audio device and check playback in a browser separately. Prettier formats the source. No development package is served to visitors.

## Editing the collection

I edit names, descriptions and ASCII portraits in site/products.json. I replace the three photos in site/ in place, keeping arc.jpg, twin.jpg and orbit.jpg in that order. I keep the product order stable because basket quantities are stored by position. I change the collection storage key before reassigning positions. The site does not keep addresses or card details. A blocked storage write shows a warning. Changes in other tabs cancel stale confirmations. Simultaneous edits are last-write-wins.

## Release

I publish the non-transactional collection on GitHub Pages at https://tenko.club. I run the same checks in pull requests and on main. The Pages workflow publishes only the tested dist artifact from main. DNS stays at GoDaddy. I verify both HTTPS names, check an unknown path returns 404 and test saved items after a reload. I can roll back by reverting a release through a pull request and rerunning the workflow. I keep checkout off Pages under [GitHub’s hosting rules](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

Before opening orders I need confirmed product specifications, prices, seller details, stock, shipping and returns terms, and a payment provider with trusted server-side pricing and verified order notifications.

## Missing pages

I use the More Info terminal to show a 12-line ASCII 404 for unknown paths and hashes. I keep the artwork within 46 columns and use normal-weight characters so the punctuation stays legible. The accessible label reads 404. Collection and Desktop return to working pages.

## Local Cloudflare staging

I use Node 24.15+ in the 24 line and the pinned development tools. No Cloudflare login, customer data, payment credentials or card is needed.

```sh
npm ci --ignore-scripts
npm run check
npm run staging:check
npm run staging:dev
```

I open http://127.0.0.1:8787 and use Ctrl-C to stop. The check packages the Worker in a dry run. The dev command applies pending migrations to local D1 and serves the same ten files with staging headers. I expect `curl --max-time 5 -i http://127.0.0.1:8787/api/health` to return an empty 204 once the catalogue table is readable. A binding failure returns 503. An unknown page shows the terminal with HTTP 404. A POST to checkout returns 405. The basket stays on the device.

I keep local D1 state under cloudflare/.wrangler. I never commit credentials or generated types. I use only the local and dry-run commands above for development. An actual Wrangler deploy can create remote resources even without a database ID. See [my staging decision and verification notes](docs/decisions/0004-cloudflare-staging.md).

I use the [store launch plan](docs/store-launch.md) to review account access, payments, UK selling requirements, testing and rollback before enabling orders.

### Checking stock holds offline

I run `npm run staging:reservations` after the build to test the [private stock reservation service](docs/decisions/0005-stock-holds.md) with a disposable local D1 database. The test sets example stock and prices inside that temporary database only. It exercises two simultaneous checkout scenarios, an expired basket and a lost response. I can run it repeatedly without a provider account.

My browser basket stays local. Adding an item, removing it, restoring it or emptying the bin has no effect on inventory. There is no public stock-hold or payment endpoint. The three catalogue entries remain unpriced with zero stock until I approve real values.

### Remote staging

I deployed a private Worker with an isolated EU staging database. It has no public URL. I tested it through a remote service binding, verified the catalogue migrations and restored a copy of the database locally. I keep remote IDs and backups outside Git and the site. My [staging runbook](docs/decisions/0006-remote-staging.md) covers checks and recovery. The public website still runs on GitHub Pages with orders closed.

### Testing hosted checkout

I run `npm run staging:checkout` after the build. It uses the official Stripe SDK with an offline transport and a fresh, disposable D1 database. I keep the [sandbox order service](docs/decisions/0007-stripe-sandbox.md) separate from the Worker entry point. The public desktop never calls Stripe. The tests check signed notifications, retries, expiry, rejected requests and a single stock deduction when a payment is reported twice. Only the temporary test database has sample prices. The private Worker and its remote database still use the earlier staging release.
