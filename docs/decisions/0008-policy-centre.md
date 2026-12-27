# 8. Separate catalogue information from proposed sale terms

27 December 2026

I used the existing desktop windows and native HTML templates so the seven sections work at direct URLs and on narrow screens. I avoided a second router, new libraries and an external policy service. I kept checkout closed. I do not have a verified legal seller, public contact channel, geographical address or parcel receiver. I have not put private details in the catalogue or a hidden placeholder. The catalogue notice is not complete legal sign-off.

## What I would verify now

I need a monitored support and privacy contact and the real controller identity before publishing a final notice. I will check the current catalogue against the [ICO transparency checklist](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/individual-rights/right-to-be-informed/) and [website disclosure obligations](https://www.legislation.gov.uk/uksi/2002/2013/regulation/6) now. Those duties may apply before the first payment. GitHub Pages [logs IP addresses](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages). I must verify provider roles, processing locations, retention and contracts and use permitted commercial hosting before taking orders.

I separated the two [device storage choices](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/). I check permission before loading or saving optional values. I do not treat previous use as consent. I report failed preference changes in the window and log storage_choice_unavailable without contents. Basket writes retain their existing error notice. No analytics or new requests. I tested the assembled scripts in jsdom and in the browser, including cross-tab notifications and disabled storage. I used the browser [storage event](https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event) because the saving window handles its own change.

## Address options

I need a real geographical establishment address and any separate complaints location under [Schedule 2](https://www.legislation.gov.uk/uksi/2013/3134/schedule/2). [Trading Standards](https://www.businesscompanion.info/en/quick-guides/distance-sales/consumer-contracts-distance-sales) says a business I deal with regularly, such as an accountant or solicitor, may be acceptable for a home business. I will obtain written permission and confirm the proposed arrangement with Trading Standards. A staffed office where I genuinely operate is the fallback. A mailbox or forwarding subscription alone is insufficient. A [company registered office](https://www.gov.uk/limited-company-formation/company-address) and a usable product-traceability address need separate checks.

I can appoint a different authorised returns receiver. I will test parcels, different carriers, signatures, failed deliveries and forwarding time before using it. Until then the destination stays unpublished. I will complete the model form with the legal seller, geographical address and contact channels before opening orders.

## Comparable products and use

I checked three actual listings. [Creative 3D Prints UK](https://creative3dprints.co.uk/products/ribbed-desk-organiser-set-pen-holder-note-holder-tray) describes layer lines, modest loads and heat. [Triomi Bauho](https://triomi.eu/en/products/bauho-organiser) separates PLA, heat and dishwasher advice. [Brahma Monolith](https://brahma3d.in/products/monolith-desk-tray) gives cleaning and temperature guidance. Their limits and cleaning methods are not test results for PET-G, adhesive or chrome vinyl. I found no general requirement for a prominent manufacturing badge for these ordinary accessories. [Labelling must be accurate](https://www.gov.uk/product-labelling-the-law). I put the process next to the material and explained the layer lines and finish in the linked guide.

I assume passive indoor organisers for dry items. The [GB safety test](https://www.gov.uk/government/publications/general-product-safety-regulations-2005/general-product-safety-regulations-2005-great-britain) covers normal and reasonably foreseeable use. I do not have to promise zero risk or list every deliberate misuse. I must still address foreseeable knocks, spills, falls, snagging, heat and loose parts. I will not show a hot mug, exposed food or hot coffee equipment resting on one unless I validate that use. If the intended use changes I will reassess the design and relevant food-contact rules.

## Delivery and the coffee station

I chose one 14-calendar-day window from acceptance through arrival in Great Britain. I count weekends and holidays and work backwards from delivery to allow for carrier cut-offs and finishing. The agreed time matters under [Consumer Rights Act section 28](https://www.legislation.gov.uk/ukpga/2015/15/section/28). I do not add another 14 days to make the item or use the statutory 30-day default as an extension. I leave cancellation and faulty-goods periods separate.

I reviewed Midnight Orbit R2 as the likely station, without equating it to any of the three catalogue SKUs. The design has a slotted support ledge above an arch, optional size inserts and a separate sliding handle rest. Fit checks establish clearance only. The PET-G profile uses four walls and 15% gyroid. These settings alone do not establish a load rating. [QIDI’s material data](https://qidi3d.com/products/petg-rapido) describes a particular formulation. Its heat deflection figure is not a safe contact temperature for this assembly.

For context, [Breville’s Bambino manual](https://assets.breville.com/BES450/BES450_USCM_IB_M26_LR.pdf#page=11) describes a tamp of about 15–20 kg-force, roughly 150–200 N. That is an example of use, not a proof load or certification criterion. [Pesado](https://pesado585.com/products/pesado-tamping-station) uses a non-slip base and silicone contact points. Neither source validates my assembly.

Before claiming tamping suitability I would have a competent tester check the final prints, fitted feet and every supported head, insert and handle geometry. Confirm that the metal rim bears evenly, spouts clear, the handle rest cannot shift or lever the head up, and the load transfers through the body to the counter. Use a guarded fixture and a calibrated force gauge. Define a justified test margin, expected repetitions, temperatures, moisture and deflection limits before testing. Include centred and off-centre loads and inspect for rocking, slip, flex, cracks, layer separation, insert movement and permanent set. Keep hands clear of loaded parts. If the arch deflects, consider a direct support down to the base that preserves spout clearance. Recheck all affected configurations after changes. I have not tested a physical sample.

I ran `node --test --test-name-pattern="delivery covers|care separates" tests/desktop.test.js` against the build before and after the copy change. Both tests failed on the old wording and both passed after rebuilding. `npm run check` passed all 65 tests, lint, build and typechecks. `npm run coverage` reported 100% lines, functions and branches. No runtime JavaScript changed in this follow-up.

## My batch release sheet

I duplicate this section per design and revision. A warning cannot fix an unsafe design. I hold any failed or unassessed batch and get specialist advice if I cannot establish the risk.

- Model, revision, date, sample count, material lots, trim/adhesive and print settings: ______
- Intended objects, maximum intended load, surfaces and environment, foreseeable misuse, pass criteria and rationale: ______
- I inspect edges and cutouts for burrs, cracks, splits and sharp points. I inspect trim before and after representative cleaning and handling. No loose, sharp or lifting parts. Result and photos: ______
- I load the Arc Pocket and check the loop for snagging. I test both Twin Dock channels singly and together. I load the Orbit Tray at the rim and centre. I check real objects for tipping, sliding and damage under expected use and incidental knocks. Result: ______
- I assess likely desk-height falls, spills, nearby heat and steam under controlled conditions. I check for sharp fragments, distortion and adhesive failure. I do not derive safe temperatures from a filament label. Result: ______
- I record corrective action, retest, reviewer, date and release decision: ______
- I label the product or packaging with producer name and address and product reference or batch as [regulation 7](https://www.legislation.gov.uk/uksi/2005/1803/regulation/7) requires unless unreasonable. I retain traceable dispatch and complaint records. If a hazard emerges I stop supply, isolate stock, trace affected batches, contact customers, notify authorities where required and check the remedy worked.

## Before accepting money

I will verify legal identity, prices, tax treatment, supported postcodes, product measurements, payment capture and acceptance timing. I will compare each packed basket to [Tracked 48](https://www.royalmail.com/sending/uk/tracked-48), [Tracked 24](https://www.royalmail.com/sending/uk/tracked-24) and [International Tracked](https://www.royalmail.com/sending/international/international-tracked) again. Figures are reference postage only. I will include calculable unavoidable delivery in the [advertised total](https://www.gov.uk/government/publications/price-transparency-cma209/providing-clear-and-accurate-information-about-prices-summary). I will keep Northern Ireland and international lanes closed pending product safety, tax, duties and returns clearance.

I will provide a durable confirmation, terms and complete [cancellation information](https://www.legislation.gov.uk/uksi/2013/3134/part/3) and check [fault remedies](https://www.legislation.gov.uk/ukpga/2015/15/part/1/chapter/2) and [applicable complaint schemes](https://www.legislation.gov.uk/ukpga/2024/13/section/308). I will rehearse a refund and recall. I will update the privacy notice before adding any sales data processing.

I can revert the content through a PR. I must preserve the permission checks in a rollback because the previous storefront automatically read and wrote device storage.

## Verification

I ran `node --test --test-name-pattern="policy centre|materials" tests/desktop.test.js` and got `0 !== 7` and a missing materials element. Both tests passed after implementation. I ran `node --test --test-name-pattern="storage choices" tests/desktop.test.js` and saw `'4' !== '0'` before adding opt-in checks. I seeded permission only for tests of explicitly remembered data. All previous persistence assertions remain.

I ran `npm run check` on Node 24. Lint, build and both typechecks passed, with 63 tests passing and none failing. `npm run coverage` returned 100% lines, branches and functions across reported modules. I ran `npm run mutate -- --mutate "site/app.js:78-78,site/app.js:130-130,site/app.js:132-134,site/app.js:136-136,site/app.js:330-330,site/app.js:334-369,site/app.js:372-372,site/app.js:381-383,site/app.js:424-425,site/app.js:605-607,site/app.js:620-627,site/app.js:632-635,site/app.js:645-645,site/sound.js:4-6,site/sound.js:18-18,site/sound.js:23-23,site/sound.js:79-80" --commandRunner.command="node build.js && node --test tests/desktop.test.js"` and killed 124 of 125 mutations (99.20%). The single survivor at site/app.js:330 unconditionally calls storageChoices. Other windows have no data-remember inputs, so the extra query has no observable effect.

I checked all seven topics at 320 px with disclosures expanded, the desktop terminal at 1280 px and preferences across a browser reload. I compared eight domestic and twenty overseas displayed postage figures with Royal Mail online tables. I did not test physical articles, make purchases or publish to production.
