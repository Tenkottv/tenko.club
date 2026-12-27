# Changes

## Collection 001 · Unreleased

I set the proposed Great Britain delivery window to 14 calendar days including production and postage. I clarified that the coffee tool station is for storing cooled equipment pending physical tamping tests.

I added a seven-section Policy Centre, proposed delivery rates and cancellation wording. I separated the PET-G and chrome vinyl specification from each product description and linked the care guide. I made basket and sound persistence independent opt-ins. Existing saved information without permission is ignored and enabling storage replaces it with the current state. Orders remain closed.

I added a white ASCII launch popup to the desktop. It shows TBC until I confirm the launch time. I can reopen it from Start or the taskbar clock.

I replaced the clothing launch concept with the desktop collection. I added a shared More Info and 404 terminal, a T Start icon, a basket that stays on this device, a Recycle Bin and confirmation prompts. I removed illustrative prices, fake orders and disconnected signup forms from the release.

I added GitHub Pages publishing from main for the non-transactional collection and kept the custom domain at GoDaddy.

I redrew the 404 digits with twelve rows of printable ASCII and sized them to the terminal so the individual characters stay visible on phones.

I added eight short original interface sounds, including quieter typing taps and a two-note 404 alert. I can switch them off with the taskbar speaker and the site remembers my choice.

I lowered all eight effects by 20% while keeping their relative levels and mute behaviour unchanged.

I added local Cloudflare staging with a read-only Worker, security headers and an unpriced, zero-stock D1 catalogue. I kept the existing desktop, GitHub Pages release and closed checkout unchanged.

I added private basket validation and temporary stock holds in local D1. My tests use catalogue prices, reserve an entire basket together and handle simultaneous buyers, repricing, lost responses and expired holds. I kept the desktop and public checkout behaviour unchanged.

I provisioned the separate EU staging database, verified its migrations and compared a restored export with the original catalogue. I left the live website and email routing unchanged.

I deployed the private staging Worker on Cloudflare Free. I verified all ten assets, database readiness and blocked checkout through a private binding. No public staging address was enabled.

I added a private Stripe sandbox checkout. A server-priced hold can become one hosted session, and a lost response cannot make the same stock available to another buyer. I kept the desktop and remote staging database unchanged.

I verify signed notifications against Stripe's current session and the reserved products. A paid test order deducts stock and queues a single dispatch record together. Confirmed expiry releases stock. I fixed basket replays so they show the order's actual state, and indexed the open orders to avoid scanning expired baskets.
