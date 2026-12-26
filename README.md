# Tenko Club

I built the Collection 001 desktop as a coming-soon catalogue. I can browse the three products, switch to their ASCII descriptions, save items locally, remove them and restore or empty the bin. I can tap the confirmation buttons or type Y or N. Orders, prices, personal information forms and payments are disabled.

## Local checks

I use Node 24.15 or later in the Node 24 line. I run `npm ci`, then `npm run check`. This checks JavaScript syntax, creates the deployable site in dist and runs the Node tests. I use `npm run coverage` and `npm run mutate` to check the basket decoder. The DOM tests exercise the built app with jsdom. The coverage report does not measure the embedded browser code. Prettier formats the source. No development package is served to visitors.

## Editing the collection

I edit names, descriptions and ASCII portraits in site/products.json. I replace the three photos in site/ in place, keeping arc.jpg, twin.jpg and orbit.jpg in that order. I keep the product order stable because basket quantities are stored by position. I change the collection storage key before reassigning positions. The site does not keep addresses or card details. A blocked storage write shows a warning. Changes in other tabs cancel stale confirmations. Simultaneous edits are last-write-wins.

## Release

I publish only dist/ on a static host that serves 404.html with status 404. I keep the concept folder private. I test the host URL, check / and a nested missing path, then verify the basket survives a reload. I keep DNS at GoDaddy. I only point the apex and www at the verified host after approval. I check HTTPS on both names and preserve all unrelated records. If a release fails I can restore the previous deployment. The initial DNS rollback is in docs/decisions/0002-desktop-storefront.md.

Before opening orders I need confirmed product specifications, prices, seller details, stock, shipping and returns terms, and a payment provider with trusted server-side pricing and verified order notifications.
