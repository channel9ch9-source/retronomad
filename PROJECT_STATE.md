# RetroNomad Project State

**11 December 2026** — [Current handoff](CURRENT_HANDOFF_2026-12-06.md) records private coverage and classification changes in #65–67, offline evidence work in #68, and search efficiency, Saved Hunt safety and filter fixes in #69. See the [consolidated QA plan](PSXPAL_PRIVATE_PILOT_QA.md) before retesting. The approved #70 owner-search release passed production smoke. The [deployment record](CURRENT_HANDOFF_2026-12-06.md#owner-search-deployment-and-allowance) tracks the two-row pilot and remaining allowance. The 15 additional PS1 reference proposals and the local photo reader are offline only.

> **Current status — 6 December 2026:** Start with [CURRENT_HANDOFF_2026-12-06.md](CURRENT_HANDOFF_2026-12-06.md). It supersedes stale provider, catalogue, artwork and roadmap statements below. Live catalogue 8,462; eBay developer and technical Browse access established, private browser search works; independent Wikidata candidate 5,964 with 59/60 selected searches found; PRs #11, #14 and #15 draft/unmerged. Monitoring/email foundations are simulated, not active. RAWG reply pending. Continue safe development steps without repeated permission requests; no public launch, new spending or catalogue replacement without reviewed release decision.


> **Owner decision — 15 October 2026 (supersedes rollback suggestion):** Keep GrailRaven's expanded **8,462-game catalogue published**. The owner confirms that IGDB's latest written email gave a go-ahead to proceed with the API and data offering while the DocuSign partnership agreement is prepared. This is the basis for continuing as currently deployed; the **formal signed agreement remains outstanding** and must be reviewed when delivered. **Do not initiate a 100-game rollback, disable the existing catalogue, change `IGDB_COMMERCIAL_APPROVED`, redeploy Cloudflare, change D1, or contact IGDB again solely over this audit.** The audit's historical evidence stays valid; its earlier recommendation to roll back pending signature has been declined. Preserve current expanded catalogue and continue ordinary private QA and partnership follow-up.

> **CRITICAL status correction (15 October 2026):** The full IGDB-backed canonical catalogue was already published on 12 October via [successful promotion run 38300719987](https://github.com/channel9ch9-source/retronomad/actions/runs/38300719987). Dataset `cat-455202e6a4daca830a8b`: **8,462 games** (PS1 3,727 / PS2 4,030 / Dreamcast 705), committed in `fc958b5`, activated in remote D1 and deployed to Cloudflare. [Successful production build/smoke 38585003573](https://github.com/channel9ch9-source/retronomad/actions/runs/38585003573) deployed the same **8,462** on 14 October. Therefore older assertions that only 100 PALScout games are publicly served are **incorrect**. The 100 is the protected PALScout-deep subset. The promotion's `IGDB_COMMERCIAL_APPROVED=true` was observed **on 12 October only**; signed agreement and present flag state remain unverified. See [IGDB_PUBLICATION_AUDIT_2026-10-15.md](IGDB_PUBLICATION_AUDIT_2026-10-15.md). **No further public promotion or rollback without licensing assessment and explicit authorisation.**

Last updated: 23 September 2026

This file is the durable handoff for the RetroNomad project.

A new working session should read, in order:
1. `PROJECT_STATE.md`
2. `DECISIONS.md`
3. `ROADMAP.md`
4. `PRICING_V1.md`

The repository is the authoritative project handoff. Chat memory is supplementary and should not be treated as the sole record of product decisions.

## Product

**RetroNomad** is a global retro-game buying/deal-finder assistant.

Tagline: **Find the right copy. Wherever it was released.**

**PALScout** is RetroNomad's first regional intelligence layer for UK/European physical releases.

Core principle: identify the exact physical release before comparing price. Never compare unlike releases, regions, editions, completeness states or item types.

## Evidence hierarchy

1. Exact verified catalogue/barcode/reference match when unique
2. Positive visual/gallery evidence across the listing
3. Explicit seller title/description
4. Marketplace item specifics
5. Generic product metadata

Conflicts lower confidence and force REVIEW. Absence from one photo is never proof that a component is missing. Possible reproductions should be held for review rather than accused from weak signs.

## Classification fields

- Game
- Platform
- Item type
- Region (PAL / NTSC-U / NTSC-J)
- Country/edition
- Release / budget line / promo
- Completeness
- Condition
- Authenticity / repro caution
- Bundle
- Item price
- Postage
- Total
- Confidence
- Review reason / missing evidence

## Market buckets

- UK_EXACT
- UK_SHARED_PAL
- UK_COMPATIBLE_EU_ENGLISH
- UK_VISUAL_REQUIRED
- NO_OFFICIAL_UK_RETAIL
- EUROPE_UNRESOLVED

Rules:
- Explicit foreign territory evidence (NTSC-J, NTSC-U/C, Japan, USA, PAL-FR/ITA/DE/ES, etc.) must not enter a UK comparison bucket unless stronger exact identifier evidence creates an explicit conflict for review.
- Bundles are separate.
- Demo/promo products are separate, but a retail game that merely includes a bonus demo disc is not itself a demo.
- Release-family collisions are blocked (for example MGS3 Snake Eater must not be mapped to Subsistence).
- Condition problems change the comparison bucket/status, not the underlying release identity.

## Reference data

Launch scope:
- PS1: 40 games
- PS2: 40 games
- Dreamcast: 20 games
- 100 games total

Market-aware v3 data:
- 217+ release-evidence records
- UK_EXACT: 51 games
- UK_SHARED_PAL: 12 games
- 63/100 identifier-comparison-ready without forced country guessing
- UK_COMPATIBLE_EU_ENGLISH: 28
- UK_VISUAL_REQUIRED: 7
- NO_OFFICIAL_UK_RETAIL: 1
- EUROPE_UNRESOLVED: 1

Important special cases:
- Silent Hill PS1 SLES-01514 / 4988602555660 is shared PAL; needs package evidence.
- FFVII UK SCES-00867 / 0711719694328 is UK exact.
- FFVII Spain SCES-00900 / 0711719694625 is non-UK exact.
- Vagrant Story 4036636200459 is UK exact; 4036636200480 is non-UK exact; SLES-02754 is shared.
- Dreamcast -50 codes are European, not UK-only.
- T-36806D-05 (RE Code Veronica DC), T-7019D-05 (Dino Crisis DC), T-17715D-05 (Grandia II DC) are strong UK evidence.
- Rule of Rose PS2 has no normal UK retail release; do not invent a UK retail bucket.
- Street Fighter Alpha 3 PS1 remains Europe unresolved in the seed.

## Validation

A real/current-or-recent 50-listing UK marketplace benchmark was created.

Initial benchmark:
- Decision/status: 39/50 = 78%
- Game ID: 45/50 = 90%
- Platform: 50/50 = 100%
- Edition: 47/50 = 94%
- Completeness parsing: 36/50 = 72%
- One critical false-ready case: Japanese NTSC-J Shenmue II fell into a shared-PAL READY path.

Fixes implemented after benchmark:
- foreign-region veto
- bundle detection
- bonus demo vs main demo distinction
- Klonoa short-name alias
- MGS3 Snake Eater vs Subsistence separation
- broader completeness phrases
- missing-disc/incomplete parsing
- seller-text condition parsing
- parent-title overlap pruning (e.g. Shenmue vs Shenmue II)
- magazine/demo item-type separation

Rerun result:
- title-only rerun reached 49/50 decisions; the remaining Tombi condition fact existed in seller details, not the title.
- full preserved listing-detail reasoning reached 50/50 status matches with zero false-READY cases.
Do not claim universal 100% classifier accuracy; this result applies to the fixed 50-listing benchmark.

## Public product

Repository:
channel9ch9-source/RetroNomad

GitHub Pages:
https://channel9ch9-source.github.io/retronomad/

Analyser:
https://channel9ch9-source.github.io/retronomad/analyze.html

Current analyser includes:
- listing title + description
- URL ingestion with eBay item-ID/title fallback
- platform auto-inference
- completeness auto-inference
- edition detection
- automatic serial/barcode extraction
- 100-game launch catalogue
- identifier-level PALScout evidence
- photo upload (up to 6)
- local browser OCR with Tesseract.js
- photo serial/barcode candidates
- gallery component confirmation: disc/manual/case/barcode/spine
- all-discs confirmation
- English/UK package confirmation
- visible-condition flags
- region signals and foreign-region veto
- bundle handling
- Comparison-ready / Review / Separate classification
- manual Pricing v1 references saved locally by exact comparison bucket
- automatic Pricing v1 connector described below
- internal 100-title Pricing v1 coverage lab at `pricing-coverage.html`

## Pricing v1 first live-provider run

First real-key coverage run: 23 September 2026.

Result:
- 100/100 titles attempted
- 0 safe matches
- 100 initially reported as NO_PAL_MATCH

Interpretation:
- **Do not treat this as evidence that RetroTechCollector lacks all 100 PAL titles.**
- The all-or-nothing result is a systematic diagnostic signal.
- The original coverage lab collapsed several distinct cases into one NO_PAL_MATCH status after applying exact platform + PAL filters.
- Diagnostic v2 now records raw catalogue candidates before filtering and distinguishes:
  - NO_RESULTS
  - PLATFORM_MISMATCH
  - REGION_MISMATCH
  - weak/ambiguous/title conflicts
- Diagnostic v2 also removes the exact platform parameter from title discovery so provider platform labels can be observed rather than hidden by the request itself.

Next action: rerun the updated coverage lab with the same limited developer key and inspect the exported diagnostic JSON before changing production platform/region mappings.

## Pricing v1 diagnostic v2 result

Second real-key run: 23 September 2026.

Result:
- 100/100 titles attempted
- 91 NO_RESULTS
- 5 PLATFORM_MISMATCH
- 4 REGION_MISMATCH
- 0 safe matches under the old catalogue-first/PAL-required logic

What this established:
- RetroTechCollector's observed PS1 platform label is `Sony PlayStation`, not the originally assumed `PlayStation`.
- Valid Dreamcast catalogue rows can have `region: null`; null must not be silently treated as PAL.
- 71 of 72 UPC/EAN **catalogue** lookups returned no row. The one UPC catalogue hit was Rez.
- 28 titles used title search; only a minority returned candidate catalogue rows.
- The provider documentation states that `/prices` also supports UPC and title filters and returns pricing rows with a UPC field. Therefore catalogue coverage alone is not enough to judge pricing-provider fit.

Diagnostic v3 now:
- tests `/prices?upc=` first when RetroNomad has a safe barcode
- falls back to `/prices?search=`
- recognises observed platform aliases (including `Sony PlayStation`)
- fetches catalogue detail by `masterItemId` to inspect region separately
- distinguishes exact UPC price matches, PAL title-price matches, region-unknown title matches, catalogue-only rows and no provider match
- never treats a title-only match with unknown/non-PAL region as safe PAL pricing

Next action: run diagnostic v3 over the 100 launch titles and use that report to decide whether RetroTechCollector is viable enough to keep.

## PALScout compatibility verdict

Added to the public analyser on 23 September 2026.

PALScout now gives a dedicated hardware-compatibility result separately from the existing UK-market/release classification.

Launch behaviour:
- target is a standard, unmodified UK/European console for the detected launch platform (PS1, PS2 or Dreamcast)
- recognised PAL-family identifier evidence can produce a PAL-compatible verdict
- explicit NTSC-U / NTSC-J evidence produces a not-PAL-compatible verdict unless stronger PAL identifier evidence creates a conflict/review state
- generic PAL wording without stronger identifier evidence remains provisional
- a French/German/Spanish/Italian PAL copy can be hardware-compatible even though it is not a UK-market copy
- packaging/language, UK collector-market identity and hardware compatibility are intentionally separate questions
- modified consoles, import adapters and similar workarounds are outside the launch compatibility verdict

This makes the first user-facing PALScout question explicit: “Will this copy run on ordinary UK/European PAL hardware?”

## Pricing v1 diagnostic v3 result and provider decision

Third real-key run: 23 September 2026.

Result:
- 100/100 titles attempted
- 33 TITLE_PRICE_REGION_UNKNOWN
- 62 NO_PROVIDER_MATCH
- 4 WEAK_MATCH
- 1 UPC_PRICE_MATCH
- 1/100 safe matches
- 0 title-price matches explicitly confirmed PAL

Key interpretation:
- RetroTechCollector is not viable as RetroNomad's primary UK/PAL pricing provider for the current 100-title launch scope.
- The one release-safe exact identifier hit was Rez (Dreamcast), UPC/EAN 5060004761289.
- Region-unknown title matches cannot be used as PAL pricing. In many cases the provider returned a different UPC from RetroNomad's PAL/EAN seed, showing that title fallback can cross into another regional release.
- PS2 coverage was particularly poor in this launch test: no safe exact UPC/PAL title-price matches.
- Provider documentation states RetroTechCollector's market values come from PriceCharting.

Safety patch now live:
- provider platform aliases updated (including `Sony PlayStation`)
- exact-barcode pricing uses the price endpoint directly
- exact barcode/equivalent barcode + title/platform agreement is required
- if an exact PAL/UK barcode lookup misses, title fallback is blocked
- title-only pricing is allowed only when the matched provider catalogue row explicitly says PAL
- the serverless worker template enforces the same rules

Provider direction:
- RetroTechCollector remains only a limited possible exact-identifier supplemental source.
- PriceCharting direct is the strongest next candidate because its public catalogue contains dedicated PAL products with PAL EAN/GTIN/model metadata.
- PriceCharting's standard API/CSV terms are internal-use only; public third-party display requires a commercial licence and express written permission.
- Do not integrate or expose a normal PriceCharting token without permission.
- Manual Pricing v1 remains the safe fallback while licensed provider access is unresolved.

## Pricing v1

Goal: only attach price data after the listing has been classified into the correct release/completeness bucket.

Never manufacture an 'average eBay market price'.

### Automatic beta provider: RetroTechCollector

Chosen for the first automatic-pricing pilot because its Developer Data API:
- exposes catalogue metadata including platform, UPC and release region
- exposes latest price snapshots for loose, CIB, new, box-only and manual-only
- supports browser CORS
- offers a Developer API add-on (currently documented at £9/month)
- stores price snapshots in USD
- supports catalogue and pricing scopes

Beta security model:
- BYOK (bring your own developer key)
- key is entered by the user
- key is stored only in browser sessionStorage for the current tab/session
- key is never committed to GitHub and is not stored in RetroNomad local pricing records
- required scopes: catalogue:read and prices:read

Automatic matching:
1. Pricing only auto-runs after Comparison-ready classification.
2. Prefer UPC/EAN when a numeric identifier is available.
3. Otherwise search by exact game title + mapped platform.
4. Require PAL catalogue rows for the current UK/PAL launch mode.
5. Reject weak or ambiguous catalogue matches.
6. Barcode/UPC lookup is not trusted blindly: a provider row that conflicts with the classified game, or multiple similarly strong PAL rows, is rejected for manual review.
7. Fetch price by matched masterItemId.
8. Map CIB→cib, Loose→loose, New→new, Box Only→boxOnly, Manual Only→manualOnly.
9. Do not auto-price Incomplete or Condition-specific copies.
10. Convert USD→GBP with a daily central-bank reference rate via Frankfurter.
11. Populate the existing Pricing v1 form and comparison panel; do not label a purchase 'good' or 'bad'.

Production shared-key mode:
- do not put a service API key in GitHub Pages.
- a production shared key needs a backend/serverless secret store.
- confirm with the provider that public third-party display/redistribution is permitted under the intended plan before using one shared RetroNomad key.

PriceCharting remains a possible future provider, but its API documentation states that application display to third parties requires a commercial licence and express written permission. Do not expose a normal subscriber token in the public app.

## Pricing v1 manual fallback

Manual/user-provided references remain available:
- market/price-guide reference
- personal target price
- manual comparable
- low / typical / high
- source name
- source URL
- reference date
- item-only vs landed basis
- exact comparison bucket

Saved locally per exact key:
Game · Platform · Release · Edition · Completeness/condition bucket

Pricing is gated if classification is not Comparison-ready.

## Architecture constraints

Current hosting is static GitHub Pages.
It cannot safely hold shared API secrets or run Python/Flask server-side.

Current browser-side integrations:
- listing page metadata fetch where CORS allows
- Tesseract.js local OCR
- BYOK pricing API
- free/reference FX API

Future production dynamic features (shared marketplace/pricing credentials, accounts, alerts, scheduled discovery) require a backend/serverless host.

## eBay developer account

The earlier eBay developer application was rejected after appeal under internal eligibility/risk controls. Do not evade or spam reapplications.

When reapplying later:
- use accurate real information
- use a project/business email where appropriate
- point to the working public RetroNomad prototype
- clearly explain authorised Browse API use
- do not conceal the earlier rejection

Potential eventual architecture:
- eBay Browse API: active listing discovery
- RetroNomad classifier/reference DB: release identification
- licensed pricing source: valuation
- user target prices/alerts
- no unauthorised eBay sold-data-derived market averages

## Brand

Parent: RetroNomad
Regional layer: PALScout
Tagline: Find the right copy. Wherever it was released.

PALScout is not the parent brand because the product is intended to expand globally.

## Roadmap from this point

1. Pricing-provider validation for RetroTechCollector is complete; retain it only for exact-identifier supplemental matches.
2. Contact PriceCharting about a commercial/public-app licence for attributed PAL guide-price display.
3. In parallel, continue researching region-aware physical-game pricing sources with documented API/licensing terms.
4. Keep manual Pricing v1 as the default fallback until a licensed release-safe provider is available.
5. Once a provider is approved, run the same 100-title launch coverage benchmark before production integration.
6. Then validate full listing → classification → exact release → price → GBP conversion flow.
7. Add wishlist + target-price alerts after backend/serverless infrastructure exists.
8. Revisit authorised marketplace discovery, including eBay only if legitimate developer access becomes available.
9. Expand to NTSC-U, NTSC-J and more platforms only after UK/PAL pricing is stable.

## Durable project records

- `PROJECT_STATE.md`: current product state, implementation status and key evidence
- `DECISIONS.md`: durable product/architecture decisions and rationale, including the eBay developer-access history
- `ROADMAP.md`: completed milestones, active milestone, blockers and exit criteria
- `PRICING_V1.md`: detailed Pricing v1 provider and security rules

When a substantial session changes the project, update the relevant durable record before ending the session.

## Accuracy/transparency requirements

- Never fabricate favourable deal results.
- Never fake benchmark improvements.
- Never call something a Good Deal without a trustworthy price reference.
- 'Comparison-ready' means classification is ready; it does not mean the price is good.
- Unknown/ambiguous evidence must become Needs review.
- If a provider has no price or the mapping is ambiguous, show that honestly.


## Homepage product-positioning refresh

Completed 23 September 2026.

The public homepage now leads with the concrete buyer problem rather than abstract release classification.

Primary customer journey:
1. Check whether the physical copy appears compatible with standard UK/European hardware.
2. Identify the exact regional/physical release.
3. Check completeness and condition evidence.
4. Compare value only when a trusted release-safe pricing source is available.

Brand structure:
- RetroNomad remains the global parent product.
- PALScout is presented prominently as the UK/European compatibility + release-intelligence layer.
- US/NTSC-U and Japan/NTSC-J are shown as planned future regional intelligence layers.

Accuracy/marketing changes:
- removed the previous illustrative marketplace-results count that could imply automatic listing discovery is already live
- homepage now states that users submit listing URLs/text/photos today
- marketplace discovery is clearly marked planned
- exact-release valuation is clearly marked in development
- PAL compatibility is explicitly separated from UK-market identity and packaging/language
- compatibility scope is explicitly standard, unmodified UK/European hardware



## PALScout compatibility QA and URL-ingestion repair

Completed 23 September 2026.

Compatibility QA:
- representative UK exact PAL, continental PAL, NTSC-U, NTSC-J, unknown and conflicting-region cases were exercised
- mixed PAL + NTSC evidence now becomes review rather than an outright compatibility verdict
- common negated seller wording such as "UK PAL - not NTSC-US" no longer falsely triggers the NTSC path
- PlayStation serial prefixes are now used as hardware-region evidence:
  - SLES/SCES -> PAL Europe signal
  - SLUS/SCUS -> North America/non-PAL signal
  - SLPS/SLPM/SCPS/SCPM -> Japan/Asia-family non-PAL signal
- PAL-Europe serial evidence does not by itself claim a UK-specific release
- region detection now considers listing text, OCR-derived text and an explicitly supplied identifier
- the compatibility regression cases passed after the fixes

URL-ingestion repair:
- the current analyser still referenced `cleanUrlInput`, `detectListingSource`, `parseEbayUrl` and `importListingUrl`, but their definitions had disappeared during later analyser changes
- the helper block was restored from the earlier repository commit that introduced marketplace URL ingestion rather than reconstructed from memory
- syntax validation passes
- representative eBay URL parsing recovers item IDs and title slugs
- generic source detection still recognises eBay, Etsy and Vinted
- direct browser page import remains subject to marketplace CORS/access restrictions; eBay's full automatic listing import still requires authorised API/server-side access



## Search-first product direction

Confirmed 23 September 2026.

RetroNomad is now defined primarily as a **search and buying-intelligence product**.

The customer should come to RetroNomad to search for the game they want. RetroNomad should eventually discover authorised marketplace listings, then use PALScout/regional intelligence to classify and filter them before showing the user the best-matching copies.

Primary workflow:
Search -> Filter -> Compare -> Alert

PALScout's role:
Compatibility -> Region -> Exact release -> Edition -> Completeness

The listing analyser remains a useful secondary checker/debugging utility, but future development should not treat manual URL/text/photo submission as the main consumer experience.



## Reaffirmed original product concept

User restated the original concept from the prior chat on 23 September 2026.

RetroNomad is a **Retro Game Hunting Assistant** with one app containing:
1. Deal Finder
2. Wishlist + price alerts
3. "Should I buy this?" listing analysis
4. Photo / Lot Analyzer later

Build order:
- Phase 1: Deal Finder + Wishlist alerts
- Phase 2: "Should I buy this?" analysis
- Phase 3: Photo / Lot Analyzer
- Phase 4: More marketplaces + advanced collector features

This is consistent with the newly confirmed search-first direction. The current listing analyser should be treated as enabling technology and a future secondary utility, not the main consumer product.

PALScout remains the UK/European release-intelligence layer underneath Deal Finder, alerts and listing analysis.



## Phase 1 search shell

Completed 23 September 2026.

New public page:
`search.html`

The search-first shell now lets a user define:
- game
- platform
- PAL/UK release preference
- edition
- completeness
- condition preference
- English-friendly packaging/materials requirement
- bundle exclusion
- demo/promo exclusion
- maximum delivered GBP price

The page uses the existing release-evidence catalogue and currently resolves 100 unique launch game/platform pairs.

Current behaviour:
- builds a structured buying target
- shows the future live result-card contract
- can save targets locally in the browser as a prototype convenience
- explicitly states that alerts are not active
- explicitly states that no live marketplace source is connected
- does not fabricate listings or prices

Marketplace abstraction:
- `marketplace-source.js` provides a provider registry and normalisation layer
- `marketplace-listing.schema.json` defines the normalised listing contract
- `MARKETPLACE_V1.md` documents launch filters, target model, result-card fields and accuracy rules

The homepage now points primarily to Search RetroNomad and presents Search -> Filter -> Compare -> Alert as the main customer journey. The listing analyser remains linked as a secondary utility.



## Phase 1 matching engine

Completed 23 September 2026.

New module:
`search-matcher.js`

Purpose:
Evaluate a PALScout-classified marketplace candidate against the user's structured search target.

States:
- MATCH
- REVIEW
- FILTERED

The engine keeps hard requirements, unknown evidence and soft preferences separate.

Representative regression cases passed for:
- exact UK PAL match
- shared PAL match
- NTSC-U incompatibility
- wrong edition
- incomplete copy
- price ceiling failure
- unknown completeness
- continental PAL with unknown English/package suitability

UK-market preferred is deliberately treated as a ranking preference, not the same as UK exact only.

The search page now loads the matcher module. A live marketplace result still requires two upstream pieces:
1. an authorised marketplace inventory provider
2. reusable PALScout classification of each candidate listing

No live inventory is fabricated while those sources are unavailable.


## Reusable PALScout marketplace classifier

Completed 23 September 2026.

New modules:
- `palscout-classifier.js`
- `search-pipeline.js`

The Deal Finder pipeline is now structurally:

Authorised marketplace adapter
-> normalised marketplace listing
-> PALScout classification
-> RetroNomad target matcher
-> ranked MATCH / REVIEW / FILTERED results

`palscout-classifier.js` reuses the current 100-game launch catalogue and analyser aliases and returns:
- game
- platform
- item type
- compatibility state
- region signal
- release market bucket
- catalogue market context
- edition
- completeness
- English/package suitability when explicit
- bundle / promo state
- major condition concerns
- identifier evidence
- confidence
- review reasons / conflicts

Safety rules added for search use:
- title alone never proves a UK-exact release
- generic PAL wording without stronger evidence remains review
- identifier/title or identifier/platform conflicts force review
- UK_VISUAL_REQUIRED cannot become a strong search match without the missing visual/package evidence
- explicit wrong-region / wrong-edition / wrong-completeness candidates remain filterable by the matcher

Marketplace normalisation now preserves item specifics, condition text, identifiers, explicit language suitability and OCR text where a future authorised provider exposes them.

Synthetic end-to-end QA:
- 6 candidate FFVII listings were passed through a synthetic provider adapter
- outcome: 1 MATCH, 1 REVIEW, 4 FILTERED
- exact UK CIB under ceiling -> MATCH
- generic PAL without exact release evidence -> REVIEW
- NTSC-U -> FILTERED
- Platinum with original-only target -> FILTERED
- bundle with bundles excluded -> FILTERED
- price above delivered ceiling -> FILTERED

No synthetic provider is registered in the public site. It was used only for implementation QA; the public search still correctly reports that no live source is connected.


## Saved Hunts / wishlist foundation

Completed 23 September 2026.

New files:
- `saved-hunts.js`
- `saved-hunt.schema.json`
- `wishlist.html`
- `SAVED_HUNTS_V1.md`

Saved Hunts now replace the earlier bare localStorage target prototype.

Capabilities:
- create a versioned Saved Hunt from a Deal Finder search target
- prevent duplicate active targets
- automatically migrate old `retronomad_saved_targets` data
- list hunts in a dedicated wishlist page
- pause / resume / archive / delete
- record whether the user wants future alerts
- reopen a hunt into `search.html?hunt=<id>`
- export Saved Hunts as JSON
- store foreground last-checked summaries when a live provider eventually runs
- store/deduplicate matching-listing history by source + external ID

Regression tests passed for save, duplicate prevention, pause state, alert preference, foreground check metadata, match-history deduplication and legacy migration.

Important limitation:
- Saved Hunts are browser-local.
- monitoring state begins as NOT_RUNNING.
- alert state is UNAVAILABLE_STATIC_BETA.
- no scheduled background checks or real notifications exist yet.
- autonomous alerts require both backend infrastructure and an authorised live marketplace source.



## Alert backend foundation

Completed 23 September 2026.

New files:
- `backend/schema.sql`
- `backend/monitor-core.js`
- `backend/alerts-worker.js`
- `ALERTS_BACKEND_V1.md`

The backend architecture is provider-neutral:

Saved Hunt -> scheduler -> authorised marketplace adapter -> PALScout -> target matcher -> new MATCH detection -> notification queue -> future notification delivery.

Persistence now covers server-side saved hunts, qualifying matches, monitor-run audit records and the notification queue.

Monitor rules:
- only ACTIVE hunts run
- only MATCH results can become qualifying matches
- REVIEW and FILTERED never trigger alerts
- listings are deduplicated by source + external ID
- only newly qualifying listings can create a notification event
- a repeated sighting of the same listing does not create a duplicate alert
- hunts without alert preference do not queue notifications
- PAUSED hunts are skipped

Regression QA passed for first-match notification, repeat-run deduplication, REVIEW/FILTERED exclusion, alert preference and paused-hunt skipping.

The Worker shell currently exposes readiness information and an admin-only future run hook. Public hunt sync remains intentionally disabled until real account authentication and ownership exist.

This code is infrastructure only and is not deployed. Real monitoring still requires authenticated hunt ownership, server-side PALScout/matcher execution, an authorised live inventory source and a notification provider.


## Passwordless accounts + Saved Hunt sync

Implemented 23 September 2026.

New files:
- `backend/auth-core.js`
- `runtime-config.js`
- `account-sync.js`
- `account.html`
- `ACCOUNTS_SYNC_V1.md`

Updated:
- `backend/schema.sql`
- `backend/alerts-worker.js`
- `saved-hunts.js`
- `search.html`
- `wishlist.html`
- `index.html`

Authentication design:
- passwordless email one-time link
- raw login token is never persisted; backend stores SHA-256 hash
- raw session token is never exposed to app JavaScript; backend stores SHA-256 hash
- intended production session is Secure + HttpOnly + SameSite=Lax
- 15-minute one-time login link
- 30-day revocable session
- account ownership derives only from authenticated session

Saved Hunt sync:
- local hunts upload to authenticated owner
- complete server snapshot returns to browser
- deletes create local tombstones
- server soft-deletion prevents stale devices resurrecting deleted hunt IDs
- ID collisions owned by another user are rejected
- browser clears only server-acknowledged tombstones
- search save can sync immediately when authenticated
- wishlist provides manual Sync now

QA:
- all updated browser/backend files pass syntax validation
- local deletion produces a tombstone
- acknowledged tombstone clears
- server snapshot replacement works
- account client does not issue requests while runtime account sync is disabled

Current public status:
Account code exists but the service is not deployed. `runtime-config.js` intentionally sets accountSyncEnabled=false. Public Saved Hunts therefore remain browser-local.

Deployment still needs:
- database binding
- app/API same-site or custom-domain setup
- email delivery adapter
- rate limiting / abuse controls
- privacy-policy/account-data update



## Shared browser/server classification core

Completed 23 September 2026.

New files:
- `shared/palscout-core.js`
- `shared/search-matcher-core.js`
- `shared/release-evidence-data.js`
- `backend/search-engine.js`
- `SHARED_CLASSIFIER_V1.md`

Updated:
- `palscout-classifier.js` is now a browser adapter to the shared PALScout core
- `search-matcher.js` is now a browser adapter to the shared matcher core
- `search-pipeline.js` waits for those shared modules before evaluating results
- `backend/alerts-worker.js` routes authorised provider candidates through `backend/search-engine.js`

Backend scheduled-search path is now:
authorised marketplace candidates -> shared PALScout -> shared matcher -> ranked MATCH/REVIEW/FILTERED -> alert monitor.

Parity QA:
- shared release-evidence mirror contains 217 rows
- serialized shared evidence exactly matched browser release-evidence.js
- representative six-candidate regression produced 1 MATCH, 1 REVIEW and 4 FILTERED as expected
- exact UK CIB under target -> MATCH
- generic PAL with insufficient release proof -> REVIEW
- NTSC-U, wrong edition, bundle and over-price candidates -> FILTERED

Important scope:
The Deal Finder and scheduled backend now share one classification/matching implementation. The richer Phase 2 `analyze.html` listing checker still contains embedded photo/UI-specific logic and has not yet been fully migrated to the shared core.


## Cloudflare scaffold deployment package

Prepared 23 September 2026.

New deployment files:
- `package.json`
- `scripts/build-cloudflare.mjs`
- `scripts/prepare-cloudflare.mjs`
- `backend/migrations/0001_initial.sql`
- `.github/workflows/deploy-cloudflare.yml`
- `.gitignore`
- `CLOUDFLARE_DEPLOYMENT.md`

Deployment design:
- one Cloudflare Worker serves both static RetroNomad assets and API routes
- same-origin deployment preserves Secure + HttpOnly cookie session architecture
- D1 is bound as `env.DB`
- first migration creates users, auth tokens, sessions, Saved Hunts, match history, monitor runs and notification queue
- hourly cron trigger is configured
- marketplace and notification providers remain disabled
- GitHub Pages remains local-only
- Cloudflare build generates runtime config with account sync enabled and same-origin API

Automation:
- manual GitHub Actions workflow
- installs Wrangler
- builds `dist/public`
- lists D1 databases
- creates `retronomad-prod` in the Western Europe location if missing
- generates deployment Wrangler config with the discovered database ID
- applies D1 migrations
- optionally configures the auth-email webhook secret
- deploys Worker + static assets

Current deployment status:
DEPLOYED SUCCESSFULLY on 24 September 2026.

Live scaffold:
`https://retronomad-app.channel9ch9.workers.dev`

Deployment verification from GitHub Actions:
- Cloudflare authentication succeeded
- D1 database `retronomad-prod` was created
- migration `0001_initial.sql` applied successfully
- 24 static assets uploaded
- Worker `retronomad-app` deployed successfully
- workers.dev route created
- hourly scheduled trigger deployed
- deployed Worker version ID: `8f175db9-1933-4805-a53b-5da41250160b`

The first deploy attempt failed only because the Cloudflare account had not yet registered its workers.dev subdomain. After `channel9ch9.workers.dev` became available, the failed deployment job was rerun and completed successfully.

Current live limitation:
- account/backend/D1 scaffold is deployed
- passwordless email delivery is not configured yet
- marketplace provider remains disabled
- notification provider remains disabled

Smoke test completed 24 September 2026:
- live main app loads on desktop
- Search, Saved Hunts and Account pages load on desktop
- `/health` reports databaseConfigured=true
- `/health` reports appOriginMode="self"
- `/health` reports serverClassificationReady=true
- expected disabled services remain false: authEmailConfigured, marketplaceConfigured, notificationsConfigured

Mobile QA found that top navigation links were intentionally hidden by existing responsive CSS. A mobile-navigation fix was committed across index/search/wishlist/account/analyze so the links remain visible in a horizontally scrollable mobile row. This fix still requires a fresh Cloudflare deployment before it is live on workers.dev.

Mobile navigation was deployed and confirmed working on phone on 24 September 2026.

Passwordless email implementation update:
- Resend selected as the first transactional-email provider
- Worker now sends magic links directly through the Resend REST API when `RESEND_API_KEY` exists
- API key remains a Cloudflare Worker secret
- default development sender is `RetroNomad <onboarding@resend.dev>`
- optional `AUTH_EMAIL_FROM` supports a future verified RetroNomad domain
- legacy generic email webhook remains as fallback
- /health now reports both authEmailConfigured and authEmailProvider
- basic abuse guard added: one request/email/minute and five requests/email/15 minutes
- GitHub Actions now copies `RESEND_API_KEY` into the Worker secret store

Live auth-email milestone completed 24 September 2026:
- `RESEND_API_KEY` added to GitHub Actions secrets
- Resend-enabled Worker redeployed successfully
- live `/health` confirms `authEmailConfigured=true`
- live `/health` confirms `authEmailProvider="resend"`
- D1 remains configured
- server classification remains ready
- marketplace and notification providers remain intentionally disabled

Live passwordless sign-in smoke test passed 24 September 2026:
- user requested a sign-in link from the live Cloudflare account page
- Resend delivered the email successfully
- one-time magic link was accepted
- secure authenticated session was established successfully

Next live test:
save and sync a Hunt while signed in, then verify that the same Hunt appears after signing in from another browser/device.


Saved Hunt UX fix — 24 September 2026:
- live sync smoke test exposed that `Save to Saved Hunts` stayed disabled until `Search RetroNomad` had been pressed once
- search page now enables Save as soon as a valid game target exists
- Save now builds the target directly even if Search has not been run first
- requires Cloudflare redeploy before live verification


Cross-device sync/email UX findings — 24 September 2026:
- live phone sign-in succeeded
- user saw an old local Saved Hunt label (`SH1`) after sign-in; code review confirmed signing in did not automatically run Saved Hunt sync, so the phone could still show pre-existing local browser data before the cloud snapshot was merged
- wishlist now automatically runs Saved Hunt sync after authenticated account detection
- existing manual `Sync now` remains available
- wishlist beta copy updated to reflect that account sync is live while marketplace monitoring/notification delivery is still unavailable
- repeated Resend sign-in emails were being collapsed behind Gmail-style `Show quoted text`; email subject/body now include a per-request marker and the HTML has a clearer CTA so repeated sign-in messages are less likely to be collapsed as duplicate/threaded content
- these changes require a fresh Cloudflare deployment before live verification


Cross-device account/sync smoke test passed — 24 September 2026:
- user signed in successfully on phone via Resend magic link
- repeated sign-in email body now renders visibly instead of being collapsed behind quoted text
- Saved Hunts sync on phone showed the Silent Hill hunt created on PC, confirming PC -> D1 -> phone propagation
- an older phone-local hunt labelled `SH1` also appeared; this is consistent with the local-first merge/upload model and will be used to test deletion/tombstone propagation next

Next live test:
- delete `SH1` on phone
- sync phone
- sync PC
- confirm only the intended Silent Hill hunt remains on both devices
- this will validate cross-device deletion/tombstone behaviour end-to-end


Cross-device deletion/tombstone smoke test passed — 24 September 2026:
- user deleted the old `SH1` hunt on phone
- phone sync completed
- PC sync then removed `SH1` there as well
- only the intended Silent Hill hunt remained
- this confirms local deletion -> tombstone -> server soft-delete -> second-device removal works end-to-end

Account milestone status:
- passwordless email sign-in works live
- secure session flow works live
- Saved Hunts sync works PC <-> D1 <-> phone
- cross-device deletion propagation works live
- repeated sign-in email rendering issue is fixed


PriceCharting business-development update — 23/24 September 2026:
- JJ Hendricks replied to the RetroNomad commercial-data enquiry on 23 September 2026
- JJ described RetroNomad as a cool idea and introduced Brady, who handles business development arrangements
- no commercial permission or pricing terms have been granted yet
- current PriceCharting documentation confirms public/third-party display of price data requires a commercial license and express written permission
- PriceCharting also documents a Marketplace API with available-offer queries by product/console/condition; whether RetroNomad may surface those offers in a third-party buyer app must be explicitly confirmed with Brady
- next PriceCharting step is to wait for Brady's response and then clarify both pricing-display rights and live Marketplace-offer usage


## GrailRaven UI V2 design preview — 6 October 2026

A separate design preview now exists:
- `design-preview.html`
- `ui-v2.css`
- detailed durable specification: `UI_V2_DESIGN.md`

The preview is intentionally isolated from the live Deal Finder and uses clearly labelled example UI data only.

User selected the Collector Intelligence direction and requested these revisions after reviewing the first live preview:
- near-black/charcoal base instead of murky dark blue
- MATCH/active green `#00FF41`
- REVIEW orange `#FF5F1F`
- FILTERED red `#880808`
- green active checkboxes/toggles/navigation instead of blue
- more characterful gothic/old-world display typography, while retaining readable sans-serif UI text
- the more elegant raven logo direction from the second visual mockup
- a deliberately simplified phone layout with collapsible filters, shorter hero, fewer evidence thumbnails and more compact result cards

These decisions are now implemented as the second preview pass and recorded in `UI_V2_DESIGN.md`.

Do not migrate this visual system onto the production Search page until the preview has been reviewed again on desktop and mobile.


## UI V2 cleanup and pause — 6 October 2026

User requested one final visual cleanup before returning to product/database development.

Current preview decisions:
- plain black page/panel base
- MATCH green remains `#00FF41`
- REVIEW orange is now `#FF5C00`
- FILTERED red is now `#FF0023`
- generic green search/check/navigation highlighting removed; neutral white/grey used for those controls for now
- search hero is explicitly designed to use the selected game's cover/artwork once a legitimate catalogue artwork source exists
- preview uses a non-live placeholder art layer rather than scraping/hotlinking cover art
- raven mark now comes from the preferred second mockup; prior SVG approximation is rejected
- mobile top navigation now uses a Menu dropdown instead of horizontal scrolling
- typography is not approved/final and is intentionally deferred

Visual design is now considered good enough to park temporarily. The next major product task should be full PS1 / PS2 / Dreamcast base-catalogue architecture and population, while retaining the existing 100-game exact-release set as the deep validation benchmark.


### Final UI highlight cleanup — 6 October 2026

The remaining green UI interaction highlights were removed:
- desktop active Search/navigation highlight -> white
- mobile Filters button -> white

Green `#00FF41` is now intended mainly as a semantic MATCH/positive-status colour, while generic interaction emphasis is neutral white for the current design pass.


## Full catalogue architecture foundation — 6 October 2026

GrailRaven now separates broad game identity from deep physical-release intelligence.

New catalogue foundation:
- `catalogue/base-catalogue.json` — canonical base catalogue
- `catalogue/catalogue.schema.json` — v1 schema
- `shared/catalogue-core.js` — validation, normalization, ID and search-index helpers
- `scripts/build-catalogue.mjs` — compact browser-index builder
- `catalogue-index.js` — generated lightweight browser search index
- `tests/catalogue-core.test.mjs` — catalogue regression tests
- `CATALOGUE_V1.md` — authoritative architecture documentation
- `backend/migrations/0002_catalogue.sql` — D1 catalogue tables

Initial seed:
- 100 games total
- PS1: 40
- PS2: 40
- Dreamcast: 20
- all current seed entries are `PALSCOUT_DEEP` because they are backed by the existing 217 release-evidence rows

The 100-game set remains the permanent deep regression/benchmark population even after the base catalogue expands to thousands of titles.

Search is now decoupled from the release-evidence list:
- the Cloudflare build validates `catalogue/base-catalogue.json`
- it emits a compact `catalogue-index.js`
- `search.html` consumes the compact base index first
- legacy release-evidence derivation remains only as a fallback

Release-intelligence coverage states:
- `BASE_ONLY`
- `PALSCOUT_PARTIAL`
- `PALSCOUT_DEEP`

Critical product rule:
A `BASE_ONLY` game is allowed to be searchable, browsable and saved as a Hunt. Its presence in the base catalogue does not prove UK/PAL territory, edition, completeness or exact release. Missing physical-release evidence must stay unknown/REVIEW rather than being guessed.

The D1 catalogue layer is a future production/query mirror; external full-catalogue data should first pass through auditable provider-specific imports with provenance and collision review.

Next task:
Evaluate legitimate metadata and cover-art sources for complete PS1 / PS2 / Dreamcast coverage, then select the primary source(s) before building an importer.


### Logo colour preference confirmed — 6 October 2026

User likes the subtle warm ivory / bronze-gold tint of the current raven mark.

Current direction:
- raven remains warm ivory / muted bronze-gold
- GrailRaven wordmark remains warm ivory (`#F5F1E8`)
- UI remains primarily black/white with semantic MATCH/REVIEW/FILTERED colours
- exact production logo colour matching is deferred until final vector/logo cleanup


## IGDB catalogue benchmark setup — 6 October 2026

A Twitch Developer application named GrailRaven IGDB has been created by the user.

Current IGDB documentation was rechecked. It states free non-commercial API use; commercial needs should go through IGDB's partnership process. The earlier source-evaluation wording implying automatically free commercial use was corrected.

A read-only benchmark harness now exists:
- `scripts/igdb-catalogue-benchmark.mjs`
- `.github/workflows/igdb-catalogue-benchmark.yml`

It will benchmark the pinned 100-game population and PS1/PS2/Dreamcast platform counts before any canonical catalogue import.

Credentials must be stored only as GitHub secrets / future server-side secrets:
- `IGDB_CLIENT_ID`
- `IGDB_CLIENT_SECRET`

Do not commit the Client Secret or paste it into chat.


## IGDB catalogue benchmark result — 6 October 2026

The first read-only IGDB benchmark completed successfully. Durable metrics and the decision to require a safer alias/inventory pass before bulk import are recorded in `IGDB_BENCHMARK_2026-10-06.md`.


## IGDB platform-wide inventory benchmark ready — 6 October 2026

Added a second, stricter read-only IGDB benchmark:
- `scripts/igdb-platform-inventory.mjs`
- `.github/workflows/igdb-platform-inventory.yml`
- documentation: `IGDB_PLATFORM_INVENTORY.md`

This benchmark downloads the full IGDB record population for PS1, PS2 and Dreamcast into a temporary report and re-resolves the pinned 100 games using exact canonical names and exact aliases only.

Fuzzy/token and Roman-numeral comparisons are review hints only and can never auto-match.

The canonical catalogue and D1 remain untouched.


## IGDB deduplication/filter benchmark ready — 6 October 2026

The full platform inventory confirmed that IGDB coverage is broad but contains editions/versions and exact-name collisions.

A third read-only benchmark now measures provider filtering using IGDB's own `version_parent` and `game_type` metadata:
- `scripts/igdb-dedup-filter-benchmark.mjs`
- `.github/workflows/igdb-dedup-filter-benchmark.yml`
- `IGDB_DEDUP_FILTER_BENCHMARK.md`

No canonical catalogue import occurs in this benchmark.


### IGDB dedup first-run filter bug — 6 October 2026

The first dedup/filter workflow run completed successfully but exposed a benchmark classifier bug: returned IGDB game-type display labels were not normalized before comparison, so some Mods/Bundles/etc. were incorrectly retained as include candidates.

No catalogue data was modified.

The benchmark classifier has been corrected. A fresh dedup/filter run is required before proceeding to a dry full-catalogue import.


## Corrected IGDB dedup/filter result — 6 October 2026

Corrected benchmark completed successfully.

Provider populations after corrected filtering:
- PS1: 3,737 include candidates; 121 review; 83 excluded
- PS2: 4,040 include candidates; 145 review; 112 excluded
- Dreamcast: 709 include candidates; 17 review; 13 excluded

Pinned 100-game exact mapping after provider filtering:
- 82 safe
- 1 ambiguous
- 17 unresolved by exact title/alias

The unresolved set is largely regional/alternate naming and special-edition naming, not proof of missing provider coverage.

The next step is a non-destructive full-catalogue dry import with explicit review outputs.


## IGDB full catalogue dry importer ready — 6 October 2026

Implemented:
- `scripts/igdb-dry-import.mjs`
- `.github/workflows/igdb-full-catalogue-dry-import.yml`
- `IGDB_FULL_CATALOGUE_DRY_IMPORT.md`

The dry importer preserves the existing 100 stable IDs and PALScout coverage, imports no live artwork, writes no D1 data, and emits only proposed/review artifacts.

Existing seeds can receive at most one automatically selected IGDB mapping; competing provider alias rows are held for review rather than overwritten.


### First full-catalogue dry import failure — 6 October 2026

The first dry-import workflow successfully fetched all three platform populations and constructed a proposed 8,441-game catalogue, but validation failed because one IGDB record produced a release year outside the catalogue's allowed 1980–2100 range.

Observed pre-fix dry-run summary:
- original seed games: 100
- proposed total games: 8,441
- new BASE_ONLY games: 8,341
- enriched seed games: 91
- seed games without exact provider mapping: 9
- held provider records: 38
- suppressed same-title records: 16
- provider same-title review groups: 33
- seed ambiguities: 3
- ID collisions: 0

Fix:
- invalid provider years are now normalized to null
- the anomalous provider record is added to the review report
- workflow artifacts upload even when a future validation failure occurs

No canonical catalogue or D1 data was modified.


## Successful IGDB full-catalogue dry import — 6 October 2026

The first valid full dry import completed:
- 8,441 proposed catalogue games
- 8,341 new BASE_ONLY games
- 91/100 PALScout seeds automatically enriched
- 9 seed mappings remaining
- 38 provider records safely held
- 16 same-title records suppressed
- 33 provider title-collision review groups
- 3 seed ambiguity review events
- 0 ID collisions
- catalogue validation passed

Detailed result: `IGDB_DRY_IMPORT_RESULT_2026-10-06.md`.

The nine remaining seed mappings have now been made explicit in `catalogue/provider-mappings/igdb.json`.

The importer was also corrected to derive catalogue `releaseYear` from IGDB platform-specific `release_dates`, not global `first_release_date`.

A fresh dry run is required before canonical promotion.


## Final IGDB dry-import candidate passed — 6 October 2026

The refined dry import completed successfully with explicit regional-title mappings and platform-specific release years.

Final candidate:
- proposed total games: 8,433
- PS1: 3,710
- PS2: 4,019
- Dreamcast: 704
- BASE_ONLY: 8,333
- PALSCOUT_DEEP: 100
- enriched/mapped PALScout seeds: 100/100
- unmapped seeds: 0
- generated ID collisions: 0
- invalid release years: 0
- provider records held rather than guessed: 38
- same-title records suppressed under the conservative identity rules: 16
- provider same-title review groups: 33
- seed review notes: 3, all with a higher-confidence canonical selection already made
- catalogue validation: PASS

The compact browser search index generated from this candidate is approximately 1.37 MiB uncompressed and contains 7,512 aliases across 4,058 records with aliases.

Smoke checks confirm common/alternate searches including FF7, FFVII, MGS3, RE2, Forbidden Siren, Lucifer's Call, Project Zero 3, MediEvil 2 and Obscure II return the intended catalogue identities.

Promotion-validation logic is now codified in `scripts/validate-catalogue-promotion.mjs`.


### IGDB commercial partnership gate

Current IGDB documentation states that commercial usage is permitted through its commercial partnership process, the API price is free for both non-commercial and commercial projects, local caching/storage is allowed and preferred, and commercial integrations are expected to provide visible user-facing IGDB attribution.

Before the IGDB-backed full catalogue is published as part of GrailRaven's commercial product, contact IGDB at partner@igdb.com and complete/clarify the commercial partnership.

Technical catalogue work may continue behind this publication gate.


## Production UI v2 promotion — 6 October 2026

The approved Collector Intelligence visual direction is no longer preview-only.

Production changes:
- `index.html` uses the GrailRaven v2 navigation/brand treatment
- `search.html` uses the GrailRaven v2 navigation/brand treatment and production v2 skin
- shared approved design remains in `ui-v2.css`
- production bridge styles live in `production-v2.css`
- the raven mark and warm ivory GrailRaven wordmark from the approved preview are used in production navigation
- working Search/PALScout/Saved Hunts/account JavaScript hooks were preserved
- search copy explicitly supports title, abbreviation and alternate-name lookup
- regression tests protect the required production search IDs/scripts and v2 shell

A Cloudflare deployment is required for these changes to become visible on `grailraven.com`.


## Production v2 deployed successfully — 6 October 2026

Cloudflare deployment completed successfully after the production v2 integration.

Deployment verification:
- all 17 regression tests passed
- Cloudflare build completed successfully
- production static assets uploaded:
  - `production-v2.css`
  - `index.html`
  - `search.html`
- Worker deployment succeeded
- public brand environment remains GrailRaven
- D1 migration step reported no pending migrations
- build still intentionally uses the 100-game canonical catalogue; the 8,433-game IGDB candidate has not been promoted yet

Next manual verification:
- hard refresh `grailraven.com`
- confirm homepage shows the GrailRaven v2 shell
- open Search and confirm the functional Deal Finder uses the v2 styling
- verify mobile navigation and core form controls visually


## V2 layout correction after live review — 6 October 2026

The first production-v2 attempt was rejected during live review because it only skinned the old Search markup and left other app pages on their previous shells.

Correction:
- `search.html` has been rebuilt around the actual `design-preview.html` structure
- working Search/PALScout/Saved Hunts logic is preserved inside the approved v2 layout
- Saved Hunts, Account, Listing Checker, About, Privacy and Terms now share the GrailRaven v2 topbar and production visual system
- `tests/site-v2-contract.test.mjs` protects both the approved Search hierarchy and the shared site shell
- `UI_V2_DESIGN.md` now explicitly declares the preview markup as the layout authority, preventing future interpretation as a mere style reference

A new Cloudflare deployment is required before this corrected version is visible on grailraven.com.


## Search screenshot-parity correction — 6 October 2026

A second live comparison against the approved desktop/mobile screenshots found remaining structural drift:
- production had added a visible Search GrailRaven / Save Hunt row
- production replaced the approved result cards with a large green target card when no source was connected
- filter groups used simplified selects rather than the approved checkbox/toggle UI

Correction now implemented:
- production Search uses the approved preview composition almost verbatim
- visible Search/Save button row removed; search executes contextually (Enter/live source flow) and Save Hunt is surfaced contextually after a target is committed
- approved filter checkbox/toggle presentation restored
- approved result header + sort control restored
- approved example MATCH / REVIEW / FILTERED cards restored and explicitly labelled as example data until an authorised source exists
- demo banner is visible on desktop and hidden on mobile to match the approved references
- Saved Hunts, Account and Listing Checker were also moved onto stronger v2 page hierarchies rather than receiving only the v2 header

A new Cloudflare deployment is required.


## Live v2 screenshot parity verified — 6 October 2026

The corrected production Search page was deployed and manually compared against the approved desktop and mobile reference screenshots.

Result:
- desktop Search visually matches the approved design-preview composition
- mobile Search visually matches the approved reference composition
- the user confirmed the live result looks the same / all good
- Saved Hunts, Account and Listing Checker remain on the shared GrailRaven v2 shell

The v2 Search visual migration is therefore considered complete. Future changes should preserve the screenshot-parity contract recorded in `UI_V2_DESIGN.md`.


## Catalogue promotion + D1 sync pipeline ready — 6 October 2026

Built the post-approval full-catalogue promotion infrastructure while keeping publication blocked.

Architecture:
- immutable versioned D1 datasets
- SHA-256 manifest/checksum
- separate staging and activation
- single active-dataset pointer
- previous datasets retained for rollback
- existing D1 catalogue tables preserved

New migration:
- `backend/migrations/0003_catalogue_datasets.sql`

New tooling:
- `scripts/catalogue-promotion-core.mjs`
- `scripts/prepare-catalogue-promotion.mjs`
- `scripts/export-catalogue-d1.mjs`
- `scripts/verify-d1-catalogue.mjs`
- `scripts/activate-catalogue-dataset.mjs`
- `scripts/rollback-catalogue-dataset.mjs`

New workflows:
- `Validate catalogue promotion pipeline` — safe isolated local-D1 end-to-end test; may run now
- `Promote approved IGDB catalogue` — hard-gated by repository variable + typed confirmation
- `Roll back active D1 catalogue dataset` — emergency D1 pointer rollback

The approved remote promotion workflow remains inoperative until `IGDB_COMMERCIAL_APPROVED=true` is explicitly configured after the IGDB commercial-use question is resolved.

Detailed design: `CATALOGUE_PROMOTION_PIPELINE.md`.


## First promotion-pipeline validation finding — 6 October 2026

Safe workflow run 37540213154 failed at promotion-manifest preparation, after:
- regression tests passed
- fresh IGDB dry import succeeded
- promotion candidate validator passed at 8,433 games / 100 mapped PALScout deep games / 1.372 MiB search index

Root cause:
- the new promotion layer incorrectly assumed a provider game ID must be globally unique across the whole GrailRaven catalogue
- IGDB game IDs legitimately span multiple platforms, while GrailRaven canonical IDs are platform-specific
- example: IGDB 292078 = 240p Test Suite on both Dreamcast and PS1

Full-candidate audit:
- provider-reference rows: 8,433
- unique aliases after per-game normalization: 7,512
- cross-platform provider-ID reuse groups: 291
- same-platform provider-ID collisions: 0

Correction:
- provider ID reuse is allowed across different platforms
- the promotion safety check still rejects the same provider ID mapping to two canonical games on the same platform
- D1 v2 external-reference primary key now includes game_id
- migration 0004_catalogue_provider_refs.sql safely corrects the table shape if 0003 was previously applied
- regression coverage now tests both allowed cross-platform reuse and forbidden same-platform collision

The candidate itself remains valid; rerun the safe promotion-pipeline workflow.


## Promotion pipeline validated end-to-end — 6 October 2026

Safe GitHub Actions run: **37540728095**.

Every pipeline stage succeeded:
- regression tests
- fresh IGDB dry import
- promotion candidate validation
- promotion manifest generation
- immutable D1 SQL export
- isolated local D1 initialization
- full dataset staging
- staged-data verification
- local activation
- active-pointer verification
- audit artifact upload

Validated dataset:
- dataset ID: `cat-3faa2a84ad267ddd017c`
- SHA-256: `3faa2a84ad267ddd017c75cdd1437af9997150a9d8b407a66fd6a56e82703816`
- games: 8,433
- aliases: 7,512
- external refs: 8,433
- artwork: 0
- PS1: 3,710
- PS2: 4,019
- Dreamcast: 704
- BASE_ONLY: 8,333
- PALSCOUT_DEEP: 100
- cross-platform provider-ID reuse groups: 291
- search index: 1,438,335 bytes / 1.372 MiB
- all 100 PALScout deep IDs preserved
- changed seed identities: 0
- unmapped deep seeds: 0

The local D1 activation succeeded and the active pointer resolved to the validated dataset.

Publication status remains unchanged:
- `canonicalCatalogueModified=false`
- `remoteD1Activated=false`
- publication gate remains `IGDB_COMMERCIAL_APPROVAL_REQUIRED`

The promotion/D1 pipeline is therefore technically ready pending the IGDB commercial-use response.


## Full-catalogue search v1 ready for benchmark — 6 October 2026

Implemented a provider-independent forgiving catalogue search layer while preserving strict import/PALScout identity rules.

New:
- `shared/catalogue-search-core.js`
- `catalogue/search-aliases.json`
- `scripts/benchmark-catalogue-search.mjs`
- `.github/workflows/full-catalogue-search-benchmark.yml`
- `CATALOGUE_SEARCH_V1.md`

Search capabilities:
- exact titles
- partial/prefix search
- curated + provider aliases
- abbreviations/acronyms
- Roman/Arabic numeral equivalence
- in-order token search
- bounded typo correction
- explicit ambiguity handling
- curated suppression of misleading provider aliases

Production Search improvement:
- removes the future 8,433-option native datalist approach
- renders only the top six ranked suggestions
- autocomplete is keyboard accessible
- selecting a suggestion selects its platform
- the approved v2 screenshot composition is unchanged while autocomplete is closed

The full promotion workflow is now additionally gated on the search-quality/performance benchmark.

Next action: run `Benchmark full catalogue search` in GitHub Actions. Full IGDB data remains development-only.


## First full-catalogue search benchmark attempt — 7 October 2026

Workflow run: **37634130696**

The full 8,433-game benchmark itself did not run. The workflow stopped during `npm test`.

Cause:
- one production UI regression test still asserted the literal implementation fragment `(x.aliases||[]).some`
- that fragment belonged to the old direct alias lookup
- the production Search page now uses `shared/catalogue-search-core.js`, `resolveCatalogueQuery` and `rankCatalogueMatches`

Result:
- 29/30 regression tests passed
- the new lightweight ranked autocomplete regression test passed
- benchmark candidate generation and benchmark execution were skipped
- no benchmark artifact was produced

Fix:
- updated `tests/production-v2-ui.test.mjs` to assert the new ranked search implementation instead of the deleted code fragment
- fix commit: `52bea199cd8f27de3f12cee4950f6c7052731d81`

Next action: rerun `Benchmark full catalogue search`.


## IGDB commercial partnership reply — 7 October 2026

IGDB/Twitch Business Leader Christian Frithiof replied positively to GrailRaven's partnership request.

Confirmed by IGDB:
- commercial partnerships are offered
- the IGDB API remains free of charge under the partnership
- GrailRaven is allowed to store IGDB data on its own infrastructure, and IGDB prefers local storage
- GrailRaven may retain all IGDB data already retrieved even if the partnership later terminates
- once partnered, IGDB will enable Data Dumps for GrailRaven's ClientID
- user-facing attribution to IGDB.com is required on products integrating IGDB/data

IGDB stated that GrailRaven's willingness to provide attribution is sufficient to proceed directly to the agreement process.

Information requested before legal prepares the agreement:
1. product/project name
2. intended API/data use
3. public URL or screenshots
4. whether partnership is as an individual or company
5. signer name/email
6. IGDB ClientID
7. technical/product-updates contact email

Status:
- commercially encouraging / partnership process invited
- not yet treated as final production authorization because the agreement has not yet been prepared/signed
- keep `IGDB_COMMERCIAL_APPROVED` production gate false until agreement execution/confirmation
- development, local staging, validation and benchmark work may continue


## Full-catalogue search benchmark passed — 7 October 2026

GitHub Actions run: **37634702409**

Result:
- 24/24 search-quality cases passed
- full 8,433-game candidate
- compact search index: 1,438,441 bytes / 1.372 MiB
- index build: 61.72 ms on GitHub Actions runner
- median query: 57.58 ms
- p95 query: 105.82 ms
- maximum sampled query: 127.22 ms
- all performance guardrails passed

Covered:
- exact titles
- partial titles
- abbreviations
- Roman/Arabic numeral variants
- deliberate ambiguity
- duplicate titles across platforms
- platform filtering
- regional titles
- punctuation variants
- conservative typo correction
- token subsequences
- curated aliases

Examples verified:
- FF7 / FFVII -> Final Fantasy VII
- MGS3 -> ambiguity between Snake Eater and Subsistence rather than silent selection
- RE2 -> ambiguity across PS1/Dreamcast unless platform selected
- Jet Grind Radio -> Jet Set Radio
- Siren -> Forbidden Siren
- Fatal Frame 3 -> Project Zero 3: The Tormented
- SMT3 / Nocturne -> Shin Megami Tensei: Lucifer's Call
- MediEvil II -> MediEvil 2
- Silnt Hill -> corrected to Silent Hill

The search-quality gate is now validated for the full candidate.


## IGDB partnership details sent — 7 October 2026

The requested partnership information has been sent to IGDB.

Provided:
- product/project: GrailRaven
- intended catalogue/API use
- public GrailRaven URL
- partnership capacity
- agreement signer contact
- IGDB ClientID
- technical/product-updates contact email

Current status:
- awaiting IGDB legal team to prepare the partnership agreement
- `IGDB_COMMERCIAL_APPROVED` remains false
- do not publish the 8,433-game IGDB-backed canonical catalogue until the agreement is reviewed/signed and IGDB confirms partnership activation


## Ranked search deployed to current public catalogue — 7 October 2026

Production deployment run: **37637618874**

Safety checks passed before deployment:
- canonical catalogue exactly 100 games
- all 100 current canonical games remain `PALSCOUT_DEEP`
- regression tests passed
- Cloudflare build succeeded
- ranked Search bundle present
- generated browser index exactly 100 games

Cloudflare uploaded the four expected changed static assets:
- `/search.html`
- `/catalogue-index.js`
- `/shared/catalogue-core.js`
- `/shared/catalogue-search-core.js`

Cloudflare Worker version:
- `64adffea-1482-4e42-a39f-8481ee303dc3`

Production D1 migrations `0003_catalogue_datasets.sql` and `0004_catalogue_provider_refs.sql` were applied successfully. No full IGDB catalogue dataset was staged or activated by this deployment.

The public site therefore has the forgiving ranked autocomplete/search behaviour against the existing 100-game canonical catalogue only.

The one-time deployment workflow was removed immediately after successful deployment.


## Canonical game selection state deployed — 7 October 2026

Production deployment run: **37638721651**

Search no longer ends with the ambiguous message:
`Target ready. Live marketplace discovery is not connected yet.`

After a real catalogue match, Search now shows a contextual canonical-game confirmation panel with:
- Game identified status
- canonical title
- platform
- release year when available
- PALScout coverage level
- how the query matched (canonical title / alias / abbreviation / partial / correction)
- clear explanation that live marketplace discovery is a separate layer
- visible Save this hunt action

Behaviour changes:
- demo listing cards remain visible in the approved idle Search state
- once a real canonical game is resolved, demo cards are hidden and the identified-game panel becomes the result state
- no-match searches no longer create a raw-text hunt
- ambiguous searches require the user to choose the exact game/platform
- selecting an autocomplete suggestion immediately resolves the canonical game
- if a live marketplace provider is added later, the same canonical selection state remains compatible with live PALScout-classified results

Deployment safeguards passed:
- exact 100-game canonical production catalogue
- all 100 current games PALSCOUT_DEEP
- regression tests
- production bundle assertions
- browser index exactly 100 games

Cloudflare Worker version:
`203cdb09-224c-4225-93b7-be17d549ef37`

The 8,433-game IGDB candidate remains unpublished.


## PriceCharting pre-subscription benchmark readiness — 7 October 2026

The PriceCharting work needed before paying for Legendary is now implemented.

Confirmed/implemented:
- server-side PriceCharting provider adapter
- 100-title pricing benchmark mode
- 100-title Marketplace-offer benchmark mode
- PAL console namespaces: PS1 G72 / PS2 G63 / Dreamcast G65
- PriceCharting remains an evidence provider; PALScout remains release authority
- conditional visible PriceCharting attribution/linkback in future live Search result cards
- server-side attribution metadata for reference prices and Marketplace rows
- offline benchmark fixture mode requiring no API token and no network
- full pinned fixture population: 40 PS1 / 40 PS2 / 20 Dreamcast
- fixture reports preserve the real benchmark output shape
- every benchmark report write checks that a configured real API token cannot leak into the artifact
- normal regression tests execute both full offline benchmark modes
- safe GitHub Actions fixture-validation workflow
- hard-gated future real-token benchmark workflow

The public marketplace provider remains disabled.

No real PriceCharting coverage or inventory claim has been made. The next paid step remains purchasing Legendary only when ready to run the real 100-title pricing and Marketplace-offer benchmarks, then storing `PRICECHARTING_TOKEN` only as a server-side secret.

Safe offline validation completed successfully:
- GitHub Actions run: **37667009943**
- regression tests: **35/35 passed**
- offline pricing benchmark: **100/100 targets completed**
- offline Marketplace-offer benchmark: **100/100 targets completed**
- platform population verified: **40 PS1 / 40 PS2 / 20 Dreamcast**
- fixture/network boundary verified: `fixture=true`, `networkAccess=false`
- artifact: `pricecharting-offline-benchmark-validation`
- artifact ID: `11503566995`
- artifact digest: `sha256:6a36577ad2c2c74ed7f68748de732c1e93cbf0c116cf245d8c8313838063ca5d`

This validates the harness itself only; it is not evidence of real PriceCharting catalogue or Marketplace coverage.


## Public Catalogue v1 deployed — 9 October 2026

GrailRaven now has a dedicated public `catalogue.html` experience.

Production deployment:
- GitHub Actions run: **37931462039**
- regression tests: **40/40 passed**
- publication guard: **100 PALScout-deep games only**
- generated browser catalogue index: **100 games**
- Cloudflare Worker version: `fcb48b67-9d57-4e64-9678-3099d3e3cef5`

Catalogue v1 features:
- PS1 / PS2 / Dreamcast platform filters
- title / alias search using the shared forgiving catalogue-search core
- title and release-year sorting
- bounded rendering at 36 games per page
- canonical game detail route via `catalogue.html?game=<canonical-id>`
- title, platform, source-backed release year when available, aliases and PALScout coverage state
- deliberate no-artwork placeholder while artwork/provider rights remain gated
- Find this game action into Search
- Save Hunt action into Search
- canonical catalogue IDs carried into Search targets and preserved through local/cloud Saved Hunt normalization
- all public navigation now points to the dedicated Catalogue page rather than the old homepage anchor

Safety boundaries:
- no 8,433-game IGDB candidate was published
- no IGDB artwork or gated metadata was exposed
- public catalogue remains the validated 100-game launch set
- IGDB commercial gate remains closed

The one-time deployment workflow was removed after successful production deployment.


## Dormant artwork architecture deployed — 9 October 2026

GrailRaven now has production-ready artwork slots behind a double publication gate.

Production rollout:
- successful GitHub Actions run: **37933535039**
- regression tests: **44/44 passed**
- Cloudflare Worker version: `83e320e4-c37a-4c60-969b-c6e6f8b82b61`
- public catalogue: **100 PALScout-deep games**
- current public artwork records: **0**
- runtime/build artwork flag: **false**
- public `catalogue-index.js` contains **no artwork payload**

Artwork contract:
- canonical artwork fields align with D1: kind, source, sourceRef, assetUrl, rightsStatus, attribution
- allowed rights states: APPROVED / PENDING / DO_NOT_USE
- only APPROVED artwork is eligible for a public index
- even APPROVED artwork is omitted unless the explicit build flag is enabled
- Catalogue cards have dormant cover-image slots
- Catalogue detail pages have a dormant full artwork slot + attribution line
- Search hero has a dormant game-specific artwork slot + attribution line
- image failures fall back to the existing neutral/platform presentation

Deployment flag:
- `CATALOGUE_ARTWORK_ENABLED`
- persistent Cloudflare deployment workflow reads it from the GitHub repository variable of the same name
- current default/production state is false

Activation rule:
1. provider agreement / artwork rights must be confirmed
2. canonical artwork records must carry `rightsStatus: APPROVED`
3. review a gated build and regression output
4. only then set `CATALOGUE_ARTWORK_ENABLED=true` and deploy

A first guarded deployment attempt correctly stopped before Cloudflare deploy when the generated runtime flag was missing. The generator was fixed, the same guard was rerun, and only the successful guarded build was deployed.

The 8,433-game IGDB candidate and all IGDB artwork remain unpublished.


## Account/public-launch hardening v1 deployed — 9 October 2026

Production deployment:
- GitHub Actions run: **37936419838**
- regression tests: **51/51 passed**
- D1 migration applied: `0005_auth_rate_events.sql`
- Cloudflare Worker version: `339f0a31-bb36-4123-bda1-1c2b6f04c67a`
- catalogue publication gate remained at 100 PALScout-deep games
- catalogue artwork flag remained false

Passwordless abuse protection now has two layers:
- existing per-email throttling: 1 request/minute and 5 requests/15 minutes
- new client-level spray throttling across different email addresses

Client-level rate protection:
- uses Cloudflare's connection address only to derive a SHA-256 bucket
- raw connection addresses are not stored in the GrailRaven auth-rate table
- bucket input includes the UTC date so identifiers rotate daily
- rate-event rows are opportunistically pruned after about 24 hours
- current thresholds: more than 6 requests/minute or more than 20 requests/15 minutes from the same derived client bucket returns HTTP 429
- when Cloudflare client-address metadata is unavailable, the client bucket is skipped and the existing per-email limiter still applies

Privacy/account launch corrections:
- public Privacy page now accurately describes passwordless accounts, cloud Saved Hunt sync, security-rate data and current infrastructure/email providers
- stale copy claiming that accounts do not exist was removed
- account-data enquiries/deletion requests point to `contact@grailraven.com`
- Worker health state now reports `ok` rather than stale `scaffold_only`

The deployment build still rewrites legacy source branding from `RetroNomad` to the public `GrailRaven` brand from `brand.json`, so production transactional email branding remains GrailRaven.

The one-time deployment workflow was removed after success.


## Self-service account deletion deployed — 9 October 2026

Production deployment:
- GitHub Actions run: **37939371609**
- regression tests: **56/56 passed**
- D1 migrations: **none pending**
- Cloudflare Worker version: `2b05a097-2561-4ceb-905a-61fbf8c70b25`
- public catalogue remained exactly 100 PALScout-deep games
- catalogue artwork flag remained false

Account deletion flow:
- requires an authenticated session
- requires exact typed confirmation `DELETE`
- is exposed at `POST /api/account/delete`
- deletes the authenticated user's notification-queue rows, hunt matches and monitor runs through owned Saved Hunt IDs
- deletes all Saved Hunts owned by that account
- deletes outstanding passwordless auth tokens for that email
- deletes all sessions for that user
- deletes the user account row
- runs the server-side deletion statements together through a single D1 batch
- clears the session cookie after success
- cannot select another user's account because every account/hunt deletion is scoped to the authenticated user ID or authenticated email identity

Browser behavior after successful deletion:
- clears local Saved Hunts
- clears Saved Hunt tombstones / legacy local target storage via the Saved Hunts module
- clears the random account-sync device ID
- returns the Account page to signed-out state
- tells the user that account and Saved Hunt data were removed

Privacy wording now documents the self-service deletion path.

The short-lived pseudonymous auth-rate rows are intentionally not account-linked and therefore are not part of account deletion; they rotate daily and are designed to be pruned after about 24 hours.

The one-time production deployment workflow was removed after successful rollout.


## Business purpose reaffirmed — 9 October 2026

The project's primary purpose has been explicitly restated and recorded in `BUSINESS_DIRECTION.md`.

GrailRaven is being built as a serious attempt to create a **financially meaningful, sustainable software business**. Future work should be judged primarily by whether it improves:
- acquisition
- retention
- willingness to pay
- defensibility

The project should not drift into feature-building for its own sake.

Current strategic positioning:
- do not compete as a generic collection tracker
- focus on exact-copy acquisition intelligence
- preserve Search → Filter → Compare → Alert as the commercial core
- PALScout precision and visible uncertainty are core trust/differentiation features

Current monetisation direction:
- freemium
- provisional Collector subscription around £3.99/month or £35–£40/year, subject to real validation
- later professional/trader tools only if justified by demand
- secondary referral/API/dealer opportunities may be explored where permitted
- no full in-house marketplace without strong evidence

Current external sequence:
1. await/review IGDB agreement
2. promote approved catalogue/artwork if rights allow
3. run the real PriceCharting benchmark
4. validate an authorised live marketplace source
5. complete the useful exact-copy hunt/alert loop
6. shift focus toward real user acquisition, retention and payment validation
7. reapply for eBay developer access once the public product is materially stronger

eBay remains an important future objective, but reapplication must be transparent and legitimate; do not evade the previous rejection or substitute scraping.

Mobile:
- an Android/iOS app is considered strategically useful later for push alerts, scanning and in-store workflows
- native app work should wait until the web product demonstrates product-market fit and user behaviour supports the investment

Validation discipline:
- once the useful product is live, run an active 3–6 month market-validation phase
- use real search, Saved Hunt, return, alert/click, conversion and acquisition metrics to decide whether to accelerate, refine or pivot

Illustrative subscription revenue examples in `BUSINESS_DIRECTION.md` are business targets/scenarios, not forecasts.


## www hostname resolution — completed 9 October 2026

User-confirmed live behavior after fix:
- `https://grailraven.com` loads and remains canonical
- `https://www.grailraven.com` resolves and redirects permanently to the apex domain

Cloudflare configuration used:
- proxied A record `www` → `192.0.2.1`
- Single Redirect for hostname `www.grailraven.com`
- dynamic destination `concat("https://grailraven.com", http.request.uri.path)`
- HTTP 301
- query-string preservation enabled

No Worker, D1, catalogue or provider-gate changes were required. Initial post-change failure was local DNS caching; after propagation plus Windows/Firefox DNS cache flushes, the user confirmed the hostname worked.

See `NEXT_CHAT_HANDOFF.md` for the complete next-thread handoff.


## Public acquisition / build hardening — validated 11 October 2026

The production-build hardening change was deployed successfully on 11 October 2026.

It:
- excludes internal design/pricing lab HTML from the Cloudflare public build
- generates canonical/page-specific SEO metadata, social summary metadata, robots.txt and sitemap.xml
- marks non-acquisition account/legal utility pages noindex
- statically emits GrailRaven public branding while preserving legacy internal compatibility identifiers inside scripts
- adds a non-deploying CI workflow on pushes/PRs
- adds a public-build regression test

Validation workflow run: `38155580640` — passed.
Production deployment run: `38156024681` — passed 57/57 tests and deployed successfully.
Worker version: `4771a6fb-676f-427b-8c2f-bc8a22f158cb`.

Cloudflare deployment logs confirm the new robots/sitemap and production HTML assets were uploaded. Live custom-domain behavior still needs an external smoke check; add that to the deployment workflow so future deploys verify production automatically.


## Public acquisition / production smoke milestone — completed 11 October 2026

Corrected production deployment run `38156550993` passed.

Verified by the deployment workflow itself:
- regression/build stages passed
- 100-game guarded catalogue remained active
- no D1 migrations pending
- Worker deployed successfully
- live production smoke passed on attempt 1
- canonical GrailRaven domain responded with expected SEO/discovery metadata
- extensionless Cloudflare canonical routes are now used in sitemap/canonical metadata
- internal design/pricing lab pages are not part of the public build
- marketplace and notification providers remain disabled
- www redirect behavior remains part of the production smoke contract

Current Worker version: `52c90563-d3bd-415a-ad2c-5d0dba23a7c7`.


## Security-header bundle — validated, not yet deployed

On 11 October 2026 a browser/security-header hardening bundle was prepared and validated.

Static assets will gain nosniff, frame denial, conservative referrer policy, permissions restrictions and HSTS. The workers.dev asset hostname is marked noindex/nofollow. Worker JSON/API responses gain the same baseline protections plus a restrictive CSP.

A site-wide static CSP was deliberately omitted after audit showed that Listing Checker photo OCR loads Tesseract.js from jsDelivr; the stricter draft would have broken that feature.

Validation run: `38156899006` — passed.

Audit also surfaced an older intentional RetroTechCollector automatic-pricing connector in `analyze.html` (added 23 September 2026). It is not represented in the current PriceCharting-led business/provider roadmap. Decide whether to retain, hide or retire it rather than deleting it implicitly.


## Public credibility/provider cleanup — validated, pending deployment

On 11 October 2026 the old public RetroTechCollector developer-key connector was retired from Listing Checker.

Preserved:
- manual Pricing v1 reference entry
- local pricing-reference save/clear/export
- comparison gating
- Listing Checker photo OCR using Tesseract.js

Removed:
- public RTC API-key field/buttons
- RTC browser-session key handling
- RTC catalogue/price calls
- automatic USD→GBP provider fetch path
- RTC provider-result fields

Git history retains the old implementation if ever needed.

Public copy was also refreshed to use GrailRaven consistently in source-visible content and remove stale prototype/design-preview/backend-required language, while continuing to state accurately that live marketplace discovery, automatic provider-backed pricing and background notifications are not yet enabled.

This is bundled with the previously validated security-header work.

Validation run: `38158956959` — passed regression tests, smoke-script syntax and Cloudflare build.

Next action: run the normal manual Cloudflare production deployment and require the post-deploy live smoke step to pass.


## Public credibility + security bundle — deployed 11 October 2026

Production deployment run `38159086437` succeeded.

Verified:
- 60/60 regression tests passed
- compact public catalogue remained 100 games
- no D1 migrations were pending
- security-header bundle deployed
- public RTC connector retirement deployed
- manual Pricing v1 and Listing Checker OCR preserved
- refreshed GrailRaven public copy deployed
- live production smoke passed on attempt 1

Current Worker version: `790860c0-5b5b-4a20-a584-182700e76617`.


## Google Search Console — configured 11 October 2026

GrailRaven now has a verified Google Search Console Domain property for `grailraven.com`.

Completed:
- Domain ownership verified by DNS
- production sitemap submitted successfully at `https://grailraven.com/sitemap.xml`
- homepage is already indexed
- `/analyze` is indexed
- `/about` is indexed
- `/search` and `/catalogue` both passed Google's live URL test as available to Google
- indexing requests were submitted for `/search` and `/catalogue`
- Google confirmed both were added to the priority crawl queue

Do not repeatedly resubmit the same URLs; wait for normal crawling/indexing and later use Search Console for impressions, queries, clicks and indexing diagnostics.


## Resend production sending domain — verified 11 October 2026

The Resend dashboard shows `grailraven.com` as **Verified**.

Production transactional sender remains:
- `GrailRaven <accounts@grailraven.com>`

This closes the outstanding sending-domain verification item. The deployment already preserves the Resend API secret and the account backend reports transactional email delivery configured.


## First SEO/acquisition guide — validated, pending deployment

On 11 October 2026 GrailRaven's first collector-focused acquisition page was built:

`/uk-pal-game-guide`

Working title:
**How to identify a UK/PAL retro game copy**

Strategy:
- target collectors actively trying to identify a physical release
- reinforce GrailRaven's exact-copy/PALScout differentiation
- use useful standalone guidance rather than thin SEO copy
- route relevant readers into Search, Catalogue and Listing Checker

The guide covers:
- PAL vs UK-specific identity
- serial/catalogue-code evidence
- barcodes
- packaging/language evidence
- edition separation
- unusual market histories
- completeness
- seller-photo checklist
- common identification mistakes

Examples use existing launch evidence including Final Fantasy VII, Silent Hill, Tombi! 2, Silent Hill 2 editions, Rule of Rose and Shenmue II.

It has its own canonical route, sitemap inclusion, Article/FAQ structured data, site navigation links, homepage discovery and production smoke coverage.

Validation run `38161759309`: 61/61 tests passed; 100-game publication guard unchanged.

Next: deploy, verify live smoke, then request Google indexing for the guide.


## First SEO/acquisition guide — deployed 11 October 2026

Production deployment run `38162267076` succeeded.

Verified:
- 61/61 tests passed
- 100-game publication guard remained intact
- no D1 migrations pending
- `uk-pal-game-guide.html` uploaded
- live production smoke passed on attempt 1

Current Worker version: `27af9073-ea88-4eeb-950f-78c0fa1d133b`.

Next acquisition step: inspect `https://grailraven.com/uk-pal-game-guide` in Google Search Console and request indexing once if the live URL is available to Google.


## First acquisition guide — Google indexing requested

On 11 October 2026, Google Search Console live URL inspection confirmed `https://grailraven.com/uk-pal-game-guide` is available to Google and the user submitted a single indexing request successfully.

Do not repeatedly resubmit. Let Search Console collect crawl/index/impression/query data before deciding whether to expand this SEO content cluster.


## PriceCharting rename-contact timing — 11 October 2026

Decision: do not contact PriceCharting now simply because RetroNomad was renamed GrailRaven.

The existing approval is recorded under the historical RetroNomad name and covers the described product/use case. The repo's previous "confirm the rename" step was intentionally conservative; it was not documented as an immediate PriceCharting requirement.

PriceCharting remains inactive. Revisit the rename question only when GrailRaven is actually ready to buy Legendary and begin real API/production use.


## New-visitor journey audit — validated, pending deployment

On 11 October 2026 the public path from acquisition to retention was audited:
Homepage/Guide -> Search or Listing Checker -> exact game selection -> Saved Hunt -> Account.

The functional wiring was sound. The main findings were credibility/presentation issues rather than broken product flow.

Fixed:
- Catalogue hero now uses the same Cinzel/serif display family as the other major page headers
- Catalogue heading is now "Browse the GrailRaven catalogue."
- Search internal "UI v2 preview" label removed
- Search prototype-style "being designed" wording replaced with truthful current-capability copy
- Account and Saved Hunts local-only fallbacks no longer mention stale GitHub Pages/undeployed-backend state

A new regression contract protects the audited journey.

Validation run `38163291294`: 62/62 tests passed. Public catalogue remains 100 games.

Next: deploy and visually verify the Catalogue heading on production.


## Visible literal-newline bug — fixed, pending redeployment

Following user-journey patch deployment run `38163408484`, the user reported visible `\n\n...` text at the top-left of all pages.

Root cause was in `scripts/build-cloudflare.mjs`: SEO/head insertion paths emitted literal `\\n` strings instead of real newline characters. Browsers treated that non-whitespace text in the document head as visible body text.

Fixed in source:
- all SEO/head insertions now use real newlines
- public-build regression checks all production pages
- production smoke checks the homepage head for the same bug

Validation run `38163755549`: 62/62 tests passed; 100-game public catalogue guard unchanged.

A fresh Cloudflare deployment is required to remove the already-live bad build output.


## User-journey + newline fix deployed — 11 October 2026

Production deployment run `38163942682` succeeded.

Verified:
- 62/62 tests passed
- public catalogue remained 100 games
- no D1 migrations pending
- production smoke passed on attempt 2
- current Worker version: `fcec6c95-2fea-45e9-8903-5d91ab3f087f`

The user visually confirmed the stray top-left literal `\n\n...` text is gone on the live site.

This deployment also includes the Catalogue heading typography alignment and the public copy/fallback cleanup from the new-visitor journey audit.


## Search -> Saved Hunts -> Account audit — validated, pending deployment

On 11 October 2026 the main retention path was audited as a first-time collector.

Important functional issues found and fixed:
- Search could save a stale target if filters changed after the game was identified.
- Editing an existing Saved Hunt could create a new hunt rather than updating the original.
- Reopening a Saved Hunt did not restore all visible filter controls, risking accidental preference drift on update.
- Several future/unsupported filters (NTSC-U, NTSC-J, Limited edition, Collector's edition) looked active even though the current Saved Hunt model cannot faithfully represent them.
- Signed-in changes made directly on Saved Hunts did not immediately cloud-sync.
- Account sign-in required an unnecessary second manual sync step.

Current behavior after the patch:
- save uses the current visible supported filter state
- existing-hunt edits update in place
- supported filters round-trip visibly
- unsupported filters are disabled and labelled Planned
- Search distinguishes local save from successful cloud sync
- alert checkbox is explicitly a future-alert preference, not a live alert
- signed-in Saved Hunt mutations sync automatically
- Account automatically syncs after sign-in and retains manual Sync as a retry/control

Validation run `38166618478`: 65/65 tests passed. Public catalogue remains 100 games.

Next: normal Cloudflare deploy, production smoke, then manually exercise the full live path.


## Retention journey audit deployed — 11 October 2026

Production deployment run `38166781719` succeeded:
- 65/65 tests passed
- 100-game public catalogue guard intact
- no D1 migrations pending
- live production smoke passed on attempt 1
- Worker version: `73fc344a-a4e6-42bd-b0cb-5d334159470e`

Next: manually exercise the live Search -> Save -> Saved Hunts -> edit -> Account/sync journey.


## Manual retention-path verification — 11 October 2026

A live Silent Hill PS1 Saved Hunt was manually tested with UK PAL, Original release, Box + disc, No major damage, English packaging required and a £73 delivered ceiling.

The Saved Hunts card and reopened Search controls confirmed that the selected criteria now round-trip correctly.

The test also revealed a presentation problem: reopening a Saved Hunt restored filters but left the example result cards visible and exposed only a small inline "Save/update hunt" control.

Fixed in source:
- Saved Hunts labels now mirror public Search language (for example UK PAL and Box + disc)
- reopened canonical hunts now run through canonical game selection state
- demo cards are replaced by the proper Game identified panel
- the primary action is Update Saved Hunt

Validation run `38168093423`: 66/66 tests passed; public catalogue remains 100 games.

Next: deploy and manually verify update-in-place on the same test hunt.


## Reopened Saved Hunt UX patch deployed — 11 October 2026

Production deployment run `38168228445` succeeded:
- 66/66 tests passed
- public catalogue remained 100 games
- no D1 migrations pending
- production smoke passed on attempt 1
- Worker version: `902cfe88-b3e4-4ad4-9eb7-73124460ad54`

User screenshot confirmed the reopened Silent Hill hunt now renders the canonical Game identified panel, preserves the saved filters and shows a clear Update Saved Hunt action instead of demo result cards.


## Saved Hunt update-in-place — live verification passed

On 11 October 2026, the live Silent Hill PS1 test hunt was edited from a £73 maximum delivered price to £68 and updated using the reopened Search edit flow.

Verified:
- the original hunt was updated in place
- Saved Hunts count remained 1
- no duplicate hunt was created
- the updated criterion persisted as £68

This closes the Search -> Save -> Saved Hunts -> reopen/edit loop.

Remaining manual retention check: Account sign-in -> automatic Saved Hunt sync.


## Retention journey — fully verified live

On 11 October 2026 the complete retention path passed manual production verification:

Search -> Save Hunt -> Saved Hunts -> reopen/edit -> update in place -> Account passwordless sign-in -> automatic cloud sync.

Verified:
- selected hunt criteria persist correctly
- existing hunts update in place without duplication
- Saved Hunts count remains stable during edit
- passwordless email sign-in succeeds
- Account automatically syncs Saved Hunts after sign-in
- the existing Silent Hill test hunt remained present after sync with the updated £68 delivered ceiling

This closes the current Search/Saved Hunts/Account journey audit.


## Listing Checker trust/usability audit — validated, pending deployment

On 11 October 2026 the public Listing Checker flow was audited from input through PALScout evidence/classification and manual price comparison.

Important trust issue fixed:
The legacy analyser could reach Comparison-ready from a recognised game title plus completeness/package signals even without a matched release identifier. A final safety gate now prevents title recognition from becoming release-level comparison proof: if no recognised release evidence record matched, the listing remains REVIEW.

Other fixes:
- photo OCR can be used as an input path without a separately typed title/identifier
- manual English/UK confirmation is explicitly visual-photo evidence
- explicit entered identifiers appear in the evidence panel
- manual pricing values no longer carry silently between different exact comparison buckets
- future-dated pricing references cannot be saved
- public "Pricing v1" jargon removed
- runtime RetroNomad wording and legacy pricing-export filename removed
- eBay URL import limitations are stated accurately
- optional manual pricing inputs are collapsed by default
- document title now says Listing Checker

Validation run `38169089612`: 67/67 tests passed. Public catalogue remains 100 games.

Next: normal Cloudflare deploy, then manually test the three built-in examples and one gated manual price comparison.


## Listing Checker audit patch deployed — 11 October 2026

Production deployment run `38169240742` succeeded:
- 67/67 tests passed
- public catalogue remained 100 games
- no D1 migrations pending
- production smoke passed on attempt 1
- Worker version: `59ee7b37-353a-408f-a683-e10d62606ad2`

Remaining verification: manually exercise the FFVII UK, Silent Hill PAL and Rule of Rose examples plus the price-comparison gate.


## Listing Checker built-in examples — bug fixed, pending deployment

During live verification on 11 October 2026, the user reported that clicking FFVII UK, Silent Hill PAL or Rule of Rose under "Try an example" produced no action.

Cause: the handler used implicit browser globals created from element IDs (`title.value`, `platform.value`, etc.). This behaviour is not dependable.

The handlers now:
- query each input explicitly
- populate the selected example
- refresh automatic hints
- run the analyser

Validation run `38169769133`: 68/68 tests passed. Public catalogue remains 100 games.

Next: deploy and retry the three built-in examples.


## Listing Checker runtime failure — fixed, pending deployment

A live browser test on 11 October 2026 showed that both the primary Analyse listing action and all three built-in examples did nothing.

Root cause was not the example handler itself. The page had dangling references to photo/OCR state and helpers that had been removed previously. In particular:
- `photoOcrText` and related state were undefined when `analyse()` ran
- `scanListingPhotos` was undefined during startup listener binding
- therefore the analyser threw before rendering and later example handlers were never attached

The missing photo/OCR runtime block was restored from the last known-good implementation at commit `959d37def83029ceeaddb3ccc923dcce9e9150af`, while retaining all newer GrailRaven classification/pricing fixes.

Regression protection added:
- Node VM runtime-initialization test for Listing Checker inline JS
- production smoke assertions for critical Listing Checker runtime dependencies

Validation run `38173148176`: 69/69 tests passed; public catalogue remains 100 games.

Next: deploy current main and manually verify the main Analyse listing button plus all three examples.


## Listing Checker runtime restoration — deployed and FFVII verified live

Production deployment run `38177384405` succeeded:
- 69/69 tests passed
- public catalogue remained 100 games
- no D1 migrations pending
- production smoke passed on attempt 1
- Worker version: `3dfbbb9a-9cb2-4ad9-b6a0-2c6b133a12d7`

Manual production verification confirmed:
- primary Analyse listing button now responds
- Final Fantasy VII example data with SCES-00867 resolves correctly
- result: Final Fantasy VII / PS1 / UK exact identifier
- evidence strength: STRONG
- classification: COMPARISON-READY
- price comparison remains ungraded without a supplied reference

Remaining manual checks: Silent Hill PAL and final Rule of Rose edge-case confirmation.


## Listing Checker classifier triad — live verification complete

On 11 October 2026 the three intended production outcomes were manually verified:

- Final Fantasy VII / SCES-00867 -> UK exact identifier -> COMPARISON-READY
- Silent Hill / SLES-01514 -> shared PAL identifier -> COMPARISON-READY in the shared-PAL bucket, without claiming an exact UK package
- Rule of Rose / SLES-54218 -> no normal UK retail bucket / separate market -> pricing classification blocked

The primary Analyse listing button also works independently of the built-in examples.

Pricing remains descriptive and ungraded until the user supplies a manual reference. This closes the current Listing Checker input -> evidence/classification -> pricing-gate audit.


## Organic-sharing acquisition experiment — validated, pending deployment

A lightweight Listing Checker sharing feature is ready.

Production build behavior:
- injects `listing-share.js` on the Listing Checker
- adds a `Copy result summary` control only inside the result area
- copied summary contains derived verdict fields and the canonical GrailRaven Listing Checker URL
- excludes raw seller/listing URL, item ID, pasted title/description, item price and postage
- uses Clipboard API when available with a browser fallback

Validation run `38179493562`: 71/71 tests passed; public catalogue remains 100 games.

Next: deploy and manually verify the copied output from a live FFVII/Silent Hill result.


## Organic-sharing experiment — deployed

Production deployment run `38180110251` succeeded:
- 71/71 tests passed
- public catalogue remained 100 games
- no D1 migrations pending
- production smoke passed on attempt 1
- Worker version: `3ecfd380-a5d4-45b0-b2b8-fdb83d59799c`

Remaining check: manually verify the Copy result summary control and copied text on a live Listing Checker result.


## Listing Checker share-control visibility fix — validated, pending deployment

A live screenshot after the first sharing deployment showed no visible Copy result summary control even though the production build included the helper.

The control is now rendered directly in `analyze.html`, with `listing-share.js` included directly from source. The helper now binds an already-rendered button and keeps dynamic creation only as a fallback.

Validation run `38180622109`: 72/72 tests passed; public catalogue remains 100 games.

Next: deploy and manually verify the visible button and clipboard output.


## Listing Checker sharing — live verification passed

Visibility-fix deployment run `38180715495` succeeded:
- 72/72 tests
- 100-game catalogue intact
- no D1 migrations
- production smoke passed attempt 1
- Worker version `291bde21-8215-4af2-9178-0ff529bb22b7`

Live FFVII clipboard output was verified and included only derived GrailRaven result data plus the canonical checker URL. It excluded seller/listing URL, marketplace item ID, raw title/description, price and postage.

Minor wording polish is validated but not yet deployed:
- `SCES-00867 · serial` -> `SCES-00867 (serial)`
- `Complete · text` -> `Complete`

Validation run `38180874849`: 73/73 tests.


## Listing Checker sharing — final production deployment

Deployment run `38180978208` succeeded:
- 73/73 tests passed
- public catalogue remained 100 games
- no D1 migrations pending
- production smoke passed on attempt 1
- Worker version: `1a8b6135-86ed-4e37-ace2-a2c5ccd6747e`

The organic-sharing acquisition experiment is complete and live.


## Distribution timing decision

On 12 October 2026, active external promotion was deliberately deferred.

The current site is functional but does not yet provide the intended full marketplace-hunting value. The next priority remains product usefulness and authorised data access rather than driving community traffic to an incomplete experience.

Passive SEO/indexing may continue while IGDB, marketplace and pricing dependencies are resolved.


## IGDB interim commercial integration authorization — 12 October 2026

IGDB has now explicitly told GrailRaven to proceed with the planned API/data integration while its legal team prepares the DocuSign partnership agreement.

IGDB also enabled Data Dumps for the existing ClientID immediately.

The expected agreement-signature email window is 2–3 weeks. If it does not arrive within that period, IGDB asked for a follow-up so they can escalate internally.

Project state changes:
- IGDB catalogue metadata integration is no longer blocked on agreement signature
- the final agreement remains pending and must still be reviewed/signed
- artwork remains conservatively disabled until agreement review or separate rights confirmation
- public builds now conditionally add visible IGDB.com attribution when the canonical catalogue actually contains IGDB-backed records
- the promotion workflow wording now treats written commercial integration authorization as sufficient for the catalogue promotion gate
- a Data Dump access-check script/workflow has been added

Validation run `38272734523`: 73/73 tests passed; current production catalogue remains 100 games until promotion is deliberately triggered.


## IGDB Data Dumps verified and commercial gate enabled

The manual Data Dump check completed successfully in run `38273861123`.

Result:
- 80 IGDB Data Dump endpoints available
- required catalogue dumps present: `games`, `release_dates`, `covers`, `alternative_names`

The repository variable `IGDB_COMMERCIAL_APPROVED=true` has now been set to record IGDB's written interim authorization to proceed with the commercial API/data integration while DocuSign is pending.

Next action: run the approved catalogue promotion workflow with confirmation `PROMOTE_IGDB_CATALOGUE`. Keep catalogue artwork disabled.


## First IGDB promotion attempt — safe failure and correction

Run `38275243763` rebuilt a fresh, valid IGDB-backed catalogue with 8,458 games:
- PS1 3,724
- PS2 4,029
- Dreamcast 705
- 8,358 BASE_ONLY
- 100 PALSCOUT_DEEP
- all 100 seed records preserved and mapped
- 0 ID collisions
- 0 invalid release years
- 24/24 search-quality benchmark passed
- search index 1.375 MiB; median 58.08 ms; p95 106.24 ms

The run failed only after remote staging because `tests/site-v2-contract.test.mjs` still contained the obsolete invariant that the public catalogue must contain exactly 100 games. It failed with `8458 !== 100`.

Safety state:
- the staged D1 dataset was not activated
- the canonical repository catalogue was not committed
- no production deployment occurred
- current main still contains the original 100-game catalogue

Correction:
- catalogue test now allows approved expansion while requiring exactly 100 PALSCOUT_DEEP records and index/canonical count parity
- promotion workflow now regression-tests the candidate as canonical before any remote D1 staging
- validation run `38277115940` passed 73/73 tests

Next: rerun the promotion workflow.


## IGDB full catalogue promoted to production — 12 October 2026

Promotion workflow run `38300719987` completed successfully.

Live canonical catalogue:
- total: 8,462 games
- PS1: 3,727
- PS2: 4,030
- Dreamcast: 705
- BASE_ONLY: 8,362
- PALSCOUT_DEEP: 100
- all 100 original PALScout deep records preserved and mapped
- artwork: 0

Fresh-import review metrics:
- held provider records: 38
- suppressed same-title records: 15
- provider same-title review groups: 32
- seed ambiguities: 3
- ID collisions: 0
- invalid release years: 0
- explicit seed mappings: 9

Search benchmark:
- 24/24 quality cases passed
- compact index: 1.376 MiB
- median: 44.74 ms
- p95: 82.95 ms
- max: 98.08 ms

Production:
- activated D1 dataset: `cat-455202e6a4daca830a8b`
- canonical promotion commit: `fc958b5dd1e4b223d0bfc938040cdb2fa5068855`
- production Worker version: `5574060c-3d30-4413-9de3-c17a0f1c8a88`
- IGDB attribution is conditionally included by the production build because IGDB-backed records are now active
- artwork remains disabled/absent pending agreement review

The promotion workflow has since been hardened to run production smoke after future catalogue deployments. Validation run `38301997631` passed 73/73 tests with the 8,462-game catalogue.

DocuSign remains pending; IGDB explicitly authorised integration to proceed in the interim.


## Expanded catalogue live smoke hardening — 12 October 2026

Post-promotion, `scripts/smoke-production.mjs` now checks the live Catalogue and Search routes, IGDB attribution, the public index JSON, at least 8,000 records, exactly 100 PALScout-deep records, three launch platforms, unique IDs and disabled artwork publication.

Code commit: `534ea8b4714772fad628d5f4b71ac36c9908801f`.
Source validation: GitHub Actions run `38308267634` passed; this does **not** mean the live smoke was executed.

Outstanding:
1. manually dispatch `Smoke test GrailRaven production` on `main` and check result;
2. visually verify the expanded Catalogue/Search experience in a real browser;
3. continue the PriceCharting benchmark decision without enabling a paid provider or artwork prematurely.

The promotion remains live at 8,462 records as documented above; no new catalogue, D1, Worker or provider deployment was performed for this smoke-script-only change.


## Expanded catalogue live smoke — passed 12 October 2026

The new production smoke test was manually triggered and passed: GitHub Actions run `38313317268`; `Verify live production domain` succeeded.

Live assertions include public Catalogue/Search availability, IGDB metadata attribution, a parseable 8,000+ game compact index with all three platforms and exactly 100 PALScout-deep entries, unique IDs and no artwork payload.

Outstanding verification: browser visual Catalogue -> detail -> Search behavior with the expanded dataset. Next strategic dependency after that remains real licensed PriceCharting pricing / Marketplace coverage validation.


## Live expanded Catalogue display — visually confirmed 12 October 2026

User confirmed production Catalogue displays all expected game totals (8,462 overall; PS1 3,727, PS2 4,030, Dreamcast 705) with populated, scrollable game cards. Live smoke run `38313317268` previously passed. Platform-specific search/filter behaviour and canonical Catalogue -> Search navigation have **not yet been manually verified in this continuation**.

Next: validate a Base catalogue detail record's **Find this game** handoff and conservative metadata-only coverage display in Search. Continue toward authorised PriceCharting pricing and Marketplace inventory assessment afterwards.


## Expanded catalogue base-only Search handoff — passed 12 October 2026

User-provided production screenshot after Catalogue **Find this game** action shows canonical **2006 FIFA World Cup** on **PS2**, release year **2006**, **Catalogue metadata** coverage, and **Game identified**. The page accurately reports **Live listings not connected yet**, with a **Save this hunt** action available; no inventory or release-specific proof was fabricated. This verifies the visual Catalogue → Search handoff for a BASE_ONLY record. Save persistence for this particular record has not yet been exercised.

The main commercial work remains the licensed PriceCharting pricing and Marketplace-offer coverage benchmark, subject to paid-access approval and guardrails; IGDB artwork remains disabled and the final DocuSign contract remains pending.


## Expanded catalogue Saved Hunt persistence — confirmed 12 October 2026

User confirmed **2006 FIFA World Cup (PS2)** is displayed in Saved Hunts after saving it from Search, having arrived from the BASE_ONLY Catalogue record. This confirms a representative new IGDB game identity completes the public Catalogue → canonical Search → Saved Hunt creation/visibility flow.

Combined with production smoke run `38313317268`, platform totals and populated cards, the expanded-catalogue integration QA milestone is complete. Separate filters/alert delivery and marketplace listing coverage are not established by this test.

Next: plan real PriceCharting pricing/Marketplace benchmark under its existing hard gate and written commercial approval; do not incur subscription costs or activate the public provider until explicitly authorised by the user. Keep artwork disabled pending rights resolution and IGDB DocuSign outstanding.


## PriceCharting one-month pilot decision — 13 October 2026

User is willing to spend approximately one monthly PriceCharting Legendary subscription (officially listed $49/month) on real **pricing and Marketplace-offer coverage validation**; ongoing spend is **not** authorised. Prepaid-only/one-month economic discipline: verify charges before completing checkout, document renewal date, arrange reminder and ensure cancellation before a second charge unless explicitly justified and approved.

No subscription has yet been purchased through the assistant. No real PriceCharting token has been stored, no real benchmark has been run, and the public provider remains disabled.

Offline benchmark readiness: `tests/pricecharting-provider.test.mjs` exercises 100-game fixture pricing/offers workflows, and normal CI run `38314295596` passed. Real GitHub workflow requires secret `PRICECHARTING_TOKEN` and opt-in variable `PRICECHARTING_REAL_BENCHMARK=true`; the user should enter the secret only in GitHub, never in a chat message.

Next: user purchases one month of **Legendary**, then configure the GitHub benchmark secret/gate and run `mode=both`. Review pricing coverage, offers, PAL edition safety and UK practicality before any public enablement. When subscription expires, purge licensed API/CSV data in line with provider documentation.


## PriceCharting paid pilot initiated — user purchase 13 October 2026

User confirms one month of PriceCharting "premium" was purchased through their own account. Which paid tier they selected has **not** yet been verified; only **Legendary** includes the API access needed for the planned benchmark. No token has been supplied to the assistant, and none should be pasted into chat.

Next: user checks `https://www.pricecharting.com/subscriptions` for Legendary, next billing date, and **API/Download** availability. Once verified, securely set GitHub `PRICECHARTING_TOKEN` repository Actions secret and `PRICECHARTING_REAL_BENCHMARK=true` variable; then run `mode=both` benchmark. Plan cancellation before renewal. Public provider remains off; no real coverage data yet.


## First real PriceCharting pricing + offers benchmark — completed 13 October 2026

Run `38428624620` passed, with real network calls (not synthetic fixtures) for 100 pinned PALScout-deep games. Full aggregate audit in `PRICECHARTING_REAL_BENCHMARK_2026-10-13.md`.

Pricing: 88 targets have PAL title candidates with CIB pricing; only 26 have safe exact identifier matches. Ambiguous variants, strict title mismatches and UPC lookup failures mean no general 88/100 exact physical release claim is justified.

Offers: 3 total available listings for 3 of the 100 games, all PS1; no offers for PS2/Dreamcast; 0 UK-exact results and 0 provider-error rows. This is likely inadequate as the primary UK collector Marketplace feed, but a narrow broad-PAL/normalization check should rule out avoidable sample/matching limitations before the final assessment.

No public PriceCharting provider activation. User purchased only one month, so ongoing subscription must not be assumed or recommended without actual usefulness/affordability evidence. Check renewal date and schedule cancellation reminder; purge licensed data on subscription expiry. Do not commit raw report artifact to public GitHub.


## PriceCharting PAL-wide Marketplace inventory audit — 13 October 2026

Second manual real-token workflow `38440168377` succeeded: console-only available-offer requests returned **5 PAL PS1**, **3 PAL PS2**, **0 PAL Dreamcast** offers (8 total, each from a distinct product). No 100-game title restriction or condition-specific filter was used. This supports the conclusion that live inventory coverage is *far too sparse* for GrailRaven's intended core UK/PAL Search → Compare → Alert product.

See `PRICECHARTING_REAL_BENCHMARK_2026-10-13.md` for metrics and caveats: no documented offers pagination, no UK delivery proof, and provider FAQ mentions US/Canada Marketplace buyer/seller support. Earlier 100-game real pricing test returned 88 PAL title candidates but only 26 safe exact UPC/EAN matches.

Decision: **do not connect PriceCharting Marketplace to production or renew Legendary purely for inventory**. The one-month trial is still active until user billing/cancellation status is confirmed. Do not expose the token, commit licensed raw reports, or keep source data after subscription ends. Find an authorised UK-compatible inventory provider or better collector-led listing workflow, and evaluate standalone pricing separately.


## PriceCharting US/JP real proof-of-concept — 13 October 2026

The *global* GrailRaven brand and PALScout UK/EU subset remain distinct. Real international [run 38446958623](https://github.com/channel9ch9-source/retronomad/actions/runs/38446958623) succeeded with 0 provider errors: **12/12 US and 12/12 JP chosen console+title targets** each produced candidate CIB/loose/new reference values. These were deliberately popular titles, not a random sample. **0 exact US/JP physical editions were independently proven**. Result report has only aggregate coverage/counts and is recorded in `PRICECHARTING_INTERNATIONAL_BENCHMARK_2026-10-13.md`.

Available Marketplace offers *returned* by console queries: US PS1 **30**, PS2 **30**, Dreamcast **30**; JP PS1 **3**, PS2 **10**, Dreamcast **12**. Identical US 30-per-console indicates possible result-window cap; do NOT treat 90 as full US inventory count. Official offers docs show sort controls, no published pagination. Six-call manual sort-order comparative diagnostic prepared behind the original private GitHub token/variable gate; no public PriceCharting production switch. Prior PAL wide pool remains only 8 returned offers.

No ongoing PriceCharting spend approved beyond existing one paid month. User needs subscription renewal date and plan for stopping auto-renewal. Public marketplace and artwork both remain gated.


## US Marketplace API result-window confirmed incomplete — 13 October 2026

Six-call guarded live [run 38448105573](https://github.com/channel9ch9-source/retronomad/actions/runs/38448105573) succeeded, artifact `11838772853` audited. Two supported sort orders returned **at least 60 distinct US PS1 offers, 60 distinct US PS2 offers and 33 distinct US Dreamcast offers** (153 total across consoles). Each individual sort query returned 30 offers, but the two PS1/PS2 result sets had zero overlap and the two Dreamcast sets differed by three offers. Thus initial 'US 90' cannot be treated as full inventory; each single response is incomplete. API pagination, full inventory totals, seller eligibility, release precision and international postage remain unverified.

The 24/24 US/JP reference-pricing matches were game-title+console candidates **only**, not barcode/edition-verified. PriceCharting is more promising internationally than PAL benchmarks suggested, but recurring subscription has not been financially justified. No public provider access enabled. Full aggregate note `PRICECHARTING_INTERNATIONAL_BENCHMARK_2026-10-13.md`.


## PriceCharting US Marketplace API window confirmed — 13 October 2026

[Run 38448105573](https://github.com/channel9ch9-source/retronomad/actions/runs/38448105573) validated 6 real API queries using 2 sorts for each US console category, without exposing individual licensed data. **153 distinct currently available US offer IDs observed**: PS1 60, PS2 60, Dreamcast 33; **each single sort query returned 30**, and all three console categories exposed more offers via different sorts. Thus 30 was a partial API result window, not evidence of only 30 offers per console. No page/offset parameters documented. Aggregate-only report is in `PRICECHARTING_INTERNATIONAL_BENCHMARK_2026-10-13.md`.

No accurate worldwide inventory breadth, physical-release verified match rate, US product-specific inventory usefulness or delivery/buyer eligibility established. US/JP pricing: 24/24 purposively selected title+console candidates, 0 exact-release independently verified. Keep global ambition, dormant public PriceCharting integration, one-month cost control.


## US game-specific Marketplace check prepared — 13 October 2026

Following proof that console-wide offer searches return partial 30-row windows, next business gate is *product-specific acquisition usefulness*. `.github/workflows/pricecharting-us-game-hunts.yml` now runs a private, manual 18-US-game check for PS1/PS2/Dreamcast (12 familiar, six collector-interest games) via PriceCharting `id=<product>` offers filter; counts available matching offers and completeness wording without exporting individual licensed data or claiming exact physical edition/shipping suitability. Regression/CI run `38449379097` green. Public PriceCharting provider remains off.

User confirmed one month of PriceCharting Legendary started 13 October 2026; expect next payment around 13 November, exact date unverified. Must plan cancellation/pre-renewal reminder; no further-month approval.


## US game-specific live PriceCharting outcome — 13 October 2026

Manual private PriceCharting run `38451003997` succeeded and report reviewed: 18/18 correct US-console game-title product candidates, **13/18** target games had at least one linked available offer, **28 offers** total, **9/18** had CIB-wording candidates, **0 provider errors**. Familiar games 10/12 covered, collector-interest games 3/6. PALScout-only matching cannot currently certify US release identity; **no exact US edition, condition or destination/postage independently verified**. Sample tests up to four matched product variants per title; no general US inventory coverage rate implied.

Aggregate observations recorded in `PRICECHARTING_INTERNATIONAL_BENCHMARK_2026-10-13.md`. This establishes potential limited supplementary US inventory utility but not viability as a full Search → Filter → Compare → Alert provider. Public PriceCharting remains off. Next priority is small real-offer/manual proof QA rather than further console-wide counts. Trial month 13 Oct–approx 13 Nov; no renewal consent and billing date needs verification.


## Tomba! PriceCharting API evidence audit prepared — 13 October 2026

Manual browser photographs verified visible Tomba! US PS1 disc `NTSC U/C` and `SCUS-94236`, with matching `SCUS-94236` black-label front packaging; paper insert/manual likely present but not conclusively proven. Record remains **REVIEW** for strict CIB, while US-region and game edition confidence are high.

To determine what the private PriceCharting *API* actually exposes (vs its public website), new manual [field audit workflow](https://github.com/channel9ch9-source/retronomad/actions/workflows/pricecharting-tomba-field-audit.yml) was added and CI `38456515654` passed. Tests one available US Tomba! offer, querying both `/api/offers` and (if available) `/api/offer-details`, storing field-presence booleans/counts only; no individual licensed listing data, user info, prices, photos, URLs or token. Sold-offer details are not queried because those may include buyer PII. Public provider remains disabled. Next: user runs workflow and report is audited.


## PriceCharting API detail field availability — 13 October 2026

A manual authenticated field-presence-only Tomba! PS1 benchmark [run 38457084910](https://github.com/channel9ch9-source/retronomad/actions/runs/38457084910) succeeded; artifact `11844171373` read. Two provider US game-product title matches, one available offer; `/api/offer-details` endpoint succeeded. Listings API exposed URL, main image, nonempty description, stated completeness and condition, asking price. Offer-details API exposed `has-pictures: true` and primary image but no recognised gallery image URLs. Neither exposed recognised seller-feedback, per-buyer delivery pricing or destination eligibility. The exact photographed US black-label Tomba physical release could **not** be certified from API fields alone. Diagnostic report contained booleans/counts only and no secrets/PII.

Decision: build a deliberately REVIEW-first server-side candidate-and-linkback workflow only if commercial licence/brand and subscription cost permits; do not automatically MATCH exact region/CIB from API title/console or the picture-existence flag. Production provider is still off. One-month trial started 13 October, renewal ~13 November if not cancelled, account date unverified.


## PriceCharting private US REVIEW candidate pilot — 13 October 2026

Private code-only implementation landed: `backend/pricecharting-review-pilot.js` accepts US PS1/PS2/Dreamcast title search, fetches available PriceCharting product-specific offers, returns **REVIEW-only** safe candidates with USD item price, source attribution, main image if trusted, seller-stated content/condition, original PriceCharting offer URL. Region/edition/CIB/condition/delivery **not certified**; postage/total/delivered GBP null. The PriceCharting token remains server-side; code is **not wired** to Cloudflare worker or the public Search page.

`scripts/pricecharting-review-preview.mjs` offers synthetic HTML preview and real API **aggregate-only** smoke check, to avoid uploading licensed offer rows to artifacts in the PUBLIC GitHub repository. Tests `tests/pricecharting-review-pilot.test.mjs` and Actions workflow `.github/workflows/pricecharting-review-pilot.yml` added; source workflow commit's CI [38460372330](https://github.com/channel9ch9-source/retronomad/actions/runs/38460372330) passed. Architecture/permission gates in `PRICECHARTING_REVIEW_PILOT_V1.md`.

Need user to run the manual private pilot workflow; provider validation still pending. No production visibility, no public provider enabling, no source-cost renewal approval. Cancellation reminder scheduled for 10 November 2026.


## Verified private US PriceCharting REVIEW pilot run — 14 October 2026

User-triggered [GitHub Actions run 38573133929](https://github.com/channel9ch9-source/retronomad/actions/runs/38573133929) completed successfully. Read both artifacts: synthetic HTML preview id `11898074184` (1 fixture REVIEW, 0 MATCH) and real-token aggregate report id `11897849236`. Real lookup found 2 US PS1 Tomba! pricecharting product variants and one available linked offer; classification **REVIEW** 1, **MATCH** 0, with main thumbnail and seller-stated condition/contents. No buyer-specific shipping, delivered price or independently verified exact US edition. Both artifacts retained only 14 days (until Oct 28).

This proves the *private server-side candidate pipeline* works for one observed US title and trusted URL, not that any licensed live listings are displayed to public site visitors. Production PriceCharting provider remains disabled, no public HTTP route/production token, public preview contains synthetic HTML only. Follow `PRICECHARTING_REVIEW_PILOT_V1.md`. Prior written permission is under RetroNomad; consider a one-time GrailRaven/global-use clarification before public licensed results, and continue one-month fee discipline.


## Public US Marketplace implementation awaiting manual Cloudflare deploy — 14 October 2026

Owner expressly authorised public PriceCharting data display on grailraven.com, with no further vendor email concerning rebrand. Public US REVIEW-first integration is committed: Cloudflare Worker route `/api/marketplace/pricecharting/us`, D1 distributed rate limits (`0006_pricecharting_public_limits.sql`), 5-minute edge cache, token in Worker secret, and whitelisted only URL/thumbnail/USD asking price/seller-stated contents and condition plus visible PriceCharting attribution. UI enables NTSC-U separately from PALScout UK/EU, with REVIEW-only cards, explicit shipping/edition uncertainty, no automated exact MATCH, no alerts, no JP integration. Deployment workflow provisions the existing Actions token to Cloudflare before Worker deploy, and smoke checks the route with malformed inputs (no paid call). Privacy page is updated. Detailed instructions `PRICECHARTING_PUBLIC_V1.md`.

**Not yet publicly live:** A manual Actions `Deploy app to Cloudflare` execution is still required; static GitHub commits and CI do not prove the production Worker was deployed. Next: verify final CI on main, user runs deploy, inspect logs and actual public US search. One Legendary month only; cancellation reminder Nov 10.


## PriceCharting US Marketplace production deployment confirmed — 14 October 2026

[Manual Cloudflare deployment #38579823383](https://github.com/channel9ch9-source/retronomad/actions/runs/38579823383) completed successfully on `cd73b10e62a98fadd79dda45d943ba595e99a446`: migrations, Cloudflare Worker secret, public site and production smoke all passed. Health endpoint `usMarketplaceEnabled`, US checkbox+client JS and invalid-parameter API response were checked against live production by GitHub smoke. Public server-side feature is **deployed**, with explicit REVIEW-only PriceCharting US offer cards and strict USD asking-price/shipping-unknown treatment.

An actual nonfixture PriceCharting offer displayed on the live site has **not yet** been confirmed via browser; direct retrieval from assistant environment failed. User next manually visits `https://grailraven.com/search` and searches NTSC-U + PS1 + Tomba! for screenshot confirmation, then adjust any client/server integration problems. Existing PALScout UK market monitoring and automatic alerts remain disabled. One paid month only, 10 Nov renewal decision reminder.


## Public US Tomba! cross-region catalogue bug — source fixed 14 October 2026

First real browser QA screenshot showed typed Tomba but canonical EU `Tombi!`, 0 PriceCharting offers despite earlier confirmed US `Tomba!` offer. Corrected cross-region naming in server provider adapter and public Search so US PS1 queries `Tomba!`, canonical PAL catalogue identity remains `Tombi!` for UK. US Search displays regional US name and US REVIEW badge, not PALScout deep edition evidence. New tests cover this exact integration regression. CI [run 38583899146](https://github.com/channel9ch9-source/retronomad/actions/runs/38583899146) **passed on commit a62014a1f17d**. **Manual production redeployment is still pending; current site has old broken title forwarding until deploy.** Next: user runs usual Deploy app to Cloudflare, retests US PS1 Tomba! screenshots and verify real PriceCharting linked cards. Does not change license, renewal or price/edition claims.


## First live nonfixture PriceCharting offer visually confirmed — 14 October 2026

User deployed regional Tomba/Tombi correction via [Cloudflare run 38585003573](https://github.com/channel9ch9-source/retronomad/actions/runs/38585003573), green, and supplied actual public GrailRaven Search screenshot. Search: US (NTSC-U marketplace), PS1, typed Tomba; canonical game now displayed **TOMBA!**, region coverage labelled **US Marketplace · REVIEW only** (not PALScout edition verification). A real *Tomba!* PriceCharting Marketplace result was rendered: seller item artwork thumbnail, **USD 134.00**, stated `Item, Box, and Manual`, `Normal wear`, description `Cib like new with manual.`, original offer link, PriceCharting attribution and REVIEW badge. This matches prior manually observed one available US Tomba listing. **End-to-end public API → Worker → browser → source link and REVIEW rendering is verified in the user's screenshot.**

Only **1 offer** is expected for the particular tested title as prior API coverage found one; this is not a hardcoded one-card cap. Public adapter checks at most **2** matching product variants and outputs up to **12** offer cards, so cannot claim exhaustive inventory. The success proves connectivity, not broad marketplace value or exact-release verification. Recommended next tests: some collector titles previously found with offers (*Suikoden II* PS1, *Illbleed* Dreamcast), respecting 30-sec global cooldown and 4 fresh queries/15min per client.

**Data presentation QA:** in the earlier PriceCharting seller webpage the user observed `$134 includes $5 shipping` for that page's destination, while the public GrailRaven card currently says `Item only · shipping unknown`. We have not demonstrated that API's `price` field is always exclusive of postage. This must be verified and copy softened to `Listed price; delivery to your destination not verified` before claiming item-only or USD excludes shipping. Do not assume the on-page postage quote applies internationally. Batch with next product UX improvements to minimise repeated deployments.


## Marketplace provider desk research complete — 14 October 2026

GrailRaven is prioritising **second legitimate retro-game inventory source before building more search UI**. New tracked memo `INVENTORY_PROVIDER_FEASIBILITY_2026-10-14.md` provides researched candidates, official pages, access requirements and decision gates.

Most promising contacts: UK **Chillout Games / Retro-Games** (same operator, strong PAL/region/release/CIB item-specific photos) and US **eStarland** (real pre-owned PS1/PS2/Dreamcast categories and variation listings, but stock photos/unverified edition). Access to licensed export/feed **unconfirmed** for either; neither has been contacted. Awin/Webgains offer authorised publishers' product-feed infrastructure, but useful original retro-game merchant feeds are unverified; not a provider by themselves. User next decides whether to approve direct short contact inquiries; no cold calls or integration expenditure planned. No scraping or developer-access bypass. IGDB is catalogue only; eBay access denied. PriceCharting single paid month, 10 Nov reminder.


## Two initial inventory provider enquiries sent — 14 October 2026

The owner sent GrailRaven partnership enquiries to **Chillout Games** and **eStarland** asking about a legitimate live product feed/API, rights to display listing data and imagery, region/edition/completeness details and commercial terms. eStarland's affiliate contact routed to registration, so owner used the business-development channel. This is **outreach only**, not access approval or a new integration. Wait approximately 5–7 working days for initial responses, then consider a follow-up. Track further progress in `INVENTORY_PROVIDER_FEASIBILITY_2026-10-14.md`. No additional retailer commitment, paid subscription or inventory feed active.


## Second inventory provider research + fixed benchmark — 14 October 2026

Desk research added **RetroFix / MyRetroFix** as highest-priority third approach. Its public partner programme `https://myretrofix.co.uk/partner/` offers free applications and referral affiliate collaboration, and individual live game pages show PAL/US region, CIB condition and availability, potentially excellent exact-copy evidence. Crucially, programme is mostly oriented to collaborating retro-game stores and says nothing affirmative about authorised CSV/XML/API feeds, photo republication or commercial comparison permission. The user has **not yet contacted RetroFix**; Chillout Games and eStarland enquiries were confirmed sent.

Other weaker candidates: **Lukie Games** (US, demonstrated Tomba NTSC product with Game Only option; rights unverified) and **Retro Console Store** (published 5% affiliate programme, feed unverified). Full source URLs in `INVENTORY_PROVIDER_FEASIBILITY_2026-10-14.md`.

Built `INVENTORY_COVERAGE_BENCHMARK_V1.md`: fixed 20 user buying intents across US/UK PS1, PS2 and Dreamcast with original release/CIB, regional title alias traps, Platinum/Greatest Hits traps, repros, stocking/photograph trust checks and a truthful pending-results template. **Benchmark is not run**, other sources' offer counts are unknown. Next: user approves/sends short RetroFix feed enquiry, await current partners' responses and evaluate source against the 20 actual queries once access is licensed. No premature coding, scraping or paid subscriptions.


## RetroFix inventory partnership enquiry sent — 14 October 2026

The owner confirms sending RetroFix / MyRetroFix its authorised inventory feed partnership enquiry. Initial outreach is now **Chillout Games, eStarland, RetroFix: all sent and awaiting responses**. No API permissions, licences or new live inventory feeds have been confirmed by these retailers. The 20-game benchmark in `INVENTORY_COVERAGE_BENCHMARK_V1.md` is prepared but not run. Continue separately with IGDB legal work; no unlicensed scraping or new paid feed subscriptions while waiting.


## IGDB Data Dump metadata readiness check — 14 October 2026

IGDB commercial agreement still pending (IGDB partner said DocuSign within 2–3 weeks), but Data Dump access was enabled and first index check previously succeeded. Built `shared/igdb-dump-readiness.js` (required games/release_dates/covers/alternative_names CSV fields); enhanced `scripts/igdb-data-dump-check.mjs` to query each endpoint's **metadata only**, check schema fields and create a safe report. Signed S3 URLs and API credentials never saved; no CSV downloaded, provider artwork/rows published, canonical catalogue/D1 changed. Tests `tests/igdb-dump-readiness.test.mjs`; explanatory `IGDB_DUMP_SCHEMA_PREFLIGHT.md`. Manual Actions trigger needed to see current real IGDB per-table schemas. The API-based 8,433-game dry candidate still validated and unpublished; `IGDB_COMMERCIAL_APPROVED` is not enabled. Next: run manual schema preflight, then plan private CSV relation parser if green; legal review before publication.


## IGDB CSV fixture-tested private import groundwork — 15 October 2026

Confirmed partner-enabled [IGDB Data Dump preflight 38743846480](https://github.com/channel9ch9-source/retronomad/actions/runs/38743846480) green: **79 endpoints listed, games/release_dates/covers/alternative_names all SCHEMA_READY**. Implemented private streaming CSV parser, strict numeric/array/timestamp processing, four-table join with explicit platform IDs and per-platform release dates, and CLI that only emits aggregates from local CSV data and cannot publish catalogue/CSV. Added synthetic regression tests including cross-region game aliases, quoted CSV fields, multiline and strict primary cover references. Latest tests after fix [38744792902](https://github.com/channel9ch9-source/retronomad/actions/runs/38744792902) passed. Detailed `IGDB_CSV_RELATIONAL_DRY_RUN.md`.

**Not yet tested against actual CSV bytes and not complete full-catalogue import.** The CSV dump uses numeric `game_type` refs requiring another join; other metadata joins and complete candidate validation remain pending. 8,433-game existing API-based candidate remains intact, public site still limited to approved seed catalogue. IGDB DocuSign agreement pending, so no setting commercial-approved flag or live provider publication. Next: controlled private CSV format test and missing relation support; wait for actual agreement before release.


## Real nine-table IGDB CSV partner-dump import QA complete — 15 October 2026

User asked to test private importer against IGDB's real partner Data Dump CSVs and complete missing metadata joins. **DONE:** [format probe 38777510750](https://github.com/channel9ch9-source/retronomad/actions/runs/38777510750) passed and [full private nine-dump join 38779044747](https://github.com/channel9ch9-source/retronomad/actions/runs/38779044747) passed after fixes. Actual files total approx 493 MiB; 382,264 game records scanned, 8,722 records attached to launch platforms, 8,235 type-eligible candidates / 278 held review / 133 non-base excluded / 76 version excluded; company role links 17,018; game type/genre/company relation missing counts all **0**. Correct actual PostgreSQL brace arrays, ISO-like dates, type ID zero. Stream-only/temporary full downloads on GitHub runner, no raw data artifacts, and deleted after join. Everything recorded in `IGDB_REAL_CSV_VALIDATION_2026-10-15.md`. Tests green on original run and subsequent fixes.

This proves actual **schema and relationship correctness**, not exact edition, in-stock listings, signed IGDB licence, finished canonical catalogue or equivalence to the previously vetted **8,433-game API-based candidate**. Next: parity and explicit PALScout seed/mapping checks privately, then agree publication path only after actual DocuSign legal agreement arrives and is reviewed. No production catalogue/D1/Cloudflare changes or approval flag changes.


## Latest private IGDB live-data verification and clean thread handoff — 15 October 2026

Owner confirmed green **Private IGDB real CSV relationships**, independently verified [Actions 38781329561](https://github.com/channel9ch9-source/retronomad/actions/runs/38781329561), same tested head `cacda59e3e8c` as last full app validation [38779732242](https://github.com/channel9ch9-source/retronomad/actions/runs/38779732242). All steps successful. The run parsed nine genuine partner CSV dumps and reported 382,264 scanned game records, 8,722 relevant unique game records across PS1/PS2/Dreamcast (platform overlap), initial 8,235 inclusion candidates, 278 REVIEW, 133 non-base exclusions, 76 version exclusions, and **0 missing game-type, genre, company-role or company-name joins**. The artifact `igdb-private-csv-aggregate-check` is aggregate-only; no provider CSV, presigned URLs or artwork committed. The earlier separate full private join [38779044747](https://github.com/channel9ch9-source/retronomad/actions/runs/38779044747) was also successful.

**Current next action:** private count/parity/seed analysis versus existing 8,433 game/platform canonical API-backed candidate before considering any catalogue import or deployment. Those two totals measure different pre-/post-normalization concepts, so avoid presenting them as interchangeable. Review `IGDB_REAL_CSV_VALIDATION_2026-10-15.md` and `NEXT_CHAT_HANDOFF.md`. Agreement/DocuSign **still pending**; no publishing source data or public images, no `IGDB_COMMERCIAL_APPROVED` flag, no D1/Cloudflare catalogue promotion. The three prospective retailer-feed partnership enquiries remain sent and awaiting replies.


## Private CSV/API catalogue parity tooling prepared — 15 October 2026

After confirming full real nine-table CSV relationship validation green on [38781329561](https://github.com/channel9ch9-source/retronomad/actions/runs/38781329561), committed the next **aggregate-only parity comparator** in `shared/igdb-catalogue-parity.js`, its synthetic 100-seed regression suite, and a [manual private CSV/API parity workflow](https://github.com/channel9ch9-source/retronomad/actions/workflows/igdb-private-catalogue-parity.yml). The comparator normalises on platform plus provider game identity and verifies the 100 protected PALScout seed identities, nine explicit mappings, same-title group suppression/holding, type exclusions, aliases, and platform-specific release years. The existing API importer rebuilds the candidate privately on the same temporary runner as the CSV join; both detailed exports are deleted, with only aggregate counters emitted. See `IGDB_CATALOGUE_PARITY_V1.md`.

**Still to do:** run the new workflow once and review its actual verdict. A green nine-table CSV check is *not* parity proof. The historical 8,433 API catalogue count and 8,235 CSV type-eligible game identities are not directly comparable. The IGDB DocuSign legal agreement remains pending, so no full catalogue, artwork or production promotion; leave `IGDB_COMMERCIAL_APPROVED` unset. No site or database deployment is required for this validation code.


## IGDB parity run #1 red; seed baseline fixed — 15 October 2026

[Initial parity #38783788562](https://github.com/channel9ch9-source/retronomad/actions/runs/38783788562) returned REVIEW_REQUIRED. The complete real CSV join and tests succeeded. The comparator erroneously treated historical BASE_ONLY entries as 8,362 changed seeds: the existing `catalogue/base-catalogue.json` was expanded by a 12 October canonical promotion commit, so it is not just the original 100 PALScout seeds. The first API candidate 8,488 comparison is not an apples-to-apples replacement for the historical 8,433-row dry candidate; it was rebuilt using the already-full existing repo file.

Fixed by private regeneration from exactly 100 PALSCOUT_DEEP entries; the original full canonical source is restored on the temporary runner and full row-level API outputs are deleted. Regression fixture covers 8,362 preexisting base records. [Latest fix CI #38784894662](https://github.com/channel9ch9-source/retronomad/actions/runs/38784894662) passed. **Next:** run the updated [private parity workflow](https://github.com/channel9ch9-source/retronomad/actions/workflows/igdb-private-catalogue-parity.yml) once, obtain revised aggregate verdict; don't assume the prior 1 missing provider ID / 5 alias / 4 selected CSV differences will persist. Investigate separately what the 12 October canonical promotion published vs stale documentation and pending IGDB legal rights. This fix made no Cloudflare/D1/public changes.


## Corrected IGDB source parity: remaining differences are genuine review items — 15 October 2026

[Second private parity #38785556076](https://github.com/channel9ch9-source/retronomad/actions/runs/38785556076) returned REVIEW_REQUIRED after the previous seed-baseline bug was fixed. API candidate regenerated from 100 deep seeds is **8,377**, against the historical 8,433 (different snapshot); full nine-CSV join and synthetic checks passed. Preserved seeds 100/100; explicit mappings 9/9; zero changed seed identity, excluded provider ref, title drift or release-year drift. Remaining numeric differences: one API reference missing from CSV, 502 BASE_ONLY API entries with at least one extra CSV alias, 115 CSV selected game/platform pairs missing from API candidate.

Follow-on code adds aggregate-only reason buckets using the existing private dry-import review metadata, plus a privacy-safe live IGDB by-ID recheck **only for unmatched IDs** (no source titles/IDs exported), with synthetic tests. Next: rerun the manual [private parity audit](https://github.com/channel9ch9-source/retronomad/actions/workflows/igdb-private-catalogue-parity.yml) once and examine numeric diagnostics before deciding whether differences are import filtering, intentional seed/title holds, API completeness/pagination, or CSV snapshot drift. Do not claim parity until resolved; no public deployment or IGDB commercial permission change. See `IGDB_CATALOGUE_PARITY_V1.md`.


## IGDB private CSV/API parity — reconcilable holds, no publication approval (15 October 2026)

[Third user-run private parity #38790005402](https://github.com/channel9ch9-source/retronomad/actions/runs/38790005402) remained red under the old literal-equality rule, but provided definitive **categorical** diagnostics. All CSV joins and regressions passed; 100/100 protected seeds, 9/9 explicit mappings, and zero matched-platform title/year/true alias/type exclusion drift. Among the 115 CSV-selected pairs absent from the 8,377-row freshly built API candidate, **114 are deliberately held by existing seed ambiguity logic** and one was not returned in a live API by-ID recheck. A separate API-only Dreamcast record is live but absent from the earlier CSV. Raw per-platform provider counts PS1 3,977 each, PS2 CSV 4,314 versus API 4,313, Dreamcast CSV 740 versus API 741. Two source snapshot mismatches are plausible, but timestamps/deletion history are not established. The formerly reported 502 alias drifts were a comparison artefact and disappear with correct normalized canonical-name handling.

Added `shared/igdb-parity-verdict.js` with negative-tested, evidence-required `RECONCILED_WITH_REVIEW_HOLDS` outcome distinct from exact `PARITY_PASS`. It requires complete private review + by-ID evidence, safe seed/mapping/title/year checks, strict accounting of all held/missing pairs and at most three small snapshot differences in each direction. If any guard fails, leave `REVIEW_REQUIRED` and exit red. In a reconciled outcome, those 114 held candidates **stay excluded** and source snapshot discrepancies stay explicitly flagged for later review. This is private-engineering readiness only, no public catalogue, D1 or artwork promotion, and no `IGDB_COMMERCIAL_APPROVED` authorization. No additional manual full-file rerun is required merely for color; next focus should be legal agreement and the real catalogue publication configuration.


## 15 October 2026 — actual public publication verified by Actions records

> **CRITICAL status correction (15 October 2026):** The full IGDB-backed canonical catalogue was already published on 12 October via [successful promotion run 38300719987](https://github.com/channel9ch9-source/retronomad/actions/runs/38300719987). Dataset `cat-455202e6a4daca830a8b`: **8,462 games** (PS1 3,727 / PS2 4,030 / Dreamcast 705), committed in `fc958b5`, activated in remote D1 and deployed to Cloudflare. [Successful production build/smoke 38585003573](https://github.com/channel9ch9-source/retronomad/actions/runs/38585003573) deployed the same **8,462** on 14 October. Therefore older assertions that only 100 PALScout games are publicly served are **incorrect**. The 100 is the protected PALScout-deep subset. The promotion's `IGDB_COMMERCIAL_APPROVED=true` was observed **on 12 October only**; signed agreement and present flag state remain unverified. See [IGDB_PUBLICATION_AUDIT_2026-10-15.md](IGDB_PUBLICATION_AUDIT_2026-10-15.md). **No further public promotion or rollback without licensing assessment and explicit authorisation.**

**Owner decision (15 October):** preserve the already-published 8,462-game catalogue under IGDB's written go-ahead to proceed integrating its API/data while legal prepares the DocuSign agreement. Do not perform a 100-game rollback or adjust the existing approval flag. Await the DocuSign terms for review, keep existing review holds, and continue private testing. Older provisional rollback suggestions are superseded.


## 15 October 2026 — Third real US Marketplace offer verified + explicit Search refresh control

Owner manually confirmed **one live PriceCharting REVIEW candidate** in GrailRaven Search for **Suikoden II (PS1, US)** after pressing Enter, and then **one live candidate for Illbleed (Dreamcast, US)**. Together with Tomba! (PS1, US) earlier, this establishes successful public listing search on three individual titles across PS1/Dreamcast. This is not an exhaustive coverage metric; physical release, seller condition and shipping remain unverified.

**Root cause of earlier UX confusion:** Changing `regionUs` on the existing selected game did not rerun `runSearch()`; the page kept showing a stale `PALScout evidence ready` panel and `Live listings not connected yet` until pressing Enter. No backend or PriceCharting provider failure.

**Source-only upgrade prepared, not production-deployed:** [commit eb802202](https://github.com/channel9ch9-source/retronomad/commit/eb80220276157f770683e95eff9173f5493c32e6) exposes existing `#searchBtn` as an obvious `Search listings` action and adds a dirty-result invalidation mechanism for changes to platform, region, filters, English-only toggle and Reset. Old offers and selection are cleared, the page explicitly instructs clicking Search listings / pressing Enter, and in-flight US requests are aborted when criteria change or the user starts typing. No provider requests are made automatically when a filter changes; repeat clicks while one search is running are disabled. [Synthetic and contract tests commit e12240a](https://github.com/channel9ch9-source/retronomad/commit/e12240a6354b7b3090055a4ea3da64721937ef5b) and [main CI 38813619040](https://github.com/channel9ch9-source/retronomad/actions/runs/38813619040) green.

**Next step:** Request the owner to run the usual manual [Deploy app to Cloudflare](https://github.com/channel9ch9-source/retronomad/actions/workflows/deploy-cloudflare.yml) on main, then verify: choose US, search Suikoden II PS1, switch UK or platform, confirm stale offer disappears and explicit refresh message appears, then click Search listings (US again) to fetch real offers; allow 30-second global query cooldown. No change to IGDB's 8,462-game published catalogue, D1 active dataset or approval flag is intended. IGDB DocuSign and three retailer partner replies still pending.


## 16 October 2026 — private authorised retailer feed intake READY, awaiting actual partner sample

**COMPLETED (repo source only, not deployed):** Private/offline CSV+JSON partner-inventory intake tool with fixed 20-target scorecard. Code: `shared/retailer-feed-benchmark.js`, CLI `scripts/retailer-feed-benchmark.mjs` (`npm run retailer:benchmark:private -- --feed=... --mapping=... --rights=... --out=...`), synthetic regression suite `tests/retailer-feed-benchmark.test.mjs`; runbook: [RETAILER_FEED_INTAKE_V1.md](RETAILER_FEED_INTAKE_V1.md). User authorized **engineering preparation**, not an unlicensed import, launch or subscription.

Safeguards: must supply actual human-confirmed permission record (source data access, private benchmarking, agreement reference, expiration and exact link-domain allowlist) **before reading** any local partner CSV/JSON rows; schema mappings are explicit and validated, malformed CSV rejected, secure offer URLs/fresh available stock/7-day updates required, IDs deduplicated. Fixed GR01–GR20 UK/US alias, edition, CIB, loose, reproduction and country traps. Every plausible listing stays **REVIEW** and each false variant **FILTERED**; **0 MATCH** without per-copy proof. Aggregate-only 20-query JSON omits seller details, listing IDs, raw rows, prices, URLs, permission evidence and secrets. Private local sample and report directories gitignored. Offline module explicitly removed from `dist/public/shared` with a regression test. No Cloudflare, D1, IGDB, live pricing, partner access or retailer outreach changes.

**BLOCKED BY EXTERNAL REPLIES:** No Chillout Games, eStarland or RetroFix retailer feed licence/sample confirmed. Do not invent rights, copy site listings, auto-enable public inventory, rerun full IGDB dump for this task, or pay for more providers. On a relevant retailer response, first review their *actual* terms and sample schema. Then configure private allowed domains/column map and run tool against a **written-permissioned** small sample, comparing additive in-stock correct-copy candidates and economics. If response has no download rights, negotiate terms or stop; no scraping fallback.


## 16 October 2026 — offline retailer feed E2E dry run green; waiting on actual partners

Owner confirmed **no replies yet** from Chillout Games, eStarland or RetroFix, and prefers to wait until next week rather than chase them immediately. No rights or sample feed has been received. Avoid writing or using a scraper or pretending inventory exists.

Prepared and executed an end-to-end **fully synthetic** local CSV/JSON dry run via `tests/retailer-feed-cli-e2e.test.mjs` (real `scripts/retailer-feed-benchmark.mjs`, mocked stock/manifest, temp files); successfully checked GR01–GR20 candidate counts, wrong markets/reissues/loose, sold-out, stale, duplicate, unapproved domains, strong review-first rules, redacted reports/console, no report overwrite, and no public payload. Added optional `--synthetic-fixture=true` marker to report `fixture:true`; it does **not** bypass rights gates. All actual partner records continue to require written authorisation, exact host allowlist, mapped actual columns and expiring rights. Documented in `RETAILER_FEED_INTAKE_V1.md`. [Green CI run 38945239126](https://github.com/channel9ch9-source/retronomad/actions/runs/38945239126); early test failure due to miscounting two deliberately excluded Silent Hill variants was corrected and then passed.

**Status: private feed tool technically ready for authorised sample, blocked on incoming replies.** No deployment; the full 8,462 public IGDB catalogue and PriceCharting REVIEW service remain unchanged. Next step when someone replies: review actual licence/caching/affiliate/photo/feed permissions, then run a small private sample and evaluate incremental 20-intent stock coverage. In absence of replies, consider a *single courteous follow-up after an appropriate interval*, not an immediate repeat message.


## 19 October 2026 — US Marketplace candidate → Listing Checker handoff (draft PR #1)

**Development change prepared, NOT deployed:** [PR #1](https://github.com/channel9ch9-source/retronomad/pull/1), branch `feature/offer-review-handoff-20261019`. Add `Check this copy in Listing Checker` to real public US PriceCharting offer cards. On a deliberate same-tab click, transfer only seller-supplied title/description, original approved offer URL and requested game/platform through expiring (10-minute), consume-once browser session storage. Prefill the Listing Checker and present an explicit manual release/edition/contents/condition/delivery evidence checklist. The existing original-offer link remains. No seller data in query strings, account records, telemetry or Cloudflare request bodies.

**Accuracy gate:** US offers continue to be **REVIEW** candidates. The existing Listing Checker PALScout verdict is UK/PAL-focused; the handoff explicitly warns that a non-UK verdict is not an assessment of whether an offer meets a US target. No completeness, barcode, region, shipping, price or MATCH state is inferred from a seller title or checklist. USD asking price is **not** copied into GBP reference fields. No additional provider/API call or public listing permission implied.

**Testing:** `tests/offer-review-handoff.test.mjs` covers allowed offer URLs, unsupported platform, expiry, one-time transfer, prefilled seller claims, explicit non-certification, and page wiring. Non-deploying PR CI [run #39293302153](https://github.com/channel9ch9-source/retronomad/actions/runs/39293302153) passed. **Merged into main** via [PR #1](https://github.com/channel9ch9-source/retronomad/pull/1) as commit [`7478d30`](https://github.com/channel9ch9-source/retronomad/commit/7478d30ea68f7c9c04aff9b72ada549060313230), after [green PR validation #39293544912](https://github.com/channel9ch9-source/retronomad/actions/runs/39293544912). **Manual Cloudflare deployment and live-browser QA remain outstanding**; code merge is not deployment. Existing 8,462 IGDB catalogue, PriceCharting source, D1/Cloudflare settings, commercial flags and Saved Hunts are unchanged.

**Business-development note:** Owner intends to open GrailRaven Instagram/X accounts and may make **one courteous request to an official eBay social account to route their rejected legitimate Developer Program application to a human reviewer**. This is a contact-channel experiment, not a new account application, bypass, representation that access was granted, or reason to pause independent provider work. No social handles/contact actions confirmed in this record.


## 19 October 2026 — Search → Listing Checker handoff live-browser verification COMPLETE

**Owner-confirmed production outcome:** The owner reports the normal Cloudflare deployment was green and supplied a screenshot of the live `/analyze` page after clicking **Check this copy in Listing Checker** from a genuine **Suikoden II / PS1 US PriceCharting** Search result. The screenshot visibly confirms that the **US Marketplace offer · REVIEW only** panel renders, the selected seller title/platform and seller description are transferred, the original permitted offer URL/link appears, and all **four manual verification checkboxes** are shown. This satisfies the v1 Search → Listing Checker handoff's live-UI acceptance check. Deployment-run ID was not recorded in this exchange; do not imply an independently inspected run or downstream classification/notification validation.

**Price-field clarification:** Visible `49.99` and `3.49` in the screenshot are existing HTML **placeholders** in the GBP item-price/postage inputs, not actual transferred USD pricing; `listing-handoff.js` deliberately blanks both input values. They are not validated landed prices. US listings remain **REVIEW**, and the underlying Listing Checker classification stays UK/PAL-focused, so a UK/PAL verdict must not be presented as a US exact-release certification.

**Social accounts / outreach (owner-reported):** Instagram and X GrailRaven profiles were established with consistent handle **@grailravengames**. Owner sent one private Instagram message to an eBay account asking for referral to a human Developer Program contact after the existing rejection. **No response, approval or new marketplace licence confirmed.** Do not reapply through misleading accounts or bypass eBay developer eligibility rules; await a response and continue authorised independent inventory work.

**Next commercial priority:** Partner feed replies from Chillout Games, eStarland and RetroFix (initial enquiries 14 October) remain the inventory bottleneck, not this completed handoff. Existing private rights-gated CSV/JSON intake and synthetic E2E benchmark are ready; do not rebuild. On an actual written-permissioned partner reply, assess terms, sample, region/edition/condition/stock freshness and 20-intent incremental useful coverage before production integration. Preserve 8,462-game IGDB catalogue, public US REVIEW gating and existing infrastructure; no new deployment or paid provider is implied by this note.


## 22 October 2026 — IGDB commercial DocuSign addendum received (not yet signed)

**Owner-reported evidence:** IGDB sent a DocuSign link to a two-page **IGDB API/Data Commercial Usage Addendum** for the GrailRaven product, and the owner shared a low-resolution screenshot for initial review. **Receipt is confirmed; signature/execution is NOT confirmed. Do not mark the contract signed or activate permissions not already approved.** Do not commit the actual signed agreement, personal contracting name/email, DocuSign envelope ID, ClientID or confidential material to this public repository.

**Provisional, not legal advice:** The pictured addendum expressly identifies GrailRaven's end-user product as permitted purpose and allows commercial use subject to the addendum and underlying Twitch Developer Services Agreement; excludes independent monetisation of IGDB Services. Fees under addendum: none. Initial one-year term with automatic annual renewals unless 30-day non-renewal notice; either party may end addendum on 30 days' notice. Section 5 purports to preserve certain previously collected data-use rights while the *underlying Twitch Developer Services Agreement remains in effect*, not unconditional perpetual rights. Read complete official PDF and incorporated Twitch agreement before execution; verify legal customer/signatory and scope.

**Crucial attribution and brand checks:** On the screenshot, **Attribution** and **Inclusion in Data Partner List** are checked; **Data** contribution option is unchecked. Contract requires mutually agreed reasonable static user-facing credit to IGDB (example mentions “Games metadata is powered by IGDB.com” with link) and authorises relevant brand usage to list GrailRaven as partner. In a spot-check of `index.html`, `search.html`, `catalogue.html`, `analyze.html` and `about.html`, the string “IGDB” did **not** appear; a real production attribution audit is required, and a visible footer or catalogue credit should be added/agreed with IGDB if absent. No site changes were made as part of this documentation note.

**GrailRaven Intelligence boundary:** This is permission for the named end-user product, **not proof of rights to sublicense IGDB records or resell IGDB-backed information to third-party retailer/AI clients**. Reusable provider-independent release verification remains architecturally appropriate; audit upstream field-level provenance/licences and seek separate written authorisation for any downstream B2B distribution. Preserve the published 8,462-game catalogue pursuant to prior owner decision; document future executed agreement status and compliance separately after confirmation.


## 23 October 2026 — IGDB legal team declines revisions and interpretation

**Owner-shared response from IGDB representative Christian:** IGDB/Twitch cannot amend its **standard commercial agreements** or provide a legal interpretation of the contractual indemnification wording. Christian acknowledges the Twitch Developer Services Agreement covers a broader set of Twitch services than the comparatively limited IGDB API use case. IGDB remains willing to proceed, but explicitly says the owner may decline the DocuSign request if they choose not to accept the standard terms. **No liability cap, contractual carve-out, indemnity waiver or formal risk estimate was offered.** The reply is not an assessment that GrailRaven itself violates the agreement or is safe from claims.

**State:** Owner has not confirmed signing or declining the DocuSign addendum; keep status **awaiting owner decision, NOT executed**. Do not mark executed, request another application or make live/public licensing changes automatically.

**Important existing-use dependency:** The 8,462-game public catalogue contains IGDB-backed metadata under earlier written go-ahead to proceed while final terms were prepared. The ordinary Twitch Developer Services Agreement says using Program Materials can bind a developer even before signing a separate addendum. Christian's “decline DocuSign and no further action needed” refers to the DocuSign signing process; **do not construe it as a written continuing licence to run a public commercial IGDB-backed catalogue indefinitely after declining**, nor as a release of obligations arising from existing use. If the owner decides to decline, review whether to pause further ingestion / remove or replace exposed IGDB-backed material, obtain unambiguous scope clarification if necessary and protect the owner's written keep-published preference through an explicitly agreed plan. Do not unilaterally roll back or modify D1/Cloudflare.

**Decision considerations:** The addendum's named GrailRaven end-user purpose, zero fee and attribution remain useful. Broad, not evidently capped individual indemnification remains a financial-risk tradeoff; no evidence of imminent claim or reliable probability exists. Comply with [IGDB_CONTRACT_COMPLIANCE_GUARDRAILS.md](IGDB_CONTRACT_COMPLIANCE_GUARDRAILS.md). If affordability precludes paying counsel, free small-business contract clinics may offer a short assessment; availability must be checked, and no clinic replaces a signed contractual cap.

**No change to live site, account configuration, rights-gates or deployments from this documentation update.**
