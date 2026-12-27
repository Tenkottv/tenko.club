# Tenko Club

I built the Collection 001 desktop as a coming-soon catalogue. I can browse the three products, switch to their ASCII descriptions, save items locally, remove them and restore or empty the bin. I can tap the confirmation buttons or type Y or N. Orders, prices, personal information forms and payments are disabled.

## Launch timer

I show the launch date as white ASCII on black when the desktop first opens. I can dismiss it with × or Escape and reopen it from Start → Launch timer or the taskbar clock. Direct links and missing pages keep their own view.

I leave `data-launch` on `#launchTimer` in `site/index.html` empty until the launch is confirmed. To start the countdown I set it to the confirmed UTC timestamp in `YYYY-MM-DDTHH:mm:ssZ` format and publish through the usual pull request. I check the time zone before publishing. The timer uses the visitor’s clock, stops at zero and never opens orders. Clearing the value and republishing restores TBC.

## Sound effects

I use the pixel speaker beside the basket to mute or enable the interface. The clock hides on narrow phones to leave room for the controls. I play all eight effects at 80% of their original amplitude. Sounds start enabled but wait for interaction. If I open a missing URL directly, the alert waits for my first click. The site remembers my choice on this device. When browser storage is blocked the choice lasts for the current page. Reduced motion also skips the typing taps.

## Local checks

I use Node 24.15 or later in the Node 24 line. I run `npm ci`, then `npm run check`. This checks JavaScript syntax, creates the deployable site in dist and runs the Node tests. I use `npm run coverage` for the browser scripts and `npm run mutate` for the sound engine and basket decoder. I run the assembled scripts in jsdom with a test audio device and check playback in a browser separately. Prettier formats the source. No development package is served to visitors.

## Editing the collection

I edit names, descriptions and ASCII portraits in site/products.json. I replace the three photos in site/ in place, keeping arc.jpg, twin.jpg and orbit.jpg in that order. I keep the product order stable because basket quantities are stored by position. I change the collection storage key before reassigning positions. The site does not keep addresses or card details. A blocked storage write shows a warning. Changes in other tabs cancel stale confirmations. Simultaneous edits are last-write-wins.

## Release

I publish the non-transactional collection on GitHub Pages at https://tenko.club. I run the same checks in pull requests and on main. The Pages workflow publishes only the tested dist artifact from main. DNS stays at GoDaddy. I verify both HTTPS names, check an unknown path returns 404 and test saved items after a reload. I can roll back by reverting a release through a pull request and rerunning the workflow. I keep checkout off Pages under [GitHub’s hosting rules](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

Before opening orders I need confirmed product specifications, prices, seller details, stock, shipping and returns terms, and a payment provider with trusted server-side pricing and verified order notifications.

## Missing pages

I use the More Info terminal to show a 12-line ASCII 404 for unknown paths and hashes. I keep the artwork within 46 columns and use normal-weight characters so the punctuation stays legible. The accessible label reads 404. Collection and Desktop return to working pages.
