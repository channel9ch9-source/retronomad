# Current direction after PR #87

**Public testing is on hold.** Keep GrailRaven as the working name. The owner wants a distinct replacement because of similarity to GrailHound, followed by a full desktop and mobile redesign before outside testing. Shortlist and check names with the owner before changing any domain or brand.

1. Use Wikidata for independent game identity and authorised eBay UK inventory for private search work. IGDB is unavailable for this route. Keep incumbent data isolated from the independent candidate and preserve Saved Hunts during migration planning.
2. Validate title resolution across the actual candidate, including aliases, collisions, missing games and mismatched platform IDs. Separately measure eBay retrieval and classification using the [private comparison protocol](PSXPAL_PRIVATE_PILOT_QA.md#search-readiness-before-public-testing). Prioritise missed eligible copies and misleading results over raw match counts.
3. Demonstrate reliable search, comparison, saved hunts and alerts within marketplace permissions and capacity. Complete the rename and redesign. Obtain explicit owner approval for any deployment or public test.

## Previous priorities — 8 December 2026

**11 December 2026** — See the [latest handoff](CURRENT_HANDOFF_2026-12-06.md). Prioritise collector search coverage and trustworthy copy evidence, then a consolidated owner-only retest after approval. Use the [per-query comparison](PSXPAL_PRIVATE_PILOT_QA.md) to identify which requests add useful copies. Assess provider capacity, notification delivery and desktop/mobile usability before public testing. Use only permitted images for photo work.

**Functionality and marketplace API readiness first; branding and appearance second; controlled public testing last.** GrailRaven remains the working name. Do not purchase a domain, rename, or start cosmetic redesign ahead of the functional/API readiness review. No public launch or new spending without explicit owner approval.

1. Complete real automatic notification testing, delivered-price handling and evidence/matching reliability. Owner-only trial retains separate consent, expiry, one query per hourly tick and one email per account per rolling day. Proposed local owner monitoring cap 100 rather than five; shared/public limits unchanged.
2. In parallel, investigate eBay Feed access, UK video-game inventory coverage, actual fields and latency, licensing/retention obligations, and higher Browse quota eligibility. Compare hybrid feed/Browse architecture against Browse-only measured workload. Implement budget protection, fair scheduling, request sharing, permitted caching and clear fallback when live quota is unavailable. No assumption of Feed entitlement, commercial approval or data rights. Run realistic multi-user workload and accuracy benchmarks before unrestricted public access.
3. Once functionality and API readiness are demonstrated, choose distinctive replacement brand, check name/domain/trademark conflicts, and improve PC/mobile experience and artwork. Preserve catalogue, accounts, database and matcher through any rename.
4. Only after provider rights and functional, scalability and appearance gates are satisfied, invite controlled collector beta and measure accuracy, reliability and willingness to pay.

## Search quality engineering — 9 December 2026

**Owner feedback — 10 December:** Completeness label “Disc only” is misleading: currently maps to minimum `loose-ok` and accepts boxed/CIB copies. Rename existing minimum-acceptance options explicitly (e.g. “Any usable copy — loose disc or better”, “Box + disc — manual optional”, “Complete in box”). Preserve existing saved-hunt semantics; exact loose-only/boxed-only/sealed preferences require distinct model, evidence and migration decisions, not a silent change. Prioritize search reliability first.

Owner requires useful discovery of all available copies satisfying a selected game's filters, across the entire catalogue, not individual title-specific regex fixes. Aim for maximum measurable recall without claiming exhaustive marketplace coverage or independent physical-copy verification. Current first-page query and incomplete evidence cause separate retrieval and classification limitations. Prioritize this before further hourly alert trials, without changing the existing private pilot's expiry or consent. 

- Build a source-neutral query planner using independently sourced canonical titles, aliases, numeral variants, punctuation and console synonyms; bounded alternate searches, deduplicated IDs, supported category/aspect and GTIN lookup where appropriate. Avoid forcing optional edition/packaging words into discovery queries. Measure incremental recall per request; cover auctions separately where supported; obey shared quota and permission boundaries. 
- Distinguish retrieval, identity and attribute evidence. Treat each requested property as supported, contradicted or unknown, with provenance and conflict checks. Unknowns should remain visible as review candidates, not be silently excluded; unrequested attributes should not block likely tier. Preserve hard filters for explicit contradictions, wrong game/console, incomplete required disc sets and excluded merchandise. Never present a possible copy as independently verified.
- Establish reproducible search-quality benchmark using independently authored test examples and licensed reference data, representative common/rare/ambiguous games across PS1, PS2 and Dreamcast, multilingual and typo cases, missing metadata, conflicting variants, bundles, reproduction/missing disc cases. Report retrieval recall separately from likely-match precision/recall, review rate, latency and requests. Live owner QA only within approved use, no eBay-derived training data, corpus or persisted listing records without permission. No universal 100% coverage claim; hidden/incorrect/unavailable metadata cannot establish exact release.
- Use structured evidence, bounded detail retrieval, known release identifiers and eventually permitted photo OCR/barcode extraction as complementary layers. Existing local Listing Checker OCR is a prototype, not automatic marketplace image recognition. Do not use eBay content to train models or construct synthetic datasets; obtain written clarification for live automated photo analysis, external AI inference and permitted storage. No paid service without owner approval.
- Pursue approved Feed API inventory discovery plus selective Browse verification to scale coverage. API limits, feed latency and rights remain unresolved. Use shared discovery results for compatible Saved Hunts and alert only after required evidence supports candidate; do not broaden preferences silently to force an email.
- First implementation task: offline query-planning and source-neutral evidence benchmark, then bounded owner-only comparative retrieval and matching QA. Do not deploy for every single spelling correction. Existing PR #28 shorthand correction validated and merged c153d5b6853006e1d49477ccb3b831a72a565ec0, not deployed. Latest live Big Box detail screenshot still language unknown; no proof description contains usable English evidence. Automatic email not yet demonstrated. No further owner action required to prepare offline work.

Current evidence and handoff: [CURRENT_HANDOFF_2026-12-06.md](CURRENT_HANDOFF_2026-12-06.md). Historical roadmap follows; conflicts defer to current handoff and this decision.

---

# Current continuation — 29 September 2026

> **Current status — 6 December 2026:** Start with [CURRENT_HANDOFF_2026-12-06.md](CURRENT_HANDOFF_2026-12-06.md). It supersedes stale provider, catalogue, artwork and roadmap statements below. Live catalogue 8,462; eBay developer and technical Browse access established, private browser search works; independent Wikidata candidate 5,964 with 59/60 selected searches found; PRs #11, #14 and #15 draft/unmerged. Monitoring/email foundations are simulated, not active. RAWG reply pending. Continue safe development steps without repeated permission requests; no public launch, new spending or catalogue replacement without reviewed release decision.


> **Owner decision — 15 October 2026 (supersedes rollback suggestion):** Keep GrailRaven's expanded **8,462-game catalogue published**. The owner confirms that IGDB's latest written email gave a go-ahead to proceed with the API and data offering while the DocuSign partnership agreement is prepared. This is the basis for continuing as currently deployed; the **formal signed agreement remains outstanding** and must be reviewed when delivered. **Do not initiate a 100-game rollback, disable the existing catalogue, change `IGDB_COMMERCIAL_APPROVED`, redeploy Cloudflare, change D1, or contact IGDB again solely over this audit.** The audit's historical evidence stays valid; its earlier recommendation to roll back pending signature has been declined. Preserve current expanded catalogue and continue ordinary private QA and partnership follow-up.

> **CRITICAL status correction (15 October 2026):** The full IGDB-backed canonical catalogue was already published on 12 October via [successful promotion run 38300719987](https://github.com/channel9ch9-source/retronomad/actions/runs/38300719987). Dataset `cat-455202e6a4daca830a8b`: **8,462 games** (PS1 3,727 / PS2 4,030 / Dreamcast 705), committed in `fc958b5`, activated in remote D1 and deployed to Cloudflare. [Successful production build/smoke 38585003573](https://github.com/channel9ch9-source/retronomad/actions/runs/38585003573) deployed the same **8,462** on 14 October. Therefore older assertions that only 100 PALScout games are publicly served are **incorrect**. The 100 is the protected PALScout-deep subset. The promotion's `IGDB_COMMERCIAL_APPROVED=true` was observed **on 12 October only**; signed agreement and present flag state remain unverified. See [IGDB_PUBLICATION_AUDIT_2026-10-15.md](IGDB_PUBLICATION_AUDIT_2026-10-15.md). **No further public promotion or rollback without licensing assessment and explicit authorisation.**

PriceCharting's 28 September approval supersedes the older roadmap entries that describe commercial permission as pending.

Completed in this continuation:
- [x] Record PriceCharting's approved RetroNomad launch arrangement in `PRICECHARTING_APPROVAL.md`
- [x] Confirm the documented PAL console namespaces for launch platforms
- [x] Build `backend/pricecharting-provider.js` without a real subscription token
- [x] Keep PriceCharting as an evidence provider; PALScout/shared matcher remain release authorities
- [x] Add strict PAL-console and exact title-family candidate filtering
- [x] Add `/api/product` UPC/EAN enrichment and `/api/offers` Marketplace normalization
- [x] Preserve USD offer price without inventing postage, delivered total or delivered GBP
- [x] Add provider throttling and short-lived cache behavior for documented API constraints
- [x] Add PriceCharting attribution metadata to normalized provider output
- [x] Add fixture regression suite; initial result 6/6 passed
- [x] Document the scaffold in `PRICECHARTING_PROVIDER_V1.md`
- [x] Update `PRICING_V1.md` to reflect approval and the new scaffold

Still required before real/public PriceCharting use:
- [x] Add visible PriceCharting attribution/linkback contract to PriceCharting result UI
- [x] Adapt/build the 100-title PriceCharting pricing coverage harness
- [x] Build a separate 100-title PriceCharting Marketplace offer-coverage harness
- [x] Add offline 100-game fixture validation for both PriceCharting benchmark modes
- [x] Add safe GitHub Actions harness-validation workflow
- [x] Add hard-gated real-token PriceCharting benchmark workflow
- [x] Pass safe offline PriceCharting harness validation (run 37667009943; 35/35 tests; 100 pricing + 100 offers)
- [ ] Only when ready for real validation, purchase the approved Legendary subscription
- [ ] Store `PRICECHARTING_TOKEN` only as a Cloudflare Worker secret
- [ ] Run the 100-title UK/PAL pricing benchmark
- [ ] Run the 100-title Marketplace offer benchmark
- [ ] Audit exact identifier/product-ID matches, PAL safety, completeness mapping and UK usefulness
- [ ] Decide from measured results whether to wire PriceCharting into the public Deal Finder and scheduled Saved Hunt monitor
- [ ] Keep eBay independent; do not assume PriceCharting Marketplace replaces eBay without coverage evidence

Immediate engineering action after this handoff:
**Verify the offline PriceCharting harness workflow. Keep the live Worker marketplace provider disabled. Purchase Legendary only when ready to run the real 100-title pricing + offer benchmarks.**

---

# Search-first product direction

## Phase 1 — Deal Finder + Wishlist alerts
- [x] Confirm RetroNomad as the primary search destination for buyers
- [x] Reframe manual listing checker as a secondary utility
- [x] Define PALScout as the UK/European classification engine under search results
- [x] Add public search.html Phase 1 shell using the 100-game launch catalogue
- [x] Add browser-local saved-target prototype without claiming active alerts
- [x] Replace bare saved targets with versioned Saved Hunts model
- [x] Add wishlist.html management UI
- [x] Add legacy saved-target migration, duplicate prevention and JSON export
- [x] Add pause/archive/delete and future-alert preference state
- [x] Add foreground last-checked + match-history support
- [x] Reopen Saved Hunts directly in the Deal Finder search form
- [x] Add marketplace-source.js provider registry and normalised listing schema
- [x] Add reusable palscout-classifier.js for marketplace candidates
- [x] Preserve item specifics, condition, identifiers and language signals in normalised marketplace rows
- [x] Add search-pipeline.js: provider -> PALScout -> matcher -> ranked results
- [x] Run synthetic end-to-end pipeline QA with MATCH / REVIEW / FILTERED outcomes
- [x] Add strict Match / Review / Filtered search matcher
- [x] Regression-test representative UK PAL, shared PAL, NTSC, edition, completeness, price and ambiguity cases
- [x] Document the search/result contract in MARKETPLACE_V1.md
- [x] Design the search form, launch filters and search-results card
- [x] Define the listing-normalisation / marketplace-source abstraction
- [ ] Keep eBay integration disabled until legitimate developer access is available
- [ ] Connect a trusted release-safe pricing source after classification
- [x] Build Saved Hunts / wishlist foundation in the browser
- [x] Add provider-neutral scheduled monitor core
- [x] Add D1/SQLite persistence schema for server-side hunts, matches, monitor runs and notification queue
- [x] Add Cloudflare Worker-style scheduler scaffold with health/admin-test endpoints
- [x] Regression-test new-match deduplication, paused hunts and alert-request rules
- [x] Build passwordless account/session implementation
- [x] Build authenticated browser-to-backend Saved Hunt sync
- [x] Add deletion tombstones so multi-device sync cannot resurrect removed hunts
- [x] Add Account UI + wishlist sync controls + search save/sync hook
- [x] Add same-origin Cloudflare Worker + Static Assets deployment build
- [x] Add automated D1 create/resolve + migration tooling
- [x] Add manual GitHub Actions scaffold deployment workflow
- [x] Keep GitHub Pages runtime local-only while Cloudflare build enables account sync
- [x] Add Cloudflare API token + account ID as GitHub Actions secrets
- [x] Run first Cloudflare scaffold deployment
- [x] Smoke-test workers.dev static site, /health, D1 binding and account endpoints
- [x] Deploy mobile navigation fix to Cloudflare
- [x] Implement Resend auth-email delivery in Worker
- [x] Create Resend sending-only API key and add GitHub secret `RESEND_API_KEY`
- [x] Redeploy and confirm /health reports Resend configured
- [x] Complete first passwordless sign-in + Saved Hunt sync smoke test
- [x] Deploy cross-device auto-sync and email-threading fixes
- [x] Re-test cloud Saved Hunt appearing on phone and repeated sign-in email rendering
- [x] Verify Saved Hunt deletion/tombstone propagation across devices
- [x] Before public account launch, verify a GrailRaven-owned sending domain and add stronger abuse protection
- [ ] Later move from workers.dev to a production/custom domain when appropriate
- [ ] Configure transactional sign-in email delivery + abuse/rate controls
- [ ] Update privacy/account-data policy before enabling public accounts
- [x] Add server-compatible PALScout + matcher execution
- [x] Extract shared PALScout + matcher cores used by Deal Finder and backend monitor
- [x] Add backend/search-engine.js to classify and rank normalised provider candidates
- [x] Parity-test all 217 shared release-evidence rows against browser evidence
- [x] Regression-test shared browser/server rules with representative MATCH / REVIEW / FILTERED cases
- [ ] Later: migrate rich analyze.html Phase 2 logic onto shared core without losing photo/OCR evidence
- [ ] Connect an authorised live marketplace inventory adapter
- [ ] Enable autonomous scheduled monitoring only after auth + live inventory are configured
- [ ] Add real notification delivery after user identity/contact verification exists

## Phase 2 — "Should I buy this?"
- [x] Core listing classifier prototype exists
- [x] PALScout compatibility verdict exists
- [ ] Rework analyser UX as a secondary decision-support tool
- [ ] Add trusted exact-release pricing comparison

## Phase 3 — Photo / Lot Analyzer
- [ ] Batch photo ingestion
- [ ] Multi-game identification
- [ ] Per-item release / completeness / value estimation
- [ ] Highlight items worth closer inspection

## Phase 4 — Expansion
- [ ] More authorised marketplaces
- [ ] NTSC-U / US regional intelligence
- [ ] NTSC-J / Japan regional intelligence
- [ ] Advanced collector features


# RetroNomad Roadmap

Last updated: 29 September 2026

This file tracks completed work, the active milestone, blockers and the order of future development.

## Product objective

Build RetroNomad into a trustworthy physical-game discovery assistant that can:

1. identify the exact physical release
2. determine whether the listing is comparison-ready
3. attach an appropriate reference price only after identity is safe
4. eventually discover authorised marketplace listings
5. let users track wanted releases and target prices

The order matters. Discovery and alerts are not useful if release identity is unreliable.

---

# Completed foundation

## Brand and public site
- [x] RetroNomad selected as parent brand
- [x] PALScout selected as UK/PAL regional intelligence layer
- [x] tagline established: "Find the right copy. Wherever it was released."
- [x] public GitHub Pages site
- [x] public analyser

## Launch reference data
- [x] 100-game launch scope
- [x] PS1: 40
- [x] PS2: 40
- [x] Dreamcast: 20
- [x] identifier-level release evidence
- [x] market-aware UK/PAL buckets
- [x] important country/shared-release exceptions documented

## Listing analyser
- [x] title + description input
- [x] generic URL ingestion where possible
- [x] eBay item-ID/title fallback
- [x] platform inference
- [x] completeness inference
- [x] edition detection
- [x] serial/barcode extraction
- [x] photo upload
- [x] local OCR
- [x] gallery component confirmation
- [x] condition flags
- [x] foreign-region veto
- [x] bundle handling
- [x] demo/promo separation
- [x] Comparison-ready / Review / Separate statuses

## Classifier benchmark
- [x] real/current-or-recent 50-listing benchmark
- [x] critical false-READY failure identified
- [x] classifier hardening
- [x] fixed benchmark full-detail rerun: 50/50 status matches
- [x] zero false-READY cases on that benchmark
- [x] limitation documented: not universal accuracy

## Pricing v1 manual layer
- [x] manual source-backed references
- [x] exact comparison keys
- [x] local persistence
- [x] pricing gate
- [x] descriptive comparison language
- [x] pricing schema

## Pricing v1 automatic beta
- [x] RetroTechCollector selected as first pilot provider
- [x] browser BYOK connector
- [x] sessionStorage-only key handling
- [x] catalogue search
- [x] PAL/platform filtering
- [x] supported condition-bucket mapping
- [x] USD→GBP conversion
- [x] weak/ambiguous provider match rejection
- [x] conflicting UPC/title rejection
- [x] serverless production proxy template
- [x] 100-title pricing coverage runner

## Durable project handoff
- [x] PROJECT_STATE.md
- [x] PRICING_V1.md
- [x] DECISIONS.md
- [x] ROADMAP.md

---

# Completed milestone — RetroTechCollector Pricing v1 provider validation

## Goal
Determine whether RetroTechCollector is sufficiently complete and reliable for RetroNomad's initial 100-title PAL launch scope.

## Step 1 — test API access
The real-key pilot was completed without exposing or committing the key.

## Step 2 — coverage lab
Open:
`pricing-coverage.html`

- [x] Connect the developer key
- [x] Run the first 100-title pass
- [x] Reach 100/100 attempted titles
- [x] Export and inspect the first JSON report
- [x] Identify that the original harness collapsed every result into NO_PAL_MATCH after filtering
- [x] Add diagnostic v2 with raw candidate capture and separate platform/region mismatch states
- [x] Rerun all 100 titles with diagnostic v2
- [x] Export and inspect the diagnostic-v2 JSON report
- [x] Confirm provider platform-label mismatch and nullable region behaviour
- [x] Confirm UPC catalogue coverage is extremely sparse in this test
- [x] Add diagnostic v3 using the provider price endpoint first
- [x] Run all 100 titles with diagnostic v3
- [x] Export and inspect the diagnostic-v3 JSON report
- [x] Decide provider fit: RetroTechCollector is limited to exact-identifier supplemental use, not the primary UK/PAL source
- [x] Harden analyser and worker so failed exact PAL barcode lookups cannot fall back to another region's title price

## Step 3 — audit results
Final v3 outcome:
- [x] 1 safe exact UPC/EAN price match
- [x] 33 strong title/platform matches rejected because region was unknown
- [x] 62 no usable provider matches
- [x] 4 weak matches
- [x] no explicitly PAL title-price matches
- [x] provider limitation documented rather than hidden

Rules:
- do not force 100% coverage by weakening ambiguity thresholds
- do not guess missing UPCs
- do not relabel foreign editions to improve coverage
- preserve review states where evidence is genuinely ambiguous

## Step 4 — close provider pilot
- [x] fix evidence-supported platform mapping defects
- [x] document provider gaps
- [x] record final launch-scope coverage statistics in PROJECT_STATE.md
- [x] preserve strict ambiguity/region rules instead of forcing coverage

---

# Product clarity work

- [x] Add a dedicated PALScout compatibility verdict to the analyser
- [x] Separate PAL hardware compatibility from UK-market/country classification
- [x] Keep NTSC-U/NTSC-J, PAL territory, language/package and collector-market signals distinct
- [x] Redesign homepage messaging/layout around the simple customer journey: check compatibility → identify exact release → check completeness → compare value
- [ ] Add concise examples showing UK/EU, US and Japanese release use cases

# PALScout compatibility QA

- [x] Add PAL/NTSC compatibility verdict
- [x] Test UK exact PAL, continental PAL, NTSC-U, NTSC-J and unknown-region cases
- [x] Fix PAL+NTSC conflict handling so mixed evidence becomes review
- [x] Fix common negated wording such as "UK PAL - not NTSC-US"
- [x] Use PlayStation serial prefixes as region evidence without treating PAL-Europe as UK-specific
- [x] Run serial-prefix regression cases for SLES/SCES, SLUS/SCUS and Japan/Asia-family prefixes
- [x] Restore listing URL ingestion helpers that had been dropped from the current analyser
- [x] Smoke-test eBay URL item-ID/title parsing and Vinted source detection
- [x] Browser smoke-test exposed a hanging direct eBay metadata request
- [x] Add a 6-second timeout + graceful fallback to listing URL import
- [x] Re-test exposed a post-fetch UI hang on the eBay path
- [x] Replace eBay direct browser fetch with immediate URL-only fallback
- [x] Re-test the public analyser with a real eBay link: immediate recognition worked and item ID was recovered; title remains unavailable when the URL itself contains no usable title slug

# Active milestone — PriceCharting release-safe pricing + Marketplace validation

## Commercial route
- [x] Confirm public PAL product catalogue exists with dedicated PAL platform namespaces and PAL EAN/GTIN records
- [x] Confirm standard API/CSV terms are internal-use only without commercial approval
- [x] Identify PriceCharting's official commercial-permission route
- [x] Draft and send the RetroNomad commercial-data enquiry (23 Sep 2026)
- [x] Obtain explicit approval for the described public pricing use and Marketplace-offer display/linking (recorded 28 Sep 2026)
- [x] Record approved launch arrangement and attribution requirement in `PRICECHARTING_APPROVAL.md`
- [x] Build the server-side provider scaffold without purchasing a subscription/token
- [x] Add fixture QA and provider implementation handoff
- [ ] Add visible attribution/linkback UI
- [ ] Purchase Legendary only when ready for real validation
- [ ] Store the token only as a server-side Cloudflare secret

## Provider acceptance test
PriceCharting must still:
- distinguish PAL from NTSC-U/NTSC-J in real results
- support enough of the 100-title launch set to be useful
- expose exact identifiers or release-specific product IDs often enough to be safe
- preserve the approved public-app/licensing path and attribution terms
- survive the 100-title coverage benchmark before production use

## Pricing benchmark
- [ ] adapt the existing coverage lab to PriceCharting's contract
- [ ] attempt all 100 launch titles
- [ ] prefer exact UPC/EAN/product-ID evidence
- [ ] measure loose/CIB/new/box/manual field coverage
- [ ] record ambiguous or region-unsafe matches as such rather than forcing coverage
- [ ] manually spot-check successful release matches

## Marketplace offer benchmark
- [ ] build a separate offer-coverage runner
- [ ] query available offers only through the approved API
- [ ] classify every offer through PALScout/shared matcher
- [ ] measure current offer volume by launch title/platform
- [ ] measure how often UPC/EAN/product identity is strong enough for MATCH vs REVIEW
- [ ] measure completeness/condition usefulness
- [ ] measure practical usefulness for UK buyers
- [ ] do not equate USD item price with delivered GBP

# Later milestone — End-to-end listing → price validation

After PriceCharting passes the launch benchmark:

- [ ] take a sample of real listing inputs
- [ ] classify through the normal analyser/search pipeline
- [ ] verify exact release/completeness key
- [ ] verify provider release match
- [ ] verify correct completeness price field
- [ ] verify GBP reference conversion
- [ ] verify ambiguous listings do not receive automatic prices
- [ ] verify foreign-region listings remain blocked from UK comparison paths

Exit criterion:
A representative sample must complete the full chain without known identity-to-price mismatches.

---

# Wishlist + target-price alerts

Backend/account persistence now exists, but live autonomous alerts still require validated authorised inventory and a real notification-delivery provider.

- [x] define Saved Hunt data model
- [x] store exact wanted release/constraints rather than only game title
- [x] allow target delivered price
- [x] allow completeness preference
- [x] support alert-requested state without falsely claiming delivery
- [x] avoid alerts when listing identity is unresolved
- [ ] validate a live authorised marketplace provider
- [ ] add real notification channel(s)
- [ ] enable autonomous scheduled monitoring only after those dependencies are ready

---

# Marketplace discovery

## PriceCharting Marketplace
Current state:
**Commercial/public-use approval obtained; server-side adapter scaffold built; no real token/coverage benchmark yet; public provider remains disabled.**

Next:
- [ ] attribution UI
- [ ] real-token offer coverage benchmark
- [ ] measured UK usefulness review
- [ ] production wiring only if benchmark supports it

## eBay
Current state:
**No authorised eBay developer access yet. Earlier developer application was rejected after appeal; a legitimate reconsideration request was submitted through eBay's rejected-registration support path on 11 October 2026.**

Do not:
- evade the rejection
- scrape protected data as a substitute for authorised API use
- create misleading accounts
- spam applications

Progress:
- [x] maintain a functioning public GrailRaven product
- [x] prepare a concise authorised Buy Browse API use case
- [x] reapply from a materially stronger legitimate position
- [x] use accurate identity/business/project information
- [x] reference business-domain contact email and live grailraven.com product
- [x] state that GrailRaven will not scrape or bypass eBay controls
- [x] receive eBay reconsideration response — rejected almost immediately under unspecified internal eligibility/risk controls
- [ ] park further eBay applications for now
- [ ] strengthen public product / catalogue / authorised provider integrations / real-user evidence
- [ ] reconsider transparent reapplication later from a materially stronger position
- [ ] if eventually approved, build/test the eBay adapter in Sandbox
- [ ] pursue the appropriate production-access review

The classifier must remain marketplace-independent so users can paste listing data manually even without eBay API access.

## Other marketplaces
- [ ] research marketplaces with documented developer/API access
- [ ] assess terms before implementation
- [ ] keep discovery adapters separate from release classification

---

# Geographic/platform expansion

After UK/PAL launch flow is stable:

## Regions
- [ ] NTSC-U
- [ ] NTSC-J
- [ ] country-specific release intelligence beyond current PAL launch scope

## Platforms
Expand only with evidence-backed reference data and validation.

Potential future systems should not be added merely to inflate catalogue size.

---

# Accounts and cloud persistence

Current state:
- [x] passwordless email sign-in deployed
- [x] secure same-origin session flow deployed
- [x] Saved Hunts sync deployed
- [x] cross-device sync verified
- [x] deletion/tombstone propagation verified

Before broader public launch:
- [x] verify a GrailRaven-owned sending domain — `grailraven.com` Verified in Resend
- [x] add stronger passwordless sign-in abuse protection
- [x] update privacy/account-data policy
- [ ] later move to a production/custom domain when appropriate

---

# Ongoing quality rules

At every milestone:
- [ ] no fabricated deal results
- [ ] no invented benchmark gains
- [ ] no "Good Deal" label without a trustworthy reference basis
- [ ] no automatic price on unresolved identity
- [ ] no hidden fallback that converts ambiguity into a guess
- [ ] benchmark claims must name the benchmark/population
- [ ] update durable handoff files when state changes

---

# Immediate next action

**Add visible PriceCharting attribution support, then build the PriceCharting pricing and Marketplace coverage harnesses. Keep the live Worker marketplace provider disabled until the real-token benchmarks have been run and audited.**

Do not fabricate inventory, scrape around marketplace restrictions, weaken release-identity rules, or buy the subscription earlier than needed for real validation.


## GrailRaven UI V2 — active design milestone (6 October 2026)

A non-production design preview is being used to establish the visual system before replacing the working UI.

Selected direction: Collector Intelligence.

Locked feedback from the first live preview:
- replace murky dark-blue base with near-black / charcoal
- active/MATCH green: `#00FF41`
- REVIEW orange: `#FF5F1F`
- FILTERED red: `#880808`
- replace blue checkbox/toggle/active accents with green
- use a more characterful gothic/old-world display type treatment while keeping UI text readable
- use the more elegant raven emblem direction from the second mockup
- mobile must be simplified rather than merely stacking the desktop layout
- mobile filters should collapse behind a Filters control
- mobile cards should hide secondary evidence by default and prioritize status, release and price

Authoritative design detail: `UI_V2_DESIGN.md`.

Exit criteria for this milestone:
1. revised preview works cleanly on desktop and phone
2. user approves overall visual direction
3. final/near-final logo direction is selected
4. shared style/components can then be migrated to the working Search page without changing core PALScout/Saved Hunts/account logic


### UI V2 visual work parked after cleanup — 6 October 2026

Final requested cleanup before pausing visual work:
- REVIEW orange changed to `#FF5C00`
- FILTERED red changed to `#FF0023`
- green removed from generic search/check/navigation highlights; neutral white/grey used for now
- main/panel background moved to plain black
- hero restored to a game-art-driven structure with a safe placeholder until a legitimate catalogue artwork source is chosen
- preferred raven mark from the second mockup used in the preview instead of the rejected approximation
- mobile primary navigation changed from horizontal scrolling to a Menu dropdown with vertically listed options
- typography remains deliberately unresolved

Next priority after this preview check: resume full PS1 / PS2 / Dreamcast catalogue architecture and core app work rather than continuing aesthetic iteration.


## Full catalogue architecture v1 — 6 October 2026

Architecture foundation implemented:
- [x] Separate base game catalogue from PALScout exact-release evidence
- [x] Define canonical v1 game schema for PS1 / PS2 / Dreamcast
- [x] Seed canonical catalogue with the existing 100 benchmark games
- [x] Preserve 40 PS1 / 40 PS2 / 20 Dreamcast benchmark population
- [x] Add release-intelligence coverage states: BASE_ONLY / PALSCOUT_PARTIAL / PALSCOUT_DEEP
- [x] Add shared catalogue validation/search-index core
- [x] Generate a compact browser search index instead of shipping full metadata to every page
- [x] Decouple Search autocomplete from release-evidence rows
- [x] Add D1 catalogue tables for games, aliases, external refs, artwork rights and import audit runs
- [x] Add catalogue regression tests
- [x] Document architecture in `CATALOGUE_V1.md`

Next catalogue work:
- [ ] Evaluate legitimate full-catalogue metadata sources and terms for PS1 / PS2 / Dreamcast
- [ ] Evaluate legitimate cover-art sources/usage terms separately
- [ ] Select primary source and optional supplemental sources
- [ ] Build source-specific importer with collision/review reporting
- [ ] Expand one platform at a time while keeping the 100-game benchmark pinned
- [ ] Build public Catalogue browse/detail UI after data import is stable


### Catalogue source selection — 6 October 2026

Initial source review completed.

Current direction:
- [x] IGDB selected as first catalogue source to benchmark
- [x] MobyGames retained as a possible later supplemental/validation source, but commercial pricing is too high for primary pre-revenue use
- [x] RAWG retained as fallback pending clearer need/terms
- [x] ScreenScraper excluded as primary commercial source because public community data/media uses non-commercial licensing
- [x] Giant Bomb excluded as primary source without written commercial permission
- [ ] Create IGDB developer credentials
- [ ] Build read-only IGDB coverage/import benchmark
- [ ] Compare IGDB coverage against the 100-game pinned benchmark
- [ ] Audit covers, aliases, duplicates and platform completeness
- [ ] Only then decide whether IGDB becomes the primary full-catalogue importer

Details: `CATALOGUE_SOURCE_EVALUATION.md`.


### IGDB inventory benchmark — ready to run

- [x] Build full-platform paginated read-only IGDB inventory harness
- [x] Add exact canonical/alias-only safe resolver
- [x] Add ambiguous-name/alias collision reporting
- [x] Add non-authoritative review candidates for unresolved benchmark rows
- [ ] Run platform-wide IGDB inventory benchmark
- [ ] Inspect complete PS1 / PS2 / Dreamcast populations and collisions
- [ ] Define safe filtering rules for non-retail/version/noise records
- [ ] Decide whether IGDB is suitable for first dry-run full catalogue import


### IGDB dedup/filter benchmark — ready to run

The platform inventory showed strong coverage but also duplicate/version ambiguity. Next gate:
- [x] inspect IGDB `version_parent` and `game_type`
- [x] create provisional include/review/exclude buckets
- [x] re-test pinned 100 after edition/version filtering
- [ ] run IGDB dedup/filter benchmark
- [ ] audit remaining ambiguous/unresolved benchmark titles
- [ ] freeze v1 provider-filter rules
- [ ] build first dry-run catalogue importer only after this gate passes


### IGDB full catalogue dry import — ready

- [x] corrected provider game-type filtering
- [x] retain existing 100 seed IDs and PALScout coverage
- [x] add conservative same-title provider collision handling
- [x] ensure at most one automatic IGDB mapping per existing seed
- [x] keep IGDB artwork out of canonical/live data pending commercial-use decision
- [x] generate proposed catalogue + review report only
- [ ] run dry-import workflow
- [ ] inspect proposed totals, seed mapping gaps and collision groups
- [ ] create explicit provider mapping overrides for approved regional-title cases
- [ ] only then decide whether to promote a generated catalogue into canonical data


### First full dry import passed; mapping/date refinement in progress

- [x] first proposed full catalogue validated at 8,441 games
- [x] zero generated ID collisions
- [x] audit nine unmatched PALScout seed games
- [x] add explicit IGDB mappings for all nine regional-title/provider-name cases
- [x] add tests for explicit mapping integrity
- [x] switch release-year derivation to platform-specific IGDB release dates
- [ ] rerun full dry import with explicit mappings + platform-specific dates
- [ ] confirm 100/100 seed enrichment and revised proposed total
- [ ] review remaining provider same-title groups
- [ ] build canonical promotion path only after the rerun passes


### Final catalogue candidate validation

- [x] refined full dry import passed
- [x] 8,433-game proposed catalogue validates
- [x] 100/100 PALScout seeds mapped
- [x] platform-specific release years
- [x] zero generated ID collisions
- [x] compact browser index measured at ~1.37 MiB
- [x] shorthand/alternate-name search smoke checks passed
- [x] codify promotion candidate validator
- [ ] contact IGDB commercial partnerships and confirm attributed GrailRaven use
- [ ] after commercial-use gate is cleared, promote approved candidate into canonical catalogue
- [ ] rebuild committed browser catalogue index
- [ ] sync canonical catalogue to D1
- [ ] deploy and verify public search performance


### Production v2 UI integration

- [x] apply approved GrailRaven v2 shell to production homepage
- [x] apply approved GrailRaven v2 shell to functional Search page
- [x] preserve Search/PALScout/Saved Hunts/account hooks
- [x] add forgiving-search user copy
- [x] add production UI integrity tests
- [x] deploy updated app to Cloudflare
- [ ] verify grailraven.com homepage and Search on desktop/mobile
- [ ] then continue IGDB commercial-partnership outreach and catalogue promotion


### Correct v2 production migration

- [x] declare design-preview markup as production layout authority
- [x] rebuild Search using the approved v2 structure rather than old-panel skinning
- [x] preserve functional Search/PALScout/Saved Hunts hooks
- [x] apply v2 shell to Saved Hunts
- [x] apply v2 shell to Account
- [x] apply v2 shell to Listing Checker
- [x] apply v2 shell to About / Privacy / Terms
- [x] add site-wide v2 layout regression contract
- [ ] deploy corrected v2 production UI to Cloudflare
- [ ] verify Search against approved mobile/desktop preview
- [ ] verify Saved Hunts / Account / Listing Checker mobile navigation
- [ ] then resume IGDB commercial-partnership outreach


### Screenshot-parity correction

- [x] compare live Search against approved desktop/mobile screenshots
- [x] remove production-only hero Search/Save row
- [x] remove permanent green target card from approved result composition
- [x] restore checkbox/toggle filter rail
- [x] restore Sort control and example result cards
- [x] preserve functional search, aliases, Saved Hunts and marketplace hooks behind approved UI
- [x] strengthen Saved Hunts / Account / Listing Checker v2 page hierarchy
- [x] deploy screenshot-parity correction
- [x] compare live desktop Search against reference screenshot
- [x] compare live mobile Search against reference screenshot


### Catalogue promotion + D1 sync pipeline

- [x] design immutable versioned D1 catalogue datasets
- [x] add D1 v2 dataset migration
- [x] add candidate checksum/manifest generation
- [x] add idempotent D1 stage exporter
- [x] add staged-data verification
- [x] add gated activation command
- [x] add D1 dataset rollback command
- [x] make catalogue regression tests compatible with >100 canonical games
- [x] add safe local end-to-end promotion workflow
- [x] add hard-gated remote promotion workflow
- [x] verify full 8,433-game D1 stage / activate / pointer flow
- [x] run safe local promotion-pipeline validation
- [x] fix first provider-reference schema finding (cross-platform IGDB ID reuse)
- [x] rerun safe local promotion-pipeline validation
- [x] fix any further CI/D1 issues found by that run
- [x] receive positive IGDB commercial partnership response
- [ ] only after approval, set `IGDB_COMMERCIAL_APPROVED=true`
- [ ] run approved remote promotion workflow


### Full-catalogue search quality

- [x] separate forgiving user search from strict import identity matching
- [x] add provider-independent curated alias layer
- [x] add misleading-alias suppression layer
- [x] add exact / alias / acronym / prefix / token ranking
- [x] add Roman/Arabic numeral equivalence
- [x] add bounded typo correction
- [x] add ambiguity detection
- [x] replace large native datalist strategy with top-six ranked autocomplete
- [x] add keyboard-accessible autocomplete
- [x] add 24-case full-catalogue search benchmark
- [x] add search performance regression budgets
- [x] pass 24/24 full-catalogue search quality cases
- [x] gate future full-catalogue promotion on search benchmark
- [x] fix stale pre-benchmark alias assertion
- [x] rerun full 8,433-game search benchmark
- [x] review benchmark ambiguity/typo cases
- [x] deploy autocomplete improvement to current 100-game public Search after benchmark passes


### IGDB partnership agreement

- [x] receive positive commercial partnership response
- [x] confirm API remains free under partnership
- [x] confirm local storage/retention rights
- [x] confirm future Data Dump access
- [x] confirm user-facing IGDB.com attribution requirement
- [x] send requested partnership details to IGDB
- [ ] receive legal agreement
- [ ] review/sign agreement
- [ ] record any additional conditions in repo
- [ ] only after agreement confirmation set `IGDB_COMMERCIAL_APPROVED=true`


### Canonical Search selection state

- [x] replace marketplace dead-end status with canonical game confirmation
- [x] show title / platform / year / PALScout coverage
- [x] show how the query matched
- [x] keep Save Hunt available before marketplace integration
- [x] reject no-match raw-text hunt creation
- [x] require explicit choice for ambiguous catalogue searches
- [x] hide demo listing cards only after a real game is identified
- [x] preserve approved idle Search composition
- [x] deploy to current 100-game production catalogue


### Public Catalogue v1

- [x] create dedicated `catalogue.html` public browse page
- [x] use current compact canonical catalogue index rather than full metadata documents
- [x] add PS1 / PS2 / Dreamcast filtering
- [x] add title / alias / abbreviation search
- [x] add title and release-year sorting
- [x] render a bounded 36 records per page
- [x] add canonical-ID game detail routes
- [x] show title / platform / release year when source-backed / aliases / PALScout coverage
- [x] keep artwork intentionally unavailable pending provider-rights clarity
- [x] wire Find this game to exact canonical Search target
- [x] wire Save Hunt to exact canonical Search target
- [x] preserve canonical catalogue ID in browser and cloud Saved Hunts
- [x] update public navigation to dedicated Catalogue page
- [x] add Catalogue regression contract
- [x] deploy behind 100-game PALScout publication guard
- [x] pass 40/40 regression tests in production deployment
- [x] remove one-time deployment workflow

Future after IGDB agreement:
- [ ] feed the approved 8,433-game canonical index into the same Catalogue UI
- [ ] re-run full-catalogue UI/search performance checks
- [ ] add provider-backed metadata fields only where agreement/rights permit
- [ ] add artwork only after artwork rights are explicitly acceptable


### Artwork feature-flag architecture

- [x] define rights-aware public artwork payload
- [x] align artwork fields with existing D1 artwork model
- [x] require APPROVED rights status for public eligibility
- [x] add independent build/runtime artwork feature flag
- [x] default artwork flag to false
- [x] omit artwork URLs entirely from public compact index when flag is false
- [x] add dormant cover slots to Catalogue cards
- [x] add dormant artwork slot to Catalogue detail view
- [x] add dormant game-specific artwork slot to Search hero
- [x] add attribution display hooks
- [x] add broken-image fallbacks
- [x] add artwork-gate regression tests
- [x] deploy dormant architecture with artwork explicitly disabled
- [x] pass 44/44 regression tests
- [ ] confirm provider/artwork rights in IGDB agreement
- [ ] populate approved artwork records
- [ ] audit representative covers/attribution
- [ ] enable `CATALOGUE_ARTWORK_ENABLED=true` only after rights review


### Account/public-launch hardening v1

- [x] audit live passwordless sign-in security
- [x] retain per-email sign-in throttling
- [x] add cross-address/client spray throttling
- [x] avoid storing raw client addresses in auth-rate table
- [x] rotate derived client buckets daily
- [x] prune short-lived rate events after about 24 hours
- [x] add additive D1 auth-rate migration
- [x] update Privacy for live accounts/Saved Hunt sync
- [x] document Cloudflare + Resend processing roles
- [x] remove stale no-accounts privacy wording
- [x] correct deployed Worker health state
- [x] add auth-hardening regression tests
- [x] pass 51/51 production regression tests
- [x] deploy hardened Worker and migration
- [x] remove one-time deployment workflow

Remaining before broader public launch:
- [x] verify/confirm production sending-domain status in the email provider — `grailraven.com` Verified in Resend on 11 Oct 2026
- [x] add self-service account deletion UI/API
- [ ] re-review Terms/Privacy before any analytics, advertising, payments or autonomous notifications are enabled


### Self-service account deletion

- [x] add authenticated account-deletion endpoint
- [x] require exact typed `DELETE` confirmation
- [x] scope all deletion to authenticated user identity
- [x] delete cloud Saved Hunts and owned monitor/match/notification data
- [x] delete outstanding auth tokens
- [x] delete all account sessions
- [x] delete user account row
- [x] clear session cookie after deletion
- [x] clear current browser Saved Hunts/tombstones/device ID after success
- [x] update Privacy notice
- [x] add database-scope and UI/API regression tests
- [x] pass 56/56 production regression tests
- [x] deploy behind existing 100-game / artwork-off safety gates
- [x] remove one-time deployment workflow


### Business direction and validation discipline — 9 October 2026

Durable strategy: `BUSINESS_DIRECTION.md`.

Primary objective:
- build GrailRaven into a financially meaningful, sustainable software business
- do not optimise for feature count or treat the project primarily as a hobby/portfolio exercise

Decision filter for major work:
- [ ] does it improve acquisition?
- [ ] does it improve retention?
- [ ] does it improve willingness to pay?
- [ ] does it improve defensibility?

Standing product wedge:
- exact-copy acquisition intelligence
- Search → Filter → Compare → Alert
- PALScout precision / evidence / MATCH-REVIEW-FILTERED trust model
- do not compete by indiscriminately cloning general collection-tracker features

Near-term business sequence:
1. [ ] receive/review IGDB partnership agreement
2. [ ] if acceptable, promote approved 8,433-game catalogue and permitted artwork
3. [ ] run real PriceCharting pricing + Marketplace benchmark when ready to pay
4. [ ] connect marketplace inventory only if benchmark quality is adequate
5. [ ] complete useful Search → Filter → Compare → Alert loop
6. [ ] begin active collector acquisition / behavioural validation
7. [ ] reapply for eBay developer access from a materially stronger public-product position
8. [ ] test freemium / Collector subscription willingness to pay
9. [ ] consider mobile/PWA/native app only after usage evidence supports it

Validation principle:
- after the useful marketplace product exists, prefer a 3–6 month measured acquisition/retention/payment validation period over indefinite private feature development
- if real retention and willingness to pay are strong, accelerate
- if serious distribution produces weak retention/payment intent, reassess positioning/model rather than endlessly adding features

Monetisation direction:
- Free acquisition tier
- paid Collector tier, provisional target approximately £3.99/month or £35–£40/year subject to validation
- later Trader/Professional tier only after consumer fit
- possible affiliate/referral/API/dealer revenue where permitted and trust-compatible
- advertising is not the primary model
- do not build a full GrailRaven marketplace without strong evidence

Mobile direction:
- mobile app is a future opportunity for push alerts, barcode/photo scanning and marketplace-share workflows
- do not divert into separate native iOS/Android development before web product-market fit


### www hostname — completed 9 October 2026

- [x] apex `grailraven.com` confirmed working by user
- [x] diagnose why `www.grailraven.com` did not load
- [x] add proxied `www` DNS record
- [x] make `www.grailraven.com` resolve
- [x] redirect `www` → `https://grailraven.com` with HTTP 301
- [x] preserve request path and query string
- [x] verify Universal SSL active
- [x] preserve existing production Worker, D1 and catalogue/provider gates
- [x] user confirmed the fixed hostname works after DNS cache refresh

Next: return to the waiting-on-IGDB sequence and review the legal partnership agreement when received.


### Public acquisition / launch hardening — 11 October 2026

Validated and ready for production deployment:
- [x] add non-deploying CI workflow for normal pushes / pull requests
- [x] make Cloudflare public build exclude internal-only `design-preview.html`
- [x] make Cloudflare public build exclude internal-only `pricing-coverage.html`
- [x] add canonical URLs for public pages
- [x] add page-specific GrailRaven titles and meta descriptions at build time
- [x] add Open Graph and Twitter summary metadata
- [x] add homepage WebSite structured data
- [x] add `robots.txt` with canonical sitemap location
- [x] add production `sitemap.xml` for indexable acquisition pages
- [x] mark Account / Saved Hunts / Privacy / Terms as `noindex,follow`
- [x] statically replace legacy public-brand text outside scripts/styles in the Cloudflare build while preserving internal compatibility identifiers
- [x] add public-build regression coverage
- [x] validation workflow passed: run `38155580640`
- [x] run the normal manual Cloudflare production deployment — run `38156024681`
- [x] verify live canonical/meta/robots/sitemap behavior after deployment
- [x] add automated post-deploy production smoke checks so future deployments verify the live custom domain automatically
- [x] correct SEO canonical paths to Cloudflare's extensionless production URLs after smoke test exposed 307 normalization
- [x] corrected production deploy + live smoke passed — run `38156550993`

Purpose:
- improve organic acquisition/readiness
- present a cleaner public surface to users and potential partners
- keep internal labs out of the Cloudflare production site
- add automatic regression/build validation without auto-deploying changes


### Browser/security header hardening — 11 October 2026

- [x] audit current Cloudflare static/Worker response headers
- [x] add native Workers Static Assets `_headers` generation
- [x] add `X-Content-Type-Options: nosniff`
- [x] add `X-Frame-Options: DENY`
- [x] add conservative Referrer-Policy
- [x] disable unused browser capabilities with Permissions-Policy
- [x] add HSTS without preload
- [x] add restrictive CSP to JSON/API responses
- [x] add `X-Robots-Tag: noindex, nofollow` for workers.dev asset host
- [x] preserve Listing Checker photo OCR by deliberately not applying a site-wide static CSP while Tesseract loads from jsDelivr
- [x] extend regression and production smoke contracts
- [x] validation run `38156899006` passed
- [x] deploy security-header bundle and verify live headers — run `38159086437`

Public-product audit finding:
- the Listing Checker still exposes the intentional September 2026 RetroTechCollector automatic-pricing connector
- this predates the current PriceCharting-led provider strategy
- do not remove silently; decide whether to retain, hide, or retire it before the next public-product cleanup


### Public credibility + provider cleanup — 11 October 2026

- [x] retire the old public RetroTechCollector developer-key pricing connector
- [x] preserve manual Pricing v1 reference entry/storage/export
- [x] preserve Listing Checker photo OCR / Tesseract dependency
- [x] remove RTC provider/result fields and auto-fetch hooks
- [x] replace stale public RetroNomad branding in source-visible content with GrailRaven
- [x] replace "DESIGN PREVIEW" with truthful "EXAMPLE RESULTS" wording
- [x] remove stale "early-stage prototype", "development-site", "future backend" and Phase 1 beta wording
- [x] keep explicit disclosures that live marketplace discovery, automatic provider-backed pricing and background notifications are not enabled
- [x] refresh Terms wording/date without weakening user-verification disclaimers
- [x] add regression guards that RTC cannot accidentally reappear publicly and manual pricing/OCR remain intact
- [x] full validation run `38158956959` passed
- [x] deploy bundled credibility/provider cleanup + security headers — run `38159086437`
- [x] verify live smoke check passes after deployment — attempt 1


### Google Search Console setup — completed 11 October 2026

- [x] verify Domain property for `grailraven.com`
- [x] keep DNS verification record in Cloudflare
- [x] submit `https://grailraven.com/sitemap.xml`
- [x] sitemap accepted successfully
- [x] homepage indexed
- [x] `/analyze` indexed
- [x] `/about` indexed
- [x] live URL test confirms `/search` is available to Google
- [x] live URL test confirms `/catalogue` is available to Google
- [x] request indexing for `/search`
- [x] request indexing for `/catalogue`
- [ ] revisit Search Console after Google has had time to crawl/index and collect query data


### First collector SEO/acquisition page — validated 11 October 2026

- [x] create an evidence-led UK/PAL physical-game identification guide
- [x] target exact-copy acquisition intent rather than generic retro-gaming content
- [x] explain UK-exact vs shared-PAL vs visual-evidence-required identification
- [x] include launch-set examples backed by existing PALScout evidence
- [x] link readers into Search, Catalogue and Listing Checker
- [x] add Article + FAQ structured data
- [x] add indexed canonical production route `/uk-pal-game-guide`
- [x] add guide to sitemap
- [x] add Guide link across public navigation and homepage discovery
- [x] add regression/build/smoke coverage
- [x] validation run `38161759309` passed 61/61 tests
- [x] deploy first acquisition guide — run `38162267076`
- [x] confirm live production smoke passes — attempt 1
- [x] request indexing for `https://grailraven.com/uk-pal-game-guide` in Search Console after deployment
- [ ] later measure impressions/clicks/query terms before deciding the next guide cluster


### PriceCharting contact timing — decision 11 October 2026

- [x] do not contact PriceCharting now solely because RetroNomad was renamed GrailRaven
- [x] treat prior rename-confirmation note as a conservative internal safeguard, not a documented immediate provider requirement
- [x] keep PriceCharting inactive while IGDB agreement and eBay manual-review/forum route are still pending
- [ ] revisit whether a brief rename confirmation is prudent only immediately before Legendary subscription / real production API use


### New-visitor journey audit — validated 11 October 2026

Audit path:
Homepage / Guide -> Search or Listing Checker -> exact game selection -> Saved Hunt -> Account.

Findings fixed:
- [x] Catalogue hero heading used the body sans-serif instead of the shared Cinzel/serif display family
- [x] Catalogue hero copy tightened from broad "collection universe" wording to "Browse the GrailRaven catalogue."
- [x] Search no longer exposes internal "UI v2 preview" wording
- [x] Search hero copy now describes the current exact-target capability without prototype wording
- [x] Account fallback no longer claims production is on static GitHub Pages or that the backend is undeployed
- [x] Saved Hunts fallback no longer claims the account backend is undeployed
- [x] preserve Homepage -> Search / Listing Checker entry points
- [x] preserve Catalogue -> exact Search / Save Hunt handoff
- [x] preserve Search -> visible Save Hunt action after canonical game identification
- [x] preserve Saved Hunts -> Account path
- [x] add regression coverage for the audited journey and stale-copy regressions
- [x] validation run `38163291294` passed 62/62 tests
- [x] deploy user-journey audit patch — run `38163942682`
- [ ] visually confirm Catalogue heading typography on production


### Visible literal-newline rendering bug — fixed in source 11 October 2026

After deployment run `38163408484`, the user spotted visible `\n\n...` text at the top-left of every public page.

Root cause:
- the Cloudflare build's SEO metadata injection used the JavaScript string `"\\n"`, which writes the two visible characters backslash+n into the generated HTML
- non-whitespace text inside `<head>` caused the browser parser to surface those characters visually before the site shell

Fix:
- [x] replace literal `\\n` output with real newline characters in all three SEO/head insertion paths
- [x] add public-build regression asserting no production page head contains literal `\\n`
- [x] add live production-smoke assertion for the same regression
- [x] validation run `38163755549` passed 62/62 tests
- [x] redeploy fixed build — run `38163942682`
- [x] visually confirm stray top-left text is gone — user confirmed 11 Oct 2026


### Search -> Saved Hunts -> Account journey audit — validated 11 October 2026

Audit findings and fixes:
- [x] Saved Hunt now rebuilds from the user's current visible Search filters at save time instead of potentially using a stale in-memory target
- [x] an existing Saved Hunt opened from Saved Hunts now updates in place instead of creating a duplicate when criteria change
- [x] restoring an existing Saved Hunt now restores visible region/release/completeness/condition/price/English controls before editing
- [x] new hunts remain new-hunt saves; edit mode is tied to an existing hunt opened for editing
- [x] Save button gives direct Saved/Updated confirmation
- [x] Search reports when local save succeeds but account sync does not
- [x] unsupported NTSC-U / NTSC-J filters are visibly disabled and marked Planned
- [x] unsupported Limited edition / Collector's edition exact filters are visibly disabled and marked Planned
- [x] alert checkbox now records a future alert preference without implying alerts are live
- [x] signed-in Saved Hunt mutations attempt immediate cloud sync
- [x] Saved Hunts rerenders after cloud merge
- [x] Saved Hunts export filename uses GrailRaven public branding
- [x] Account automatically syncs Saved Hunts after authenticated sign-in
- [x] Account copy explains automatic sync and keeps manual Sync as retry/control
- [x] regression coverage added for the full retention journey
- [x] validation run `38166618478` passed 65/65 tests
- [x] deploy retention-journey audit patch — run `38166781719`
- [x] verify production smoke — passed attempt 1 in run `38166781719`
- [x] manually verify Account sign-in -> automatic Saved Hunt sync — live end-to-end pass 11 Oct 2026


### Manual retention-path verification — reopen state finding 11 October 2026

User manually created a Silent Hill PS1 hunt with:
- UK PAL
- Original release
- Box + disc
- No major damage
- English packaging only
- £73 maximum delivered

Verified on live Saved Hunts:
- [x] all selected criteria were preserved in stored hunt state
- [x] reopened Search restored all visible criteria correctly
- [x] unsupported planned filters remained disabled
- [x] stale-filter save bug is fixed in live production

Additional UX findings fixed in source:
- [x] Saved Hunts display labels now match Search wording (`UK PAL`, `Box + disc`)
- [x] reopening a canonical Saved Hunt now renders the canonical "Game identified" edit state rather than leaving example result cards visible
- [x] reopened canonical hunt presents a clear `Update Saved Hunt` action
- [x] regression test added
- [x] validation run `38168093423` passed 66/66 tests
- [x] deploy reopen-state/label cleanup — run `38168228445`
- [x] manually verify update-in-place behavior after deploy — Silent Hill hunt updated £73 -> £68 with Saved Hunts count remaining 1


### Listing Checker trust/usability audit — validated 11 October 2026

Audit path:
Listing details / URL / gallery -> PALScout classification -> evidence panel -> optional price comparison.

Findings fixed:
- [x] title recognition alone can no longer become release-level Comparison-ready
- [x] final safety gate forces REVIEW when no recognised release identifier/evidence record matched
- [x] scanned photo OCR can now serve as the starting evidence path without also requiring a typed title/identifier
- [x] English/UK checkbox now explicitly means visual confirmation from listing photos, not seller-description wording
- [x] explicit manually entered identifiers now appear in the Evidence used panel
- [x] bucket-specific manual pricing values are cleared when the exact comparison key changes, preventing reference bleed between games/releases
- [x] saved reference for the new exact bucket is loaded after a key change when available
- [x] future-dated manual pricing references are rejected at save time
- [x] remove public/internal "Pricing v1" wording in favour of "Optional price comparison" / "Price comparison"
- [x] remove remaining runtime RetroNomad copy and legacy pricing export filename
- [x] clarify eBay URL handling: link recognised, direct automatic page import requires authorised API access
- [x] collapse optional manual pricing-reference inputs by default so identification remains the primary first-use task
- [x] Listing Checker browser title aligned with public navigation naming
- [x] regression coverage added for the trust gates
- [x] validation run `38169089612` passed 67/67 tests
- [x] deploy Listing Checker audit patch — run `38169240742`
- [x] manually verify FFVII / Silent Hill / Rule of Rose example outcomes and manual pricing gate — live production pass 11 Oct 2026


### Listing Checker example-button bug — fixed 11 October 2026

Manual production verification found that the built-in FFVII / Silent Hill / Rule of Rose example buttons did nothing.

Root cause:
- the old handlers relied on legacy browser ID-to-global-variable behaviour such as `title.value`, `platform.value`, etc.
- this is not reliable across modern browsers/page contexts

Fix:
- [x] use explicit `document.querySelector(...)` lookups for all example fields
- [x] refresh auto-detection hints before analysis
- [x] run analysis after populating the example
- [x] regression test added
- [x] validation run `38169769133` passed 68/68 tests
- [ ] deploy example-button fix
- [ ] retry FFVII / Silent Hill / Rule of Rose live examples


### Listing Checker runtime failure — root cause fixed 11 October 2026

Live production testing showed both the built-in examples and the main Analyse listing button were inert.

Root cause:
- the Listing Checker still referenced photo/OCR state and helpers (`photoOcrText`, `aggregateGalleryEvidence`, `scanListingPhotos`, etc.)
- that block had been accidentally removed during earlier September work
- missing state caused `analyse()` to throw before rendering
- missing `scanListingPhotos` also aborted later startup listener registration, leaving example buttons unbound

Fix:
- [x] restore the last known-good photo/OCR runtime block from commit `959d37def83029ceeaddb3ccc923dcce9e9150af`
- [x] preserve current GrailRaven trust/pricing changes
- [x] add runtime initialization regression test using Node `vm` so missing top-level helper references fail CI
- [x] add production smoke assertions that the deployed Listing Checker contains critical runtime helpers
- [x] validation run `38173148176` passed 69/69 tests
- [x] deploy runtime restoration — run `38177384405`
- [x] re-test main Analyse listing button and FFVII / Silent Hill / Rule of Rose examples — all live paths passed


### Organic-sharing acquisition experiment — ready to deploy

Business goal: make useful Listing Checker results easier to share in collector communities without exposing raw seller/listing text.

Implemented:
- [x] add a production Listing Checker `Copy result summary` action
- [x] summary includes only rendered verdict fields: game, platform, classification, release signal, matched identifier, completeness, PALScout compatibility and evidence strength
- [x] summary links back to `https://grailraven.com/analyze`
- [x] deliberately exclude seller URL, marketplace item ID, pasted title/description, listing price and postage
- [x] clipboard API + fallback copy path
- [x] build-time injection keeps the main analyser source untouched
- [x] regression tests verify privacy-safe field selection and production-build inclusion
- [x] validation run `38179493562` passed 71/71 tests
- [x] deploy sharing experiment — run `38180110251`
- [x] manually verify copied summary on a live FFVII result — privacy-safe output passed


### Listing Checker share-control visibility fix — validated

Live screenshot showed the deployed classification result without the expected Copy result summary control.

Fix:
- [x] render the share control directly in `analyze.html` source instead of relying on runtime DOM creation
- [x] include `listing-share.js` directly from the Listing Checker source
- [x] bind the source-rendered button in `listing-share.js`
- [x] retain dynamic creation as a fallback
- [x] add regression coverage for visible markup + event binding
- [x] validation run `38180622109` passed 72/72 tests
- [x] deploy visibility fix — run `38180715495`; live button and clipboard output verified


### Share-summary wording polish — validated

Live clipboard output was useful and privacy-safe. Minor collector-facing cleanup:
- [x] change identifier suffix from `· serial` to `(serial)`
- [x] remove internal `· text` suffix from completeness
- [x] validation run `38180874849` passed 73/73 tests
- [x] deploy wording polish — run `38180978208`


### Organic-sharing experiment — complete

Final production state:
- live Copy result summary control verified
- privacy-safe copied payload verified
- collector-facing wording polished
- deployment run `38180978208` passed 73/73 tests
- production smoke passed on attempt 1
- Worker version `1a8b6135-86ed-4e37-ace2-a2c5ccd6747e`

Next business step: move from product-internal work to a measured external distribution test.


### Distribution timing decision — 12 October 2026

Do not actively promote GrailRaven to collector communities yet.

Reason:
- the live site now demonstrates trustworthy classification, Saved Hunts, accounts and sharing
- but the core commercial promise is still incomplete without broader approved catalogue data and authorised live marketplace/pricing data
- early promotion now risks measuring reactions to missing dependencies rather than the intended Search -> Filter -> Compare -> Alert product

Wait for a materially more useful product state, preferably including:
- approved IGDB partnership terms and catalogue promotion
- at least one validated authorised live marketplace/inventory source
- credible release-safe pricing/reference data
- a more complete live Search -> Filter -> Compare -> Alert loop

Passive search indexing/SEO can continue, but no deliberate community launch/promotion yet.


### IGDB interim commercial integration authorization — 12 October 2026

IGDB replied after the partnership details were submitted.

Confirmed in writing:
- [x] IGDB legal has been asked to prepare the partnership agreement for DocuSign
- [x] expected signature email window: approximately 2–3 weeks
- [x] GrailRaven may proceed in the meantime with the planned API/data integration so engineering is not delayed
- [x] IGDB Data Dumps have already been enabled for the existing ClientID
- [x] if no DocuSign email arrives within the stated window, follow up and IGDB will escalate internally

Engineering interpretation:
- IGDB is no longer a hard blocker for catalogue metadata integration
- retain a separate record that the final legal agreement is still pending signature
- keep artwork disabled until the agreement is reviewed, unless rights are separately confirmed earlier
- add visible IGDB.com attribution automatically when an IGDB-backed public catalogue is active
- existing 8,433-game metadata promotion pipeline can now move forward once the repository commercial-authorization gate is enabled

New Data Dump readiness:
- [x] add `scripts/igdb-data-dump-check.mjs`
- [x] add manual `Check IGDB Data Dumps` workflow
- [x] require games, release_dates, covers and alternative_names dump availability
- [x] validation run `38272734523` passed 73/73 tests
- [x] run the Data Dump access workflow — run `38273861123`; 80 endpoints available; required catalogue dumps present
- [x] set repository variable `IGDB_COMMERCIAL_APPROVED=true` to record the written interim commercial integration authorization
- [x] promote the IGDB-backed metadata catalogue with artwork still disabled — final live candidate 8,462 games
- [ ] review/sign DocuSign agreement when received


### First IGDB catalogue promotion attempt — failed safely, fix validated

Promotion run `38275243763`:
- fresh IGDB import succeeded
- candidate: 8,458 games = PS1 3,724 / PS2 4,029 / Dreamcast 705
- 8,358 BASE_ONLY + 100 PALSCOUT_DEEP
- all 100 PALScout seed records enriched/mapped; unmapped 0
- held provider records 38
- suppressed same-title records 15
- provider same-title review groups 32
- seed ambiguities 3
- ID collisions 0
- invalid release years 0
- explicit seed mappings 9
- candidate validation passed
- search benchmark 24/24 passed
- compact index 1.375 MiB; median 58.08 ms; p95 106.24 ms
- immutable D1 dataset was staged and verified but NOT activated
- repository canonical catalogue was NOT committed and production was NOT deployed

Failure cause:
- obsolete app test asserted that the public catalogue must remain exactly 100 games
- candidate correctly contained 8,458 games, so test failed with `8458 !== 100`

Fix:
- [x] replace exact-100 public-index assertion with invariant that index count equals canonical catalogue count, catalogue has >=100 games, and exactly 100 PALSCOUT_DEEP records remain
- [x] add promotion preflight that tests the candidate as canonical before any remote D1 writes
- [x] validation run `38277115940` passed 73/73 tests
- [x] rerun Promote approved IGDB catalogue — run `38300719987` succeeded


### IGDB catalogue promotion — live 12 October 2026

Successful promotion run `38300719987`:
- [x] fresh IGDB candidate: 8,462 games
- [x] PS1 3,727 / PS2 4,030 / Dreamcast 705
- [x] 8,362 BASE_ONLY + 100 PALSCOUT_DEEP
- [x] all 100 PALScout seed records preserved and mapped
- [x] held provider records 38
- [x] suppressed same-title records 15
- [x] provider same-title review groups 32
- [x] seed ambiguities 3
- [x] ID collisions 0
- [x] invalid release years 0
- [x] explicit seed mappings 9
- [x] search quality benchmark 24/24
- [x] search index 1.376 MiB
- [x] median search 44.74 ms / p95 82.95 ms
- [x] dataset `cat-455202e6a4daca830a8b` staged, verified and activated
- [x] canonical catalogue committed as `fc958b5dd1e4b223d0bfc938040cdb2fa5068855`
- [x] artwork remains 0 / disabled
- [x] production build contains 8,462-game compact index and conditional IGDB.com attribution
- [x] Cloudflare Worker version `5574060c-3d30-4413-9de3-c17a0f1c8a88`
- [x] add production smoke verification to future catalogue-promotion workflow
- [x] post-promotion main validation `38301997631` passed 73/73 with 8,462-game build

Next: manually inspect the live Catalogue/Search experience with the expanded data, then continue toward authorised marketplace/pricing integration. DocuSign remains pending.


### Full-catalogue production verification — smoke extension committed 12 October 2026

- [x] inspect source routes and confirm Catalogue/Search both consume `catalogue-index.js`
- [x] strengthen the production smoke test to validate the expanded 8,000+ index, 100 PALScout-deep records, three platforms, unique IDs, IGDB attribution and artwork omission
- [x] validate updated smoke script in CI — run `38308267634` passed
- [ ] manually dispatch [Smoke test GrailRaven production](https://github.com/channel9ch9-source/retronomad/actions/workflows/smoke-production.yml) on `main` and confirm pass
- [ ] visually check live Catalogue/Search across platforms, coverage distinctions and Saved Hunt handoff
- [ ] resume PriceCharting real-benchmark readiness/expense decision; preserve provider and artwork gates until authorised

Smoke-script commit: `534ea8b4714772fad628d5f4b71ac36c9908801f`. No deployment or source-data alteration was made by this verification step. The assistant could not browse the live site directly from its environment; browser verification remains outstanding.


### Expanded catalogue live smoke passed — 12 October 2026

- [x] Dispatch `Smoke test GrailRaven production` on `main` — [run 38313317268](https://github.com/channel9ch9-source/retronomad/actions/runs/38313317268) passed, including `Verify live production domain`
- [ ] Manually inspect visual browse/filter/search and canonical Catalogue -> Search handoff
- [ ] Evaluate the paid PriceCharting benchmark when ready; keep artwork/inventory gates off pending provider validation


### Expanded Catalogue visual counts/cards verified — 12 October 2026

- [x] Live production smoke run `38313317268` passed
- [x] User confirmed 8,462 total games, platform totals 3,727/4,030/705, and populated scrollable game cards on `/catalogue`
- [ ] Manually verify Base catalogue card -> detail -> **Find this game** opens canonical game in Search, clearly showing metadata-only coverage
- [ ] Resume PriceCharting paid benchmark decision and eventual authorised live-inventory validation; retain public provider/artwork gates


### BASE_ONLY Catalogue → Search live handoff — verified 12 October 2026

- [x] User screenshot confirmed **2006 FIFA World Cup / PS2 / 2006** identified through Catalogue → **Find this game**
- [x] Search conservatively labels **Catalogue metadata** (not PALScout-deep), shows **Live listings not connected yet**, and offers **Save this hunt**
- [ ] Optional: verify the new BASE_ONLY Saved Hunt is actually persisted and visible in Saved Hunts; availability of the button alone is not a save test
- [ ] Resume approved PriceCharting real pricing/offers benchmark decision with the existing cost/provider gate; no new subscription or public source activation without user approval


### Expanded catalogue → Search → Saved Hunts milestone closed — 12 October 2026

- [x] Expanded 8,462-game public index passed production smoke (`38313317268`)
- [x] User verified Catalogue totals, platform counts and game cards
- [x] User screenshot confirmed BASE_ONLY **2006 FIFA World Cup / PS2** canonical identification in Search with honest metadata-only coverage and no fabricated inventory
- [x] User confirmed that game successfully appears in **Saved Hunts** after saving
- [ ] Decide with the user when to incur the documented PriceCharting Legendary subscription cost for a real 100-target pricing and Marketplace-offer benchmark
- [ ] Once explicitly authorised, prepare paid benchmark credentials only as GitHub/Cloudflare secrets and run the hard-gated real workflow; assess actual UK/PAL coverage before public provider activation

Continue prioritising commercial usefulness over feature count; no premature community promotion.


### PriceCharting single-month real benchmark trial — approved budget 13 October 2026

- [x] User agrees to try **one month only** of Legendary (~$49 USD as displayed by PriceCharting, checkout total subject to confirmation); continuing monthly spending not approved
- [x] Source audit: provider code, token-safe benchmarks, 100-target offline fixtures, separate hard-gated real workflow exist; current main CI run `38314295596` passed
- [ ] User completes **Legendary monthly** checkout and confirms purchase/renewal date (no card details or API token in chat)
- [ ] Set cancellation reminder before next billing date; do not permit automatic ongoing expense without a positive decision
- [ ] Store `PRICECHARTING_TOKEN` in GitHub Actions secret and set `PRICECHARTING_REAL_BENCHMARK=true` only when ready
- [ ] Run real benchmark `mode=both` for 100 PALScout-deep targets and review downloaded results
- [ ] Manually assess real UK/PAL game/edition matches, Marketplace availability, shipping feasibility, and whether inventory is credible
- [ ] Decide cancel vs continue **before** renewal; keep public marketplace disabled until licensed source quality and costs justify activation

The subscription itself has **not** yet been completed. Do not assume real coverage based on fixtures.


### PriceCharting purchase reported — 13 October 2026

- [x] User created a PriceCharting account and purchased one month of a "premium" subscription
- [ ] Confirm it is **Legendary**, the API-enabled tier (Collector does not include API)
- [ ] Note actual next billing date and set reminder before renewal
- [ ] Find **API/Download** on signed-in subscription page; do not expose API token in chat
- [ ] Configure the existing hard-gated GitHub real-benchmark secret and variable, then run pricing+offers
- [ ] Audit real results before deciding whether to continue; no recurring subscription authorised beyond month one


### Real PriceCharting benchmarks — passed, coverage decision pending 13 October 2026

- [x] Real GitHub Action `38428624620` ran pricing **and** Marketplace against 100 pinned targets
- [x] Reports analysed and derived aggregate findings committed to `PRICECHARTING_REAL_BENCHMARK_2026-10-13.md` (not the raw licensed reports)
- [x] Initial result: 88 PAL price-candidate targets, **26 safe exact UPC/EAN matches**
- [x] Marketplace: **3 offers across 3 games**, all PS1; **0 UK-exact matches**, **0 API-error rows**
- [ ] Investigate broad PAL marketplace depth and narrow strict-title matching issues with minimal additional calls; avoid overclaiming this 100-game sample
- [ ] Establish subscription renewal date and set a cancellation reminder
- [ ] Unless new evidence changes the assessment, do **not** keep paying $49/month solely to access 3 representative offers and ambiguous candidate prices
- [ ] Pursue an authorised primary live inventory source without evading eBay's developer-access denial; keep PriceCharting public provider off


### PAL Marketplace breadth diagnostic — prepared 13 October 2026

- [x] Real 100-game benchmark analyzed: 3 available offers, all PS1; 0 UK-exact; 26 safe exact price matches
- [x] Add separate manual, three-call PriceCharting PAL-console-wide depth workflow, producing *aggregate counts only* with existing token/variable gate
- [ ] Confirm CI for diagnostic workflow/code/test on latest main `c965ff85a4bb42398eb8712439e6ccc4cd872426`
- [ ] User dispatches `Check PriceCharting PAL Marketplace depth` on main
- [ ] Audit whether the overall PAL inventory is meaningful despite the 100-game sample, then decide whether the paid integration is justified
- [ ] Get actual billing date and set cancellation reminder before next charge


### PAL-console-wide PriceCharting availability — completed 13 October 2026

- [x] Manual three-call [run 38440168377](https://github.com/channel9ch9-source/retronomad/actions/runs/38440168377) passed, private aggregate-only artifact recovered
- [x] API returned 5 available PAL PS1, 3 PAL PS2, 0 PAL Dreamcast = **8** available offers across broad console filters; no evidence of pagination in published offers documentation
- [x] Conclude this is not sufficient as GrailRaven's **primary** live UK/PAL Marketplace inventory source, regardless of title matcher refinements
- [ ] User provides actual next Legendary billing date; arrange reminder and cancel before renewal unless user explicitly decides otherwise
- [ ] Review authorised UK-retro inventory sources, retaining eBay denial safeguards, without paying new providers prematurely
- [ ] Separate release-safe PriceCharting **pricing** usefulness decision from the weak Marketplace result
- [ ] Keep PriceCharting public provider off; follow licensed-data purge rule at subscription expiry


### US/JP PriceCharting first-pass coverage test — ready 13 October 2026

- [x] Reaffirm parent GrailRaven international scope; PALScout is UK/Europe, not whole market
- [x] Verify official PriceCharting US (G6/G7/G16) and JP (G107/G108/G64) PS1/PS2/Dreamcast console IDs
- [x] Add manual, gated international benchmark for **24 title+console pricing samples** (12 US / 12 JP) plus **six console-wide Marketplace counts**
- [x] Aggregate-only no-price/no-offer-ID output; regression test added; CI run `38445850571` passed
- [ ] User runs [Check PriceCharting international coverage](https://github.com/channel9ch9-source/retronomad/actions/workflows/pricecharting-international-benchmark.yml) on main
- [ ] Audit real result per region without claiming same-title results are fully verified physical edition matches
- [ ] Reassess whether PriceCharting can economically support *international reference pricing* separately from live inventory, then make cancellation/renewal decision


### International PriceCharting pricing/US-offer window — measured 13 October 2026

- [x] Paid real US/JP test `38446958623` green; [aggregate analysis](PRICECHARTING_INTERNATIONAL_BENCHMARK_2026-10-13.md)
- [x] 24/24 purposively selected US/JP target titles have correct-console CIB/loose/sealed reference-price candidates, **0 independent exact-release verification**
- [x] Console-wide Marketplace responses: US **30/30/30**; JP **3/10/12** for PS1/PS2/Dreamcast, respectively. US 30 uniformity suggests a cap but does not prove one.
- [x] Prepare six-request manual `Check PriceCharting US offer result window` (two official sorts across US PS1/PS2/Dreamcast), with token-safe, aggregate-only output and passing CI `38447573716`
- [ ] User triggers this manual workflow and returned artifact is reviewed; if unique union >30, single-query results are incomplete
- [ ] Investigate reliable, licensed release identity for US and Japanese games if pursuing international valuation (title+console alone is **not** exact-edition evidence)
- [ ] Keep subscription as **one-month trial** until commercial usefulness and user approval warrant recurring expense; find next billing date, arrange a reminder and cancel if not approved
- [ ] Keep production PriceCharting and IGDB artwork separate/gated; do not use denied eBay developer access


### US Marketplace offer-window test complete — 13 October 2026

- [x] [Run 38448105573](https://github.com/channel9ch9-source/retronomad/actions/runs/38448105573) green; artifact verified
- [x] Two sort orders prove each US console's 30-row API response is nonexhaustive; **60 distinct PS1 + 60 distinct PS2 + 33 distinct Dreamcast = at least 153 US offers**
- [x] Document clear distinction: title+console price candidates (24/24, no exact editions verified), returned marketplace offers (>=153 US) and unknown total/UK-shipping/pagination
- [ ] Prioritise a real, licence-safe exact-copy collector user case and proper release mapping, not more speculative coverage counts
- [ ] Obtain next paid subscription billing date and set a reminder; no second $49 month authorised automatically
- [ ] Keep PriceCharting provider in production disabled until real inventory quality, commercial licence scope, attribution and operating costs justify activation


### US PriceCharting result-window proof — completed 13 October 2026

- [x] Run `38448105573` green; compare authorised API console filters with `lowest-price` vs `starts` sort
- [x] Prove per-console 30 results are only a partial window: US PS1 **60**, PS2 **60**, Dreamcast **33** distinct IDs across two sorts = **153 observed US offers**, not an exhaustive total
- [x] Correct earlier business interpretation: worldwide US Marketplace cannot be dismissed based on its first 30 offers/category; PAL and JP observations were returned counts, not guaranteed totals
- [ ] Test the practical *user need*, not larger raw counts: authorised product-ID-specific US game discovery, physical edition proof and market/buyer eligibility
- [ ] Check any documented limits/pagination with PriceCharting before claiming a complete feed
- [ ] Confirm PriceCharting Legendary billing date and decide cancellation before renewal; existing paid month does not grant ongoing approval


### US game-specific live offers feasibility — ready 13 October 2026

- [x] Prepare 18-title manual US PS1/PS2/Dreamcast offer benchmark using actual authorised PriceCharting product-ID-filtered listings
- [x] Include 12 familiar titles and six rarer collector targets; bounded at four title+console product variants per game
- [x] Report counts by game and completeness wording; **not** raw licensed offers, prices, seller data, UPCs, or unverified exact-release claims
- [x] Secret and gate reused, no production activation or new subscription; regression/CI [run 38449379097](https://github.com/channel9ch9-source/retronomad/actions/runs/38449379097) passed
- [ ] Run manual [US game-specific offer benchmark](https://github.com/channel9ch9-source/retronomad/actions/workflows/pricecharting-us-game-hunts.yml), analyse whether actual desired games have offers
- [ ] Evaluate independent exact US release/edition identities and permitted buyer/shipping coverage before any public provider activation
- [ ] First Legendary month starts **13 October 2026**, likely renews **around 13 November 2026**, subject to account confirmation. Arrange pre-renewal reminder (suggest 10 November), cancel if not justified; *do not* assume the monthly subscription stops on its own
- [ ] Make PriceCharting ongoing-use decision before next charge; no second month authorised


### PriceCharting US game-specific offers pilot — complete 13 October 2026

- [x] [Run 38451003997](https://github.com/channel9ch9-source/retronomad/actions/runs/38451003997) green; retrieved secure aggregate report
- [x] Across **18** selected US game targets: **13 titles had offers**, **28 available offers with links**, **9 titles with CIB-worded offers**, **0 provider errors**
- [x] 10/12 familiar titles with offers vs 3/6 rarer collector titles; PS1 8, PS2 16, Dreamcast 4 offers
- [ ] Validate a small handful of actual offers' US physical release/edition/condition evidence, buyer/shipping viability, confidence status and working links; do **not** auto-MATCH based on provider title alone
- [ ] Determine whether a real limited collector pilot (rather than further broad count benchmarks) could justify a subscribed inventory/pricing source
- [ ] Confirm PriceCharting next billing date (~13 Nov 2026; not yet verified), arrange pre-renewal reminder/cancellation; no automatic second paid month
- [ ] Keep public PriceCharting disabled, licensed raw API data private, and eBay access parked after denial


### Tomba! Marketplace API photo/description evidence check — ready 13 October 2026

- [x] Inspect user's US Tomba! photo evidence: disc **NTSC U/C SCUS-94236** matches black-label case **SCUS-94236**, front/back cover consistent; apparent CIB manual remains not conclusively verified.
- [x] Read PriceCharting official `/api/offers` and `/api/offer-details` docs; available offer list can include main `image-url` and `has-pictures` but seller gallery/description and buyer-specific delivery not assured. Details endpoint may include buyer PII for *sold* offers.
- [x] Add one-off **Tomba! API field-presence-only** test, which fetches only one available listing's details, never logs/stores raw JSON/offer URLs/images/seller/buyer fields, no public provider changes. Privacy regression tested, CI [run 38456515654](https://github.com/channel9ch9-source/retronomad/actions/runs/38456515654) passed.
- [ ] User triggers [Audit PriceCharting Tomba offer API fields](https://github.com/channel9ch9-source/retronomad/actions/workflows/pricecharting-tomba-field-audit.yml) and review private flags-only artifact
- [ ] Based on field availability, design MATCH vs REVIEW treatment for per-offer US exact-release requirements; do not turn `has-pictures` into machine-visible cover/manual proof
- [ ] Check actual next billing date, arrange reminder/cancel before second Legendary charge unless user explicitly authorises it


### Tomba! API evidence audit — completed 13 October 2026

- [x] [Real Tomba! audit #38457084910](https://github.com/channel9ch9-source/retronomad/actions/runs/38457084910) passed; boolean-only artifact `11844171373` reviewed
- [x] One available offer inspected: offers API exposes listing URL, **main image**, **description**, condition, include/completeness claim and price; details API exposes `has-pictures: true` plus main image/condition/price
- [x] No recognised API access to the **additional gallery photographs**, seller feedback, verified exact-release identifiers, shipping-cost quote or buyer destination eligibility
- [x] Therefore no automatic exact-US-black-label-CIB MATCH; use **REVIEW** with source link and separate manual photo verification
- [ ] Define and implement a minimal **REVIEW-first** private/end-to-end PriceCharting offer pilot rather than more volume-only diagnostics, keeping token server-side
- [ ] Confirm PriceCharting public-display commercial permission under GrailRaven and potentially expanded US/Japan use before turning on production data; preserve attribution/license compliance
- [ ] Secure actual subscription next-renewal date, plan cancellation before approx 13 Nov if no viable customer value; second month not approved


### Private REVIEW-first PriceCharting candidate integration — built 13 October 2026

- [x] Implement server-only US game+console offers adapter, conservative title/platform filtering, safe PriceCharting URLs and image sources, USD item amount, clear PriceCharting attribution/linkback
- [x] Always mark exact physical edition/completeness/condition/shipping unknown as **REVIEW**; never return MATCH or invent delivered GBP/total
- [x] Add safe, escaped HTML REVIEW card renderer + **synthetic-only** preview harness; no licensed real listings in public GitHub artifacts
- [x] Add manual secret-gated live-pipeline **aggregate-only** smoke test using the existing Actions token; do not enable public provider or create a website search route
- [x] Regression tests green; CI [run 38460372330](https://github.com/channel9ch9-source/retronomad/actions/runs/38460372330) validated workflow commit
- [x] Document gates/architecture in `PRICECHARTING_REVIEW_PILOT_V1.md`
- [x] Schedule PriceCharting subscription decision reminder for 10 November 2026; actual next billing date still needs confirmation
- [ ] User manually triggers [Validate private PriceCharting REVIEW pilot](https://github.com/channel9ch9-source/retronomad/actions/workflows/pricecharting-review-pilot.yml) from main; review synthetic HTML and live-counts summary
- [ ] Decide on secure access-controlled *real* seller preview and provider authorization update before allowing actual public user-facing offer cards
- [ ] No automatic subscription continuation or public integration until value/licence/region accuracy/abuse controls are validated


### Private REVIEW-first PriceCharting pilot — manually verified 14 October 2026

- [x] Authenticated [run 38573133929](https://github.com/channel9ch9-source/retronomad/actions/runs/38573133929) passed every test and both artifact uploads
- [x] Synthetic HTML preview: 1 clearly marked fixture candidate, REVIEW 1, MATCH 0
- [x] Real PriceCharting US Tomba! pipeline: 2 product variants, **1 safe linked offer**, **1 REVIEW**, **0 MATCH**, 1 image/condition/completeness, 0 verified exact releases/shipping
- [x] No real provider offers/prices exposed in public repository artifacts; production provider still off
- [ ] Confirm prior commercial-use agreement's RetroNomad → GrailRaven name change and global US/JP scope with provider *before* any public licensed-price/offer display; prefer single concise message
- [ ] Decide whether to make secure access-controlled live preview and abuse-controlled backend lookup; don't enable unapproved public site or expose API token
- [ ] Get exact next subscription billing date and maintain cancellation reminder for Nov 10; no automatic renewal approved


### Public US PriceCharting REVIEW-first v1 — prepared 14 October 2026

- [x] User explicitly chose to display PriceCharting offers publicly, without additional vendor communication
- [x] Build same-origin server-side PriceCharting US endpoint, real US PS1/PS2/Dreamcast game/title candidate lookups, REVIEW-only whitelist and PriceCharting attribution
- [x] Preserve USD asking price; physical region, exact edition, condition, CIB, shipping, delivered GBP and deal scoring unverified
- [x] Enable distinct NTSC-U Marketplace Search region; keep UK/PAL and disabled monitors untouched; add review-only cards, original seller links and failure states
- [x] Protect paid provider secret server-side, D1 distributed throttles and 5-minute edge cache; short-lived hashed IP buckets; add regression tests
- [x] Add migration, private Worker secret provisioning to manual deploy, smoke checks and privacy notice
- [x] Full architecture / activation / deactivation notes `PRICECHARTING_PUBLIC_V1.md`
- [ ] Confirm latest CI green; manually trigger [Deploy app to Cloudflare](https://github.com/channel9ch9-source/retronomad/actions/workflows/deploy-cloudflare.yml)
- [ ] Verify live https://grailraven.com/search US NTSC-U option, real PriceCharting linked REVIEW results, source attribution and 429/503 handling
- [ ] Continue learning real offer availability and collector utility without overclaiming exact-release verification
- [ ] Stop licensed public feed / purge cached and stored provider data if the single-month Legendary trial is cancelled (10 Nov reminder; expected renewal ~13 Nov)


### Live public US PriceCharting deployment — 14 October 2026

- [x] Owner ran [Cloudflare deployment 38579823383](https://github.com/channel9ch9-source/retronomad/actions/runs/38579823383) — all stages, migrations, Worker secret installation and live production smoke passed
- [x] Production smoke confirmed `usMarketplaceEnabled:true`, US Search checkbox & JS, and invalid API query validation on the public domain (no provider charge)
- [ ] End-to-end browser QA: user looks up Tomba! PS1 NTSC-U and checks real REVIEW offers/PriceCharting linkback and USD asking prices
- [ ] If no response, determine catalogue resolution, 429 throttle, provider API errors or missing offer coverage; avoid claiming nonfixture display without evidence
- [ ] Continue enforcing renewal economics (reminder Nov 10; expected billing Nov 13), attribution and authorised-data purge on cancellation


### Tomba! cross-region launch bug — fixed awaiting redeploy (14 October 2026)

- [x] Diagnosed 0 US results despite prior provider offer: the Europe/PAL catalogue resolves typed **Tomba** to **Tombi!**, which fails exact US PriceCharting title lookup
- [x] Map UK `Tombi!` to US `Tomba!` for US PS1 Marketplace API and display only, preserving canonical catalogue ID and REVIEW-only discipline
- [x] Show US REVIEW coverage label rather than misleading PALScout-deep region identity
- [x] Add US naming regression coverage and full green [CI 38583899146](https://github.com/channel9ch9-source/retronomad/actions/runs/38583899146)
- [ ] Manually re-run [Deploy app to Cloudflare](https://github.com/channel9ch9-source/retronomad/actions/workflows/deploy-cloudflare.yml) on main, then live-search US PS1 Tomba!, verify real offers/links
- [ ] Later expand curated regional marketplace title mapping (e.g. UK vs US names) with source-confirmed aliases, not naive global renaming


### Real US PriceCharting card visually confirmed by user — 14 October 2026

- [x] [Corrected Cloudflare deploy 38585003573](https://github.com/channel9ch9-source/retronomad/actions/runs/38585003573) green
- [x] First real nonfixture listing displayed on live https://grailraven.com/search: **Tomba! US PS1**, 1 PriceCharting offer, **USD 134.00**, seller CIB/condition wording, seller photograph, source linkback, REVIEW state
- [x] Correct US regional title display, while canonical European `Tombi!` remains preserved
- [ ] Check a wider set of titles from prior benchmark (e.g. `Suikoden II` PS1, `Illbleed` Dreamcast) to validate multiple-game usefulness and offer diversity; 30s global query gap, 4 unique queries/client/15min
- [ ] Audit API price semantics against webpage: prior seller page showed `$134 including $5 shipping`, public UI incorrectly asserts `item-only` and `USD prices exclude shipping` without independent basis. Amend to neutral **listed price**, destination shipping **unverified**, and add regression test before next deploy.
- [ ] Audit maximum product variants (current top **2**) and up to **12** displayed offer cards; clearly distinguish source scarcity from search truncation


### Inventory-provider feasibility — desk research 14 October 2026

- [x] Evaluate concrete UK and US original preowned retro inventory retailers rather than adding outbound marketplace-search shortcuts
- [x] **Chillout Games / Retro-Games** identified: one retailer, genuine item photos, original/Platinum/region/completeness item details, high UK PALScout fit; no feed or commercial republication rights established
- [x] **eStarland** identified: US retro game retailer with PS1/PS2/Dreamcast preowned inventory and condition choices; supplier-supplied stock photos may not prove physical edition; no authorised data feed yet
- [x] Confirm Awin and Webgains publisher feed mechanisms exist but no suitable original physical retro-game participating merchant's stock has been verified; avoid irrelevant digital gaming catalogue
- [x] Feasibility memo: `INVENTORY_PROVIDER_FEASIBILITY_2026-10-14.md`
- [ ] Obtain user's approval for short inquiries to Chillout Games and eStarland; do not send unapproved messages
- [ ] Verify partners will supply authorised current offer-level fields and allow commercial display/deep links/images/cache and specify fees/referral arrangements
- [ ] Benchmark 20 collector-target queries in authorised sample feeds; record exact region, edition, CIB, real in-stock count, source refresh, shipping limitations and overlap
- [ ] Integrate second source **only** if accuracy and commercial terms justify the engineering cost


### Inventory provider initial outreach completed — 14 October 2026

- [x] Owner sent the first authorised data-access enquiry to Chillout Games (UK, PAL and imported originals)
- [x] Owner sent the second enquiry to eStarland (US, NTSC-U originals) via business-development contact, because affiliate enquiry linked to a registration page
- [ ] Await written responses and evaluate authorised inventory feed, rights, availability refresh and commercial terms; follow up after 5–7 working days if no answer
- [ ] Research other original physical retro retailer candidates in parallel, without scraping or assuming feed availability
- [ ] Prepare small region/edition/CIB-sensitive test set and integrate only once a source passes access + inventory-value gates


### Second inventory sourcing round and coverage benchmark — 14 October 2026

- [x] Identify next high-fit retro shop with a published partner programme: **RetroFix / MyRetroFix** (UK with PAL, NTSC-U and NTSC-J item listings), official https://myretrofix.co.uk/partner/ ; still no rights to feed/display
- [x] Cross-check actual individual in-stock RetroFix Dreamcast PAL and US CIB product examples with condition/region fields; its programme offers affiliate referrals but is not confirmation of an item-data feed
- [x] Backup US candidate **Lukie Games** verified product pages, including an NTSC Tomba Game Only record (FILTERED for CIB), feed/affiliate rights unverified; lower-priority **Retro Console Store** affiliate 5% has no proven feed or stock coverage
- [x] Create stable, diverse 20 collector search **benchmark template** `INVENTORY_COVERAGE_BENCHMARK_V1.md`, crossing original vs reissue, physical regions and disc/manual, for future authorised sample inventory
- [ ] User chooses whether to send third partnership enquiry to RetroFix (`info@myretrofix.co.uk`) asking specifically about allowed read-only item-level feed, image/data reuse and refresh, *before* affiliate sign-up
- [ ] Wait for actual Chillout Games and eStarland replies; do not count nonexistent partner feeds as in-progress integrations
- [ ] Run 20-game inventory coverage test only when a partner gives authorised sample, and score **new relevant copies**, not catalogued games or search links


### Three retailer data-feed enquiries sent — 14 October 2026

- [x] Chillout Games partnership enquiry sent by owner
- [x] eStarland business-development inventory partnership enquiry sent by owner
- [x] RetroFix / MyRetroFix inventory + affiliate data rights enquiry sent by owner (`info@myretrofix.co.uk`)
- [ ] Await provider replies. No supplier API/feed permissions or contracts yet; use `INVENTORY_COVERAGE_BENCHMARK_V1.md` when an authorised sample is supplied
- [ ] Follow up politely after approximately 5–7 working days without reply, if appropriate


### IGDB partner Data Dump metadata preflight — 14 October 2026

- [x] Confirm documented IGDB daily dump endpoint API and five-minute signed URL; no credentials or signed URLs in repository
- [x] Extend existing `Check IGDB Data Dumps` workflow to fetch required **CSV schema metadata** for games/release_dates/covers/alternative_names, without downloading licensed data
- [x] Check essential fields and emit safe aggregate `igdb-data-dump-access.json` report; block on missing fields/schema drift; upload artifact even when schema review needed
- [x] Add fixture tests guarding metadata checks and avoiding signed URL leakage; docs `IGDB_DUMP_SCHEMA_PREFLIGHT.md`
- [ ] User manually triggers [IGDB dump preflight](https://github.com/channel9ch9-source/retronomad/actions/workflows/igdb-data-dump-check.yml) using existing secret-gated Actions workflow, share green/red and readiness flags
- [ ] Design/develop read-only fixture-tested CSV relational importer only after real schema review; compare with proven 8,433-row API-backed dry candidate
- [ ] Await and review actual IGDB DocuSign agreement, preserve commercial promotion gate until signed/accepted and conditions recorded


### IGDB CSV offline importer foundation — 15 October 2026

- [x] User manually ran data-dump schema workflow: [run 38743846480](https://github.com/channel9ch9-source/retronomad/actions/runs/38743846480) success, 79 endpoints, four required CSV schemas READY
- [x] Commit bounded streaming CSV parser, strict array/reference and platform-specific year parsing (`shared/igdb-dump-csv.js`)
- [x] Build cautious games/release_dates/covers/alternative_names join across explicitly verified PS1/PS2/Dreamcast IDs (`shared/igdb-dump-relations.js`)
- [x] Add private, local-only, explicit-opt-in CSV preview CLI emitting just aggregate counts; never licensed rows or presigned S3 URLs (`scripts/igdb-dump-local-preview.mjs`)
- [x] Regression-test multiline quoted CSV, chunk splits, date/alias/cover joins, malformed structures and fail-closed labels; [validation 38744792902](https://github.com/channel9ch9-source/retronomad/actions/runs/38744792902) passed
- [x] Describe runbook, missing table joins, legal and no-publication gate in `IGDB_CSV_RELATIONAL_DRY_RUN.md`
- [ ] **Real private CSV shape compatibility**: validate IGDB's current array/null encodings, game_type numeric refs and timestamp format without publishing a row
- [ ] Add game_types relation and other full-API metadata as needed to maintain safe inclusion/exclusion and preserve all 100 PALScout seed identities
- [ ] Compare CSV importer against existing 8,433-game API dry-run before any promotion; wait for signed IGDB legal agreement


### IGDB complete real CSV nine-table relationship test PASSED — 15 October 2026

- [x] Partner-enabled real dump format sampled privately: [format probe 38777510750](https://github.com/channel9ch9-source/retronomad/actions/runs/38777510750), all 9 CSV schemas/formats parsed, brace arrays and ISO-like dates confirmed
- [x] Correct safe `LONG[]` brace parsing, zero-valued `game_types` ref, and corresponding regression fixtures; no general loosening of ID validation
- [x] Connect four initial tables + five missing metadata tables (`game_types`, `platforms`, `genres`, `involved_companies`, `companies`), including company role flags and strict platform ID checks
- [x] **FULL REAL PRIVATE RUN SUCCESS**: [Actions 38779044747](https://github.com/channel9ch9-source/retronomad/actions/runs/38779044747) processed 493 MiB, 382,264 games, 8,722 three-platform game records; 8,235 include candidates, 278 review, 133 non-base exclusions, 76 version exclusions; 0 missing type/genre/company relations
- [x] Temporary licensed CSV files deleted; no provider raw rows, source URLs or secrets published, no canonical/D1/artwork changes
- [x] Full result memo `IGDB_REAL_CSV_VALIDATION_2026-10-15.md`
- [ ] Privately compare complete CSV importer to existing 8,433-game API-based candidate: dedup/title/version filter parity, PALScout 100-seed identities, explicit regional mappings and collision/unknown handling
- [ ] Obtain/review IGDB DocuSign agreement; activate approved catalogue only once commercial rights and public attribution/artwork terms are verified


### IGDB real nine-table validation reconfirmed / next parity gate — 15 October 2026

- [x] **LATEST owner-run private CSV audit green**: [GitHub run 38781329561](https://github.com/channel9ch9-source/retronomad/actions/runs/38781329561) on `cacda59e3e8c`; all regression, real data and safe-artifact stages passed
- [x] Real full private data report: 382,264 game rows scanned, 8,722 attached game identities across launch platforms, 8,235 type candidates, 278 REVIEW, 133 EXCLUDE_NON_BASE, 76 EXCLUDE_VERSION; zero unresolved game-type, genre or company-reference relationships
- [x] Confirm earlier nine-dump real CSV validation 38779044747 and data-safe documentation in `IGDB_REAL_CSV_VALIDATION_2026-10-15.md`; no CSV rows, download signatures or artwork shipped to site/repository
- [ ] **Next priority:** private CSV versus API candidate parity reconciliation (8,235 type-eligible provider records versus 8,433 canonical API-based game/platform rows; not directly comparable until normalization), regional aliases/mappings, platform duplicates, collision gates, 100 PALScout seeds; aggregate-only QA
- [ ] Wait for actual IGDB DocuSign agreement and check attribution/artwork/caching restrictions before authorising any public catalogue promotion


### Next private IGDB catalogue parity gate — implementation ready 15 October 2026

- [x] Inspect confirmed 9-table CSV run and API import/dedup/filter/seed architecture before comparing non-equivalent counts
- [x] Add private aggregate-only comparator for per-platform IGDB IDs, eligible Main Game group winners, held same-title collisions, category exclusions, 100 PALScout identities, nine explicit mappings, aliases and release-year drift
- [x] Add synthetic 100-seed and cross-platform/alias/type/dedup/privacy regression tests
- [x] Add a **new opt-in, non-deploying manual workflow** [Private IGDB CSV/API parity](https://github.com/channel9ch9-source/retronomad/actions/workflows/igdb-private-catalogue-parity.yml) that regenerates the API candidate privately on the same runner and deletes all provider row-level files
- [x] Document privacy controls, fail-closed categories and operator runbook in `IGDB_CATALOGUE_PARITY_V1.md`
- [ ] Owner runs private CSV/API parity workflow on main **once CI is green**, then review aggregate `PARITY_PASS`, `REVIEW_REQUIRED` or `RUN_FAILED_REVIEW_NEEDED` result
- [ ] If discrepancies, determine snapshot drift vs title/version filter vs seed/collision logic using private counts; do not change public catalogue without evidence
- [ ] Review/sign IGDB legal agreement before enabling commercial approval or deploying full catalogue/artwork

**No production deployment from parity workflow.** Historical 8,433 API entries and CSV 8,235 eligible provider identities are not numerically equivalent before per-platform normalisation. The latest 9-table full CSV audit itself passed.


### First CSV/API parity run red; root cause corrected — 15 October 2026

- [x] First private parity owner-run [38783788562](https://github.com/channel9ch9-source/retronomad/actions/runs/38783788562): real nine-table CSV and synthetic tests passed; parity correctly returned REVIEW_REQUIRED but mistakenly counted **8,362 historical BASE_ONLY canonical rows as changed PALScout seeds**, due to using the existing full repository canonical catalogue as initial seed
- [x] Identify 12 October `Promote canonical catalogue` commit: `catalogue/base-catalogue.json` is no longer just 100 launch seeds (contrary to some stale handoff descriptions)
- [x] Correct private run to recreate API candidate using only 100 PALSCOUT_DEEP records, restore the full original file in `finally`, and regression-test this exact 8,362-base record failure; [fixed-code CI 38784894662](https://github.com/channel9ch9-source/retronomad/actions/runs/38784894662) green
- [ ] Owner reruns [private IGDB CSV/API parity](https://github.com/channel9ch9-source/retronomad/actions/workflows/igdb-private-catalogue-parity.yml) on main to obtain **actual corrected parity verdict**
- [ ] Investigate any post-fix CSV/API one-reference, alias, selected-record or snapshot discrepancies using aggregate counts
- [ ] Independently reconcile previous repository canonical full-promotion commit with handoff/publication/licence claims before any next IGDB public action

No production deploy or signed IGDB legal agreement as part of this parity fix.


### Private IGDB parity second red result and targeted diagnosis — 15 October 2026

- [x] [Second manual private parity run #38785556076](https://github.com/channel9ch9-source/retronomad/actions/runs/38785556076): CSV and regression stages green; corrected seed baseline 100/100 + curated mappings 9/9, API rebuilt candidate 8,377, no base title/year drift or excluded refs
- [x] Identify remaining review differences: 1 API provider ID absent from CSV, 502 API base catalogue entries with some CSV-only alternative names, 115 CSV selected platform/game pairs not in API candidate; cannot assume direct equivalence to historical 8,433 entries
- [x] Add aggregate-only diagnostic categories from API dry-import review: held same-title collision, seed ambiguity, canonical ID collision, seed-name neighbourhood, remaining unexplained selections; per-platform raw API counts and alias direction/breadth
- [x] Add **private read-only by-ID API spot-check** for only unmatched source IDs, classifying same-platform present, platform changed, no record; IDs/rows never logged, stored or uploaded
- [x] Add synthetic regression tests for redaction, held ambiguity, alias direction and unmatched-ID recheck
- [ ] Confirm latest main CI green, then manually rerun [private parity workflow](https://github.com/channel9ch9-source/retronomad/actions/workflows/igdb-private-catalogue-parity.yml) once to obtain reason-bucket counts
- [ ] Diagnose unaccounted matched-platform API IDs and decide whether importer paging/holds are responsible; maintain REVIEW_REQUIRED until explained and safeguards intact
- [ ] IGDB DocuSign agreement still needs receipt, review and signing before any further licensed public promotion

No public deployment, D1 changes, artwork, commercial gate changes or new provider subscription.


### Third CSV/API parity diagnostic: holds accounted for — 15 October 2026

- [x] Read owner-run [private parity 38790005402](https://github.com/channel9ch9-source/retronomad/actions/runs/38790005402) complete aggregate: 8,377 API candidate entries; 100/100 seed identities; 9/9 curated mappings; zero matched base title/year/alias drift and excluded-game reference mistakes
- [x] Explain the 115 CSV-selected entries missing in API candidate: **114 tracked seed-ambiguity review holds** + **1 CSV identity absent from live API by-ID query**
- [x] Explain **1** API-only game/platform reference: present with same platform in live API but not daily CSV; PS2/Dreamcast raw API/CSV count shifts align with small potential snapshot differences
- [x] Correct earlier 502 aliases false-positive; normalized canonical/self-name handling shows 0 substantive aliases missing
- [x] Implement strict evidence-qualified `RECONCILED_WITH_REVIEW_HOLDS` verdict alongside exact `PARITY_PASS`, without removing any held candidates or weakening 100-seed/9-mapping safety; unsafe/unaccounted/source-unavailable cases remain red
- [x] Add synthetic negative regressions for source lookup failure, altered platform, unexpected volume of mismatches, held ID collision and seed/mapping/title/year/alias regression
- [ ] Optionally verify fresh private reconciled verdict after new provider snapshot or relevant importer changes; **do not ask owner to rerun full nine CSVs merely to turn an understood red run green**
- [ ] Preserve 114 held seed-ambiguous provider records in private review queue; no automatic catalogue insertion
- [ ] Independently resolve IGDB DocuSign terms/publication rights and contradictory October 12 canonical promotion versus public-site status before any full catalogue promotion, artwork or live deployment


## 15 October 2026 — actual public publication verified by Actions records

> **CRITICAL status correction (15 October 2026):** The full IGDB-backed canonical catalogue was already published on 12 October via [successful promotion run 38300719987](https://github.com/channel9ch9-source/retronomad/actions/runs/38300719987). Dataset `cat-455202e6a4daca830a8b`: **8,462 games** (PS1 3,727 / PS2 4,030 / Dreamcast 705), committed in `fc958b5`, activated in remote D1 and deployed to Cloudflare. [Successful production build/smoke 38585003573](https://github.com/channel9ch9-source/retronomad/actions/runs/38585003573) deployed the same **8,462** on 14 October. Therefore older assertions that only 100 PALScout games are publicly served are **incorrect**. The 100 is the protected PALScout-deep subset. The promotion's `IGDB_COMMERCIAL_APPROVED=true` was observed **on 12 October only**; signed agreement and present flag state remain unverified. See [IGDB_PUBLICATION_AUDIT_2026-10-15.md](IGDB_PUBLICATION_AUDIT_2026-10-15.md). **No further public promotion or rollback without licensing assessment and explicit authorisation.**

**Owner decision (15 October):** preserve the already-published 8,462-game catalogue under IGDB's written go-ahead to proceed integrating its API/data while legal prepares the DocuSign agreement. Do not perform a 100-game rollback or adjust the existing approval flag. Await the DocuSign terms for review, keep existing review holds, and continue private testing. Older provisional rollback suggestions are superseded.


### Next product milestone: truthful live offers and wider real listing coverage — 15 October 2026

- [x] Correct PriceCharting public browser cards and server payload to say **USD listed price**, not falsely assert **item only** or **shipping excluded**. Destination delivery remains unverified; real vendor API field composition not conclusively established.
- [x] Add regression tests in `tests/marketplace-regional-title.test.mjs` and `tests/pricecharting-public.test.mjs`; [GitHub CI run 38810385509](https://github.com/channel9ch9-source/retronomad/actions/runs/38810385509) green.
- [ ] Deploy revised browser/server wording only in the **next user-approved regular Cloudflare deployment**; this step modified GitHub only, not the public website, D1, IGDB data, partner variables, subscriptions or legal state.
- [ ] Run a modest diversity sanity check of currently live PriceCharting US stock using previously selected **Suikoden II (PS1)** and **Illbleed (Dreamcast)**; log *actual offers*, REGION and REVIEW uncertainty, no fabricated postage, no coverage generalisation from single title.
- [ ] Await Chillout Games / eStarland / RetroFix partner responses, then use prepared 20-intent **inventory coverage benchmark** against any authorised sample feed to prioritise a second source. No unauthorised retailer scraping or invented inventory.
- [ ] Review the PriceCharting single-subscription renewal/cancellation decision already recorded for November and avoid automatic new paid sources; IGDB DocuSign outstanding while expanded catalogue retained at owner's instruction.


### Public offer smoke after approved production deploy — 15 October 2026

- [x] Owner ran [successful production deployment 38812129004](https://github.com/channel9ch9-source/retronomad/actions/runs/38812129004); all **132 tests passed**, production smoke passed, and **8,462-game index** retained
- [x] Neutral USD listed price and delivery-unverified UI and server response are now deployed (supersedes preceding "not yet deployed" roadmap entry)
- [ ] Owner verifies **Suikoden II PS1** and **Illbleed Dreamcast** live public US search results, offer counts/links and REVIEW/price/postage wording; respect 30-second global cooldown, allow for 5-minute cache, and avoid assuming private 4-variant test equals public 2-variant query
- [ ] If either previously positive title has zero public offers, inspect exact matched product variants and live provider response before changing search logic; keep seller data/tokens private
- [ ] Once public search's usefulness is verified, assess any authorized reply from three prospective stock feed partners (Chillout Games, eStarland, RetroFix) and incremental 20-intent coverage. No new unapproved paid commitment.


## 15 October 2026 — Third real US Marketplace offer verified + explicit Search refresh control

Owner manually confirmed **one live PriceCharting REVIEW candidate** in GrailRaven Search for **Suikoden II (PS1, US)** after pressing Enter, and then **one live candidate for Illbleed (Dreamcast, US)**. Together with Tomba! (PS1, US) earlier, this establishes successful public listing search on three individual titles across PS1/Dreamcast. This is not an exhaustive coverage metric; physical release, seller condition and shipping remain unverified.

**Root cause of earlier UX confusion:** Changing `regionUs` on the existing selected game did not rerun `runSearch()`; the page kept showing a stale `PALScout evidence ready` panel and `Live listings not connected yet` until pressing Enter. No backend or PriceCharting provider failure.

**Source-only upgrade prepared, not production-deployed:** [commit eb802202](https://github.com/channel9ch9-source/retronomad/commit/eb80220276157f770683e95eff9173f5493c32e6) exposes existing `#searchBtn` as an obvious `Search listings` action and adds a dirty-result invalidation mechanism for changes to platform, region, filters, English-only toggle and Reset. Old offers and selection are cleared, the page explicitly instructs clicking Search listings / pressing Enter, and in-flight US requests are aborted when criteria change or the user starts typing. No provider requests are made automatically when a filter changes; repeat clicks while one search is running are disabled. [Synthetic and contract tests commit e12240a](https://github.com/channel9ch9-source/retronomad/commit/e12240a6354b7b3090055a4ea3da64721937ef5b) and [main CI 38813619040](https://github.com/channel9ch9-source/retronomad/actions/runs/38813619040) green.

**Next step:** Request the owner to run the usual manual [Deploy app to Cloudflare](https://github.com/channel9ch9-source/retronomad/actions/workflows/deploy-cloudflare.yml) on main, then verify: choose US, search Suikoden II PS1, switch UK or platform, confirm stale offer disappears and explicit refresh message appears, then click Search listings (US again) to fetch real offers; allow 30-second global query cooldown. No change to IGDB's 8,462-game published catalogue, D1 active dataset or approval flag is intended. IGDB DocuSign and three retailer partner replies still pending.


## 15 October 2026 — owner verified deployed Search refresh UX

Owner ran [Deploy app to Cloudflare #38814200466](https://github.com/channel9ch9-source/retronomad/actions/runs/38814200466) **green** on main: 135 passed / 0 failed, 8,462 canonical games, deployment and live production smoke succeeded. The owner then **personally confirmed in a real browser** the visible **Search listings** button, filter-change refresh message, and removal of the previous US PriceCharting result when switching to UK PAL. This completes the Search-refresh UX milestone; no further deployment or retest requested for this work.

**Next product priority:** independent authorised *live inventory coverage*, not more search-button patches or another IGDB parity rerun. Existing exploratory PriceCharting US stock: the owner has now confirmed one live result each for Tomba! PS1, Suikoden II PS1 and Illbleed Dreamcast; all remain REVIEW pending seller evidence. The three *initial* retailer feed enquiries to Chillout Games, eStarland and RetroFix were sent on 14 October. **Wait for responses** rather than following up one day later; no one has yet granted a feed, item-photo display licence or fresh partner authorisation. For any positive reply, assess API/CSV/XML sample, stock freshness, editions/regions and CIB, terms and economics, then measure the incremental in-stock correct-copy coverage against `INVENTORY_COVERAGE_BENCHMARK_V1.md` before integrating or spending. Preserve user-approved 8,462-game public catalogue and keep IGDB DocuSign review pending.


## 16 October 2026 — private authorised retailer feed intake READY, awaiting actual partner sample

**COMPLETED (repo source only, not deployed):** Private/offline CSV+JSON partner-inventory intake tool with fixed 20-target scorecard. Code: `shared/retailer-feed-benchmark.js`, CLI `scripts/retailer-feed-benchmark.mjs` (`npm run retailer:benchmark:private -- --feed=... --mapping=... --rights=... --out=...`), synthetic regression suite `tests/retailer-feed-benchmark.test.mjs`; runbook: [RETAILER_FEED_INTAKE_V1.md](RETAILER_FEED_INTAKE_V1.md). User authorized **engineering preparation**, not an unlicensed import, launch or subscription.

Safeguards: must supply actual human-confirmed permission record (source data access, private benchmarking, agreement reference, expiration and exact link-domain allowlist) **before reading** any local partner CSV/JSON rows; schema mappings are explicit and validated, malformed CSV rejected, secure offer URLs/fresh available stock/7-day updates required, IDs deduplicated. Fixed GR01–GR20 UK/US alias, edition, CIB, loose, reproduction and country traps. Every plausible listing stays **REVIEW** and each false variant **FILTERED**; **0 MATCH** without per-copy proof. Aggregate-only 20-query JSON omits seller details, listing IDs, raw rows, prices, URLs, permission evidence and secrets. Private local sample and report directories gitignored. Offline module explicitly removed from `dist/public/shared` with a regression test. No Cloudflare, D1, IGDB, live pricing, partner access or retailer outreach changes.

**BLOCKED BY EXTERNAL REPLIES:** No Chillout Games, eStarland or RetroFix retailer feed licence/sample confirmed. Do not invent rights, copy site listings, auto-enable public inventory, rerun full IGDB dump for this task, or pay for more providers. On a relevant retailer response, first review their *actual* terms and sample schema. Then configure private allowed domains/column map and run tool against a **written-permissioned** small sample, comparing additive in-stock correct-copy candidates and economics. If response has no download rights, negotiate terms or stop; no scraping fallback.


## 16 October 2026 — offline retailer feed E2E dry run green; waiting on actual partners

Owner confirmed **no replies yet** from Chillout Games, eStarland or RetroFix, and prefers to wait until next week rather than chase them immediately. No rights or sample feed has been received. Avoid writing or using a scraper or pretending inventory exists.

Prepared and executed an end-to-end **fully synthetic** local CSV/JSON dry run via `tests/retailer-feed-cli-e2e.test.mjs` (real `scripts/retailer-feed-benchmark.mjs`, mocked stock/manifest, temp files); successfully checked GR01–GR20 candidate counts, wrong markets/reissues/loose, sold-out, stale, duplicate, unapproved domains, strong review-first rules, redacted reports/console, no report overwrite, and no public payload. Added optional `--synthetic-fixture=true` marker to report `fixture:true`; it does **not** bypass rights gates. All actual partner records continue to require written authorisation, exact host allowlist, mapped actual columns and expiring rights. Documented in `RETAILER_FEED_INTAKE_V1.md`. [Green CI run 38945239126](https://github.com/channel9ch9-source/retronomad/actions/runs/38945239126); early test failure due to miscounting two deliberately excluded Silent Hill variants was corrected and then passed.

**Status: private feed tool technically ready for authorised sample, blocked on incoming replies.** No deployment; the full 8,462 public IGDB catalogue and PriceCharting REVIEW service remain unchanged. Next step when someone replies: review actual licence/caching/affiliate/photo/feed permissions, then run a small private sample and evaluate incremental 20-intent stock coverage. In absence of replies, consider a *single courteous follow-up after an appropriate interval*, not an immediate repeat message.

## 17 October 2026 — income-first roadmap priority; partner feed replies pending

Owner reaffirmed GrailRaven's goal of becoming a **reliable income-producing collector business**, not a feature-building exercise. **No revenue is currently established.** See [BUSINESS_DIRECTION.md](BUSINESS_DIRECTION.md) for the complete financial-success decision.

- [x] Private written-permission-gated CSV/JSON retailer intake and fixed 20-intent coverage benchmark prepared, synthetic E2E green. Do **not** rebuild or treat synthetic stock as live inventory.
- [ ] **Next external dependency:** Await Chillout Games, eStarland and RetroFix responses to 14 October enquiries; as of latest owner update, no approved sample/feed rights. Do not chase prematurely, scrape, bypass eBay access restrictions or invent data.
- [ ] Upon positive reply, review exact rights, stock freshness, API/feed schema, region/edition/completeness, media usage, link/affiliate terms and economics; run private authorised feed sample against existing benchmark. Integrate only when measurable additional accurate live-stock utility and permissions justify it.
- [ ] When real **Search -> Filter -> Compare -> Alert** utility is credible, evaluate acquisition/SEO/community feedback, meaningful searches, Saved Hunts, repeat use, listing/alert clicks and real collector demand.
- [ ] Validate monetisation, not just feature completion: provisional ~£3.99/month Collector hypothesis; **first paying user -> £100/month recurring -> sustainable net monthly profit** after costs. No arbitrary deadline.
- [ ] Keep existing 8,462-game IGDB catalogue and PriceCharting REVIEW service as documented; IGDB DocuSign still pending. No auto-renewal of Legendary, new paid source, marketing launch, Cloudflare/D1/IGDB flag change or deployment authorised by this planning note.

**Rule:** prioritise acquisition, retention, real willingness to pay, defensibility and cost control. Preserve owner's financial stability while pre-revenue.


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


## 19 October 2026 — AI competition and licensing-safe B2B optionality recorded

Strategic reference: [AI_DIFFERENTIATION_AND_DISTRIBUTION.md](AI_DIFFERENTIATION_AND_DISTRIBUTION.md). **Four hypothesised moats:** verified exact physical releases; authorised cross-marketplace inventory; genuinely continuous exact-copy hunts/alerts; specialist independently validated release evidence plus appropriately licensed pricing. Generic title lookup, price comparisons or a chat interface alone are not defensible.

**Now, in priority order:**
- [ ] Keep inventory access as the immediate business bottleneck: await written partner responses and privately benchmark correct-copy UK/US stock against the fixed 20-intent test (rights-gated feed intake already complete).
- [ ] Expand trustworthy release evidence and preserve honest MATCH / REVIEW / FILTERED with documented provenance, not misleading inflated “verified” coverage.
- [ ] Complete authorised Search → Filter → Compare → Alert and test its accuracy/collector usefulness against AI shopping and native marketplace tools on the same real targets.
- [ ] Validate meaningful collector retention and willingness to pay before building broad new channels.

**Later only, after consumer utility evidence:**
- [ ] Audit upstream provider terms, field-level provenance, first-party intellectual property and sublicensing/third-party display rights for any paid B2B service.
- [ ] Interview prospective retailer/agent-tool buyers; confirm an actual paid problem before building an API.
- [ ] Pilot a narrow authenticated release-verification API with rights-cleared data for 1–2 customers; measure matching precision, conversion, referrals and net margins.

**Messaging:** “Find the right copy. Know why it matches.” Treat as positioning/aspiration, not proof every listing is verified. B2B could generate metered API income, retailer SaaS and permissioned referrals; it is **not** an integration, contract or guaranteed AI recommendation source today. No Cloudflare/D1/IGDB change, scraping, new spend, marketing launch or provider sublicensing is approved by this note.


## 19 October 2026 — confirmed reusable-core decision: Collectors first, Intelligence later

**Owner decision:** Preserve a **single provider-independent physical-release verification/evidence core** that can serve the collector website, Listing Checker, Saved Hunts and future rights-cleared commercial clients. Do not fork classifier logic into separate frontend/marketplace/AI-specific engines. See [AI_DIFFERENTIATION_AND_DISTRIBUTION.md](AI_DIFFERENTIATION_AND_DISTRIBUTION.md), [PRODUCT_VISION.md](PRODUCT_VISION.md), and [BUSINESS_DIRECTION.md](BUSINESS_DIRECTION.md).

**Architecture checklist to apply opportunistically during real collector feature work** (not an order to perform a risky refactor immediately):
- [ ] Keep release-identification decisions in shared/pure domain modules decoupled from provider adapter, browser DOM, Cloudflare transport and client-specific APIs; extend current shared cores rather than duplicating them.
- [ ] Ensure adapters normalise legitimately obtained listing evidence and keep provenance/freshness; the shared classifier emits `MATCH/REVIEW/FILTERED` plus reasons and missing/conflicting evidence, with browser/server fixtures and regression parity.
- [ ] Preserve field-level data rights/redistribution restrictions and privacy boundaries; never assume IGDB, PriceCharting or retailer data is sublicensable via a future paid API.

**Phase A — GrailRaven for Collectors (primary):**
- [ ] Use existing rights-gated intake when written-authorised Chillout Games/eStarland/RetroFix feed samples arrive; measure additional real, relevant exact-copy inventory. No unlicensed scraping or premature chasers.
- [ ] Deepen independent physical-release evidence and trustworthy exact-copy checks without inflated verified-coverage claims.
- [ ] Complete valuable licensed `Search → Filter → Compare → Alert`, then measure collector repeat use, accuracy and willingness to pay.

**Phase B — GrailRaven Intelligence (serious later opportunity, not a launch commitment):**
- [ ] At an appropriate inexpensive point, interview prospective retailer/collector-app/AI-tool customers about a *demonstrable* release verification problem and payment willingness; this discovery can overlap Phase A.
- [ ] Before any B2B product, audit first-party vs upstream data rights, permitted output/caching/sublicensing, privacy and commercial economics; design an isolated authenticated, rate-limited verification boundary that invokes the same shared core.
- [ ] Only after customer evidence, test a narrow rights-cleared paid/private API or embedded verification pilot with 1–2 willing businesses. Explore metered requests, B2B subscriptions, embedded/white-label tools and approved referral models, with net margin and attribution measurement.

**Guardrail:** No new live API, independent enterprise backend, production deployment, data-sharing promise, provider spend or changes to IGDB/Cloudflare/D1/marketplace permissions are authorised by this roadmap record.


## 22 October 2026 — strict IGDB compliance is a release-blocking requirement

Owner has explicitly made **extremely careful IGDB/Twitch contract compliance** a standing development priority given the potentially severe personal financial impact of legal costs. Read and apply [IGDB_CONTRACT_COMPLIANCE_GUARDRAILS.md](IGDB_CONTRACT_COMPLIANCE_GUARDRAILS.md) **before any IGDB-related production change**. The checklist is a BLOCKING rights/attribution/marketing/privacy/contract-status gate, not optional polish.

- [ ] Confirm provider licensing and original-vs-third-party data/cover-art rights for each integration or public display, preserve field provenance and no IGDB-derived B2B sublicensing by assumption.
- [ ] Verify existing build-injected IGDB credit on the actual generated and live pages **and all relevant page types**, not only source HTML; update/agree attribution as needed.
- [ ] Preserve REVIEW uncertainty, existing image publication gates, protected auth/private information and approved partner access controls.
- [ ] On a complaint/takedown, preserve evidence, promptly investigate/contain, and respond to any applicable deadline. **No guaranteed cease-and-desist grace period**; takedown does not automatically settle prior infringement or claims.
- [ ] Do not record licence as fully executed until confirmed, or publicly commit contract/signature/ClientID/personal details.

No website change or deployment is authorised by this documentation-only update.


## 17 November 2026 — precision and defensive matching work merged; deploy pending

- [x] Fix original-edition false positive: default PALScout `Original / not flagged` is only absence of a flag and now stays `REVIEW` for original/budget-allowed hunts. Explicit unofficial copy descriptions filtered. [PR #2](https://github.com/channel9ch9-source/retronomad/pull/2).
- [x] Fix false £0 delivered cost: null/blank/invalid values no longer satisfy price ceilings or appear as zero in monitoring history. [PR #2](https://github.com/channel9ch9-source/retronomad/pull/2).
- [x] Fix CIB false positive: `incomplete` and contradictory completeness wording cannot pass a CIB check because it contains `complete`; appropriate manual-optional policy preserved. [PR #3](https://github.com/channel9ch9-source/retronomad/pull/3).
- [x] Synthetic regression tests and GitHub CI/build green. No live deploy, catalogue promotion or data-provider access was performed.
- [ ] Owner-approved Cloudflare deploy **only after** reviewing public Search/Listing Checker/Saved Hunt behaviour and continuing compliance checks. This is NOT automatically authorised.
- [ ] Next: offline authenticity/provenance and no-game/case-only contradiction benchmarks, plus adapter-specific verification of delivered price semantics. See [MATCHER_ACCURACY_HARDENING_2026-11-17.md](MATCHER_ACCURACY_HARDENING_2026-11-17.md).


## 17 November 2026 — physical-copy seller-claims gate and non-game exclusions (PR #4)

**Status: merged into `main`, NOT deployed.** [PR #4](https://github.com/channel9ch9-source/retronomad/pull/4) merged as `13a468a6f221338932251afefb91fed274c72729`. Synthetic regression and full app validation passed at [GitHub Actions run 44139039031](https://github.com/channel9ch9-source/retronomad/actions/runs/44139039031) (**168/168 tests**, build and syntax checks green).

- **Actual copy evidence remains unverified:** `shared/palscout-core.js` now marks its own listing classification with `physicalCopyEvidence: "SELLER_CLAIMS_UNVERIFIED"`, because extracting a serial, release-market, UK packaging description, CIB claim or photo claim from the listing and comparing it against reference material does **not** prove the seller's physical item. The shared matcher returns `REVIEW` for these PALScout results unless a hard contradiction yields `FILTERED`. This also prevents false MATCH alerts in the server monitor when using PALScout-only candidate details. `High` identifier recognition is not a first-party physical-copy certification. This does not guarantee all external data is true or that every manual classification passed into the matcher is authentic.
- **Non-game and empty-box protection:** Explicit `CASE_ONLY`, `MANUAL_ONLY`, `MAGAZINE_DEMO` and similarly marked non-game items are `FILTERED` even when a buyer chooses `completeness=any`. PALScout now detects more clear "no game"/"disc not included"/empty-box language. Loose playable discs remain eligible to be considered when the customer allows them, but still REVIEW without independent copy verification.
- **Missing disc specificity preserved:** PALScout now carries `missingGameDisc=true` when the listing explicitly says a game disc is missing, rather than losing this fact when normalising completeness to `incomplete`. The matcher filters explicit missing-disc items even for `completeness=any`; generic incomplete descriptions with no identified missing game disc stay REVIEW when any completeness is selected.
- **Testing:** `tests/physical-copy-evidence-guard.test.mjs` contains deliberately synthetic supplier claims, contradictory CIB/no-game details, item-only listings, missing discs, acceptable loose discs, and Saved Hunt gating. No provider calls, data import, catalogue mutation, subscription change, D1/Cloudflare modification or live publication took place.

**Important next engineering step:** Build a provider-independent **first-party physical-copy verification workflow** before any MATCH elevation. Decide what objective evidence is necessary (actual item photos of label/reverse/inserts, item-specific serial/EAN confirmation, mandatory condition/completeness checks), how it is manually reviewed, who records review outcomes, provenance, freshness and auditability, and how to prevent user/provider-controlled fields from granting themselves verified status. Until that is rigorously implemented and tested, treat supplier claims as REVIEW; do not 'temporarily' bypass the gate for commercial alerts. Also audit external partner-specific delivered-price field semantics before treating `total` as shipping-inclusive. No permission to sublicense IGDB, PriceCharting or marketplace records is implied.

**No deployment authorised:** code changes are committed to main, but the public grailraven.com site remains on the previous Cloudflare deployment until the owner requests one and predeployment/licence checks pass.


## 17 November 2026 — independent physical-copy verification v1 DESIGN / offline checklist shipped

- [x] Formal, provider-independent design in [PHYSICAL_COPY_VERIFICATION_V1.md](PHYSICAL_COPY_VERIFICATION_V1.md). It separates catalogue identity, release identity and seller-specific actual copy verification; sets item-photo, expected-disc-count, rights, manual reviewer, provenance/expiry and user-facing uncertainty standards. **Verification service is not live or functional yet**.
- [x] Pure, offline metadata-only checklist `shared/physical-copy-review-core.js` and synthetic adversarial tests `tests/physical-copy-review-core.test.mjs`, merged via [PR #5](https://github.com/channel9ch9-source/retronomad/pull/5) as `f81c0002bfcea60ac01fc33823c5100c51970624`. [PR validation green](https://github.com/channel9ch9-source/retronomad/actions/runs/44148786153): **180/180 tests**, syntax checks and Cloudflare build pass. Checklist cannot return MATCH, approve seller claims or send verified alerts even when all photo slots are present.
- [x] No real photos, user accounts, supplier feeds, provider APIs, IGDB artefacts or licences touched. **No manual Cloudflare deployment** performed. Existing published catalogue and licensing status remain unchanged.
- [ ] **Next engineering:** offline independently curated first-party release-rule fixtures (disc counts, package variants, ambiguous serials and condition/completeness rubrics). Then design a truly authenticated reviewer workflow, privileged audit ledger and rights-cleared private image intake; only after tests, legal/privacy review, provider permissions and owner approval consider real photo handling, target-specific MATCH promotion and live publishing.
- [ ] **Commercial validation:** time a small, permissioned manual-review pilot and compare error rates, review minutes and willingness-to-pay. Never promise automatic photo authenticity proof or pretend a submitted photo is the copy that will actually ship.

**Standing constraints:** no automatic trusted decision based on a vendor's `verified` flag, no self-signed approval, no service integration or production deploy without owner request; observe [IGDB_CONTRACT_COMPLIANCE_GUARDRAILS.md](IGDB_CONTRACT_COMPLIANCE_GUARDRAILS.md), field-level source rights, and the unresolved IGDB contracting-party decision.


## 17 November 2026 — four physical-release research reference cases (PR #6)

**Status: offline-only module merged to `main`; NOT deployed.** [PR #6](https://github.com/channel9ch9-source/retronomad/pull/6) was squash-merged as `ebf3d8e32e39cb1bd8b8f391331f87c7f5d5e45d`. [GitHub Actions validation green](https://github.com/channel9ch9-source/retronomad/actions/runs/44151594834): **189/189 regression tests**, smoke-script syntax and Cloudflare public-build checks.

- [x] [PHYSICAL_RELEASE_REFERENCE_STUDY_V1.md](PHYSICAL_RELEASE_REFERENCE_STUDY_V1.md) presents source-linked **research candidate**, not independently verified physical specimen, records for four classes: **Vagrant Story** (UK original PS1 packaging barcode vs shared PAL disc serial), **Silent Hill** (UK/shared PAL ambiguity, same serial/EAN in multiple countries), **Final Fantasy VII** (UK original PS1 3-disc set vs Platinum barcode), and **Silent Hill 2: Director's Cut** (PS2 UK Platinum reissue vs original; region-specific packaging identifier).
- [x] `shared/physical-release-reference-study.js` provides immutable, narrowly authored research candidates, evidence conflict/missing-detail status and fixed reference disc counts feeding the existing offline photo-slot checker. It **does not** trust caller supplied disc counts, certification or approvals. Even fully consistent records and complete photo slots are **UNVERIFIED**, never MATCH or eligible for verified Saved Hunt notifications.
- [x] `tests/physical-release-reference-study.test.mjs` tests all four, PAL ambiguity, missing third disc, conflicting barcodes/edition, duplicate disc inputs, spoofed trusted fields and non-disclosure of raw seller input.
- [x] No IGDB or PriceCharting dataset imported; no licensed images, actual retailer feed, personal data, marketplace credentials, uploads or production endpoints added. **No Cloudflare deploy, D1/data catalogue change, third-party contact or paid API was initiated.** External licence/signatory decision remains unresolved.
- [ ] **Next:** obtain rights-cleared firsthand physical specimen evidence/field provenance and editorial review for the small reference set. Public community catalogue pages support research candidates but are **not** first-party specimen proof or source reuse permission. Build versioned references and reviewer-only authenticated audit trail; do not yet elevate these offline research fixtures to production MATCH or represent them as verified releases.


## 17 November 2026 — offline reviewer-case records and invalidation workflow (PR #7)

**Status: merged into `main`, NOT deployed.** [PR #7](https://github.com/channel9ch9-source/retronomad/pull/7), squash commit `4fcced0edbdfdf9c49e15ac3a64f89195d1b5de2`. [GitHub Actions green](https://github.com/channel9ch9-source/retronomad/actions/runs/44154416846): **201/201 tests**, smoke-script syntax and Cloudflare asset build passed. Full technical and security design: [PHYSICAL_REVIEW_WORKFLOW_V1.md](PHYSICAL_REVIEW_WORKFLOW_V1.md).

- [x] Added `shared/physical-review-workflow-core.js`: **offline untrusted** versioned case-binding and ordered-event workflow prototype, covering evidence intake, human-review checklist sequencing, provisional findings, shared-PAL ambiguity, missing/conflicting evidence and terminal invalidation for listing/reference/evidence changes, permission withdrawal, unavailable item or revoked assessment.
- [x] Synthetic regression cases in `tests/physical-review-workflow-core.test.mjs`: complete and incomplete review, missing nine required checks, spoofed admin/reviewer approvals, attempted MATCH promotion, replay/duplicate/out-of-order or re-scoped events, rights revocation, and privacy-preserving summaries. These are *format/lifecycle checks*, not genuine authentication or tamper-evident audit records.
- [x] **No production verified MATCH path created.** Every case has `workflowAuthority: OFFLINE_UNTRUSTED_SIMULATION`, `verificationState: UNVERIFIED`, `canPromoteToMatch: false` and `canTriggerVerifiedAlert: false`, even when all checks show consistent. No new customer upload, authentication, image storage, D1 schema, partner/IGDB/PriceCharting access, provider rights flag, Cloudflare deployment or marketplace communication.
- [ ] **Next phase:** design a private authenticated server-side review ledger, strict reviewer authorization model, transactional/auditable persistence, photo-ingest rights/retention, and explicit evidence/reference freshness policy **before** implementing anything that could grant a genuine exact-copy verification. Prepare migration proposals offline only; do not apply them without owner approval and compliance/security review. The four PS1/PS2 reference fixtures remain public-web **research candidates**, not firsthand specimen-verified records.


## 17 November 2026 — offline private reviewer ledger and role-policy design (PR #8)

**Status: merged into `main`, NOT deployed or applied to D1.** [PR #8](https://github.com/channel9ch9-source/retronomad/pull/8), squash commit `4fa8513180d3487f9bee059453ac6ecfed8326b8`. [GitHub CI](https://github.com/channel9ch9-source/retronomad/actions/runs/44157738969): **218/218 tests passed**, production smoke-script syntax and Cloudflare asset build green. Read [PRIVATE_REVIEW_LEDGER_DESIGN_V1.md](PRIVATE_REVIEW_LEDGER_DESIGN_V1.md) for table/role/security details.

- [x] `proposals/private-review-ledger-v1.sql`: an isolated, NOT auto-applied SQLite/D1 schema **outside `backend/migrations`**, with review cases bound to listing snapshot, reference version, target and evidence manifest hashes; reviewer role grants/revocations; case assignments/unassignments; append-only event history, sequence/hash guards and invalidation; no images or secrets in GitHub. The SQL has **not** been applied to any actual D1 database.
- [x] `tests/private-review-ledger-sqlite.test.mjs`: using temporary in-memory SQLite in Node 22, checks actual SQL immutability, FK integrity, event sequencing, terminal invalidation, grant assignment/revocation and rollback. This is not a production-grade cryptographic/tamper-evident audit ledger.
- [x] `shared/reviewer-access-policy-study.js` and `tests/reviewer-access-policy-study.test.mjs`: non-authoritative deny-by-default role/assignment, step-up, rights, self-review and expiry decision demonstration. A normal collector session is NOT a reviewer credential. Any positive offline result still returns `authoritative:false`, `canPromoteToMatch:false`, `canTriggerVerifiedAlert:false`. Inputs are forgeable outside an actual private server; never invoke it as a trust boundary.
- [x] No reviewer accounts/credentials, runtime routes, new env secrets, image upload or storage, real licence permissions, authoritative review approval, public MATCH alerts, Cloudflare deployment, or D1 schema mutation. Existing IGDB signatory decision and authorised marketplace/image access remain unresolved.
- [ ] **Next**: private, server-only authentication and read-only case-list interface *design*, explicit trust-source audit and rights-gated evidence lifecycle. Before writing/running any real privileged backend or migration: owner approval, independent security/privacy review and genuine authorisation for sample images and real inventory. Four physical-release examples remain research fixtures, NOT verified first-party specimen records.


## 17 November 2026 — synthetic read-only reviewer desk UI prototype (PR #9)

**Merged to `main` but NOT deployed.** [PR #9](https://github.com/channel9ch9-source/retronomad/pull/9) squash commit `2a2af861cff6658dbfcc020942ad0e82b414106e`. [GitHub Actions validation passed](https://github.com/channel9ch9-source/retronomad/actions/runs/44175760615): **228/228 tests**, production smoke-script syntax and Cloudflare public-build checks green.

- [x] Functional local-only interactive reviewer desk in `prototypes/reviewer-console/index.html` + `ui.js` (responsive case queue; status filter; evidence-gap and simulated review-history tabs; always-visible offline/unverified warning; no verification/notification/upload action). **Not accessible as a real restricted reviewer site.** See [local preview README](prototypes/reviewer-console/README.md).
- [x] Synthetic read-only case adapter in `prototypes/reviewer-console/model.js` computes case statuses from the existing offline release study, photo-slot and reviewer-workflow logic, then illustrates denial-first cross-assignment case access using mocked role grants and actor context. Cases cover Vagrant Story missing UK barcode/photos; Silent Hill shared-PAL ambiguity; FFVII third disc missing evidence; and Silent Hill 2 Director's Cut provisional checklist progress. Fake browser scenario controls **do NOT authenticate**, secure underlying cases or grant legal rights. All case summaries are UNVERIFIED and `canPromoteToMatch:false`.
- [x] `tests/reviewer-console-readonly.test.mjs` verifies scenario scoping, no-session/cross-assignment denial, missing item/region evidence, no private fixture hash/role identifiers leaked, absence of new network/storage/approval UI actions, and separation from the Cloudflare public build. The initial overbroad assertion matching the letters `grant` inside **Vagrant Story** was fixed; final CI all green.
- [x] **No live site deployment, D1 migration, user login changes, third-party API calls, marketplace source files, imported/licensed photos, new reviewers, production credentials or verified MATCH/alert path.** Prototype files remain under `prototypes/`, a folder excluded from the root-only Cloudflare static build. Do NOT host publicly and pretend simulated access is a security boundary.
- [ ] **Next:** independent privacy/permission review and real service architecture: secure authenticated server-only read-only adapter (real reviewer access grants/assignments, rights-checked records, signed short-lived image access), private evidence storage/retention policy and vetted human-in-the-loop pilot. Confirm genuinely licensed inventory and independently inspected physical specimens before considering actual verification, UI exposure, or owner-approved deployment.


## 17 November 2026 — first real-photo, source-rights-documented evidence review pilot (PR #10)

**Status: merged into `main`, offline research ONLY; NOT deployed.** [PR #10](https://github.com/channel9ch9-source/retronomad/pull/10), squash commit `3c8452f9f55c215ce1894827493a9e5179e0080b`. [GitHub Actions CI](https://github.com/channel9ch9-source/retronomad/actions/runs/44179038544) **239/239 regression tests**, smoke-script syntax and Cloudflare public build passed.

- [x] [REAL_WORLD_EVIDENCE_PILOT_V1.md](REAL_WORLD_EVIDENCE_PILOT_V1.md) documents manual visual inspection and source-file licensing of **five actual Wikimedia Commons photos**: FFVII/VIII/IX case spines with printed disc count, disc reverse described in source caption as FFVII, a visibly cracked PS2 disc, a PS2 reflective disc, and a deliberately illustrative case showing **paper disc/manual props**. Includes exact file-page revision links, photographer/by-sa/public-domain statements, observations vs unsupported seller claims, underlying game-art rights caveats and the first genuine item-bound photo experiment requirements.
- [x] `prototypes/real-evidence-pilot/public-photo-evidence.js` stores immutable **source links, research observations and licensing statements only**, with conservative offline `assessRealPhotoPilotSource`/`assessRealPhotoPilotBundle` checks. Must not combine unrelated photographed objects/photographers into a fictitious complete verified seller item. All remain `UNVERIFIED`, cannot promote MATCH/alert.
- [x] `tests/real-photo-evidence-pilot.test.mjs` covers visible versus source-caption claims, printed "3 discs" versus actual three discs, paper-prop false-CIB, crack as condition evidence not seller-linked, unknown release, cross-source mix, provenance and no automatic photo rights assumptions. **This is not image-recognition accuracy testing:** original photo bytes could NOT be retrieved in the working runtime; no image ingested, SHA-256 generated, media rehosted, customer upload, actual rights clearance of underlying artwork, or authentic seller-copy examination. **0 seller-bound item sets; 0 verified physical copies; no authenticity error rate can yet be calculated.**
- [x] No real partner/API data, IGDB/PriceCharting import, source/contract state change, Cloudflare deployment, D1 migration, photo-store use, user data or marketplace outreach. Public source-photo licences are **not** a licence to every copyrighted game cover printed on physical packaging; linked only, never copied to app.
- [ ] **Next meaningful experiment**: an individual, consented or personally owned game with owner-taken same-item photos of front/back/spine, identifiers/region barcode, open case, all required actual discs both sides and manual/inserts, plus reference checks and private handling plan. Compare genuine known-positive and known-incomplete/counterexample copies; measure reviewer time, evidence gaps and false positives, not speculative authentication. Avoid publishing/retaining uploads without permission, privacy/security plan and owner approval.
