# 7. Keep payment testing separate from the catalogue

I chose [Stripe-hosted Checkout](https://docs.stripe.com/api/checkout/sessions/create) for guest orders and a [claimable sandbox](https://docs.stripe.com/cli/sandbox) for provider tests. On 27 December 2026 I opened a seven-day test environment without activating a merchant account, purchasing a plan or entering card details. I used an isolated Stripe CLI profile with owner-only permissions outside the repository. I keep account access, Checkout URLs and credentials out of the site and test output. I can let this temporary environment expire.

I rejected fixed Payment Links because the order must follow my server-side stock decision. An embedded form adds a merchant-controlled page to the card-entry flow. I also considered testing entirely offline. That would have missed provider contract changes. I use Stripe 23.4.0 for request encoding and signature verification. I import the existing Cloudflare D1 types explicitly in a separate strict TypeScript check because the SDK's Node globals conflict with the generated Worker globals. I still check the Worker against Wrangler's generated declarations.

## Reservation to redirect

I test only in a disposable local D1 database. I apply the third migration there. My private remote database remains on the first two migrations. No payment code runs on the deployed Worker or GitHub Pages.

I promote a current hold in one guarded D1 write. I use integer pence, [Stripe's 30p GBP minimum](https://docs.stripe.com/currencies) and a conservative internal limit of 99,999,999p. I generate an opaque order reference inside SQLite and send the original lines sorted by SKU, a card-only allowlist and fixed loopback return addresses. Neither address confirms payment. I disable adaptive pricing, bound each SDK request to eight seconds and leave retries to the caller.

I reuse the [same idempotency key](https://docs.stripe.com/api/idempotent_requests) and immutable parameters for up to 30 minutes after starting an order. I then require manual investigation, well before Stripe can prune the key at 24 hours. A pending order retrieves its existing session. I bind the session before returning a hosted URL. A creating or pending order holds stock even after the basket timer runs out. I check stalled orders against Stripe before releasing any stock. This deliberately risks temporary underselling when the provider is unavailable.

## Verification and recovery

I saw `ERR_MODULE_NOT_FOUND` on the first `node --test tests/checkout.test.js` run. Both initial tests then passed. I ran `npm run typecheck` with the Worker and SDK checked separately. I verified a real sandbox request by forwarding SDK request parameters through a separate Stripe CLI 1.57.0 profile at API version 2026-12-16.endive. I opened a £2 two-line synthetic checkout, retrieved the same unpaid session and expired it. I used no live payment method. I made no price or stock change outside disposable data.

I can stop calling the module, reconcile outstanding sessions and roll back code by pull request. I retain order records and use a forward migration for schema repairs. I will keep public checkout disabled until authentication, shipping, tax, refunds, reconciliation, alerting, legal disclosures and provider approval are complete.
