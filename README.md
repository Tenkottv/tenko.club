# Tenko Club

I built the Collection 001 desktop as a coming-soon catalogue. I can browse the three products, switch to their ASCII descriptions, save items locally, remove them and restore or empty the bin. I can tap the confirmation buttons or type Y or N. Orders, prices, personal information forms and payments are disabled.

## Local checks

I use Node 24.15 or later in the Node 24 line. I run `npm ci`, then `npm run check`. This checks JavaScript syntax, creates the deployable site in dist and runs the Node tests. I use `npm run coverage` and `npm run mutate` to check the basket decoder. The DOM tests exercise the built app with jsdom. The coverage report does not measure the embedded browser code. Prettier formats the source. No development package is served to visitors.

## Editing the collection

I edit names, descriptions and ASCII portraits in site/products.json. I replace the three photos in site/ in place, keeping arc.jpg, twin.jpg and orbit.jpg in that order. I keep the product order stable because basket quantities are stored by position. I change the collection storage key before reassigning positions. The site does not keep addresses or card details. A blocked storage write shows a warning. Changes in other tabs cancel stale confirmations. Simultaneous edits are last-write-wins.

## Release

I publish the non-transactional collection on GitHub Pages at https://tenko.club. I run the same checks in pull requests and on main. The Pages workflow publishes only the tested dist artifact from main. DNS stays at GoDaddy. I verify both HTTPS names, check an unknown path returns 404 and test saved items after a reload. I can roll back by reverting a release through a pull request and rerunning the workflow. I keep checkout off Pages under [GitHub’s hosting rules](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

Before opening orders I need confirmed product specifications, prices, seller details, stock, shipping and returns terms, and a payment provider with trusted server-side pricing and verified order notifications.

## Missing pages

I use the More Info terminal to show a 12-line ASCII 404 for unknown paths and hashes. I keep the artwork within 46 columns and use normal-weight characters so the punctuation stays legible. The accessible label reads 404. Collection and Desktop return to working pages.
