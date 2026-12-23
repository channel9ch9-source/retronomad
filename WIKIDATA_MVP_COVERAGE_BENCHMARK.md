# Wikidata MVP catalogue feasibility — 28 November 2026

## Objective and scope

Reach a useful consumer search beta with independently sourced base game metadata and authorised real marketplace inventory, before making larger business commitments. Pause advanced reviewer/authentication and B2B work for this initial demand test. No original game photography is required to build the catalogue. Do not treat this note as permission to deploy, trade, incorporate, alter benefits, sign provider terms or register a developer account on the owner's behalf.

## Preliminary observed coverage

[Wikidata's published platform statistics](https://www.wikidata.org/wiki/Wikidata:WikiProject_Video_games/Statistics/Platforms), accessed 28 November 2026, reported:

| Platform | Wikidata platform statistic | Previous IGDB-backed game/platform records (historical aggregate only) |
| --- | ---: | ---: |
| PS1 | 2149 | 3727 |
| PS2 | 3154 | 4030 |
| Dreamcast | 499 | 705 |
| Total | 5802 | 8462 |

Counts are not comparable title-by-title and are not a complete physical-edition inventory. Different reports can be refreshed at different times; e.g. the Dreamcast platform report showed 568 items, rather than the 499 in the statistics snapshot. These are source-reported counts, not freshly executed API counts.

- [PS1 report](https://www.wikidata.org/wiki/Wikidata:WikiProject_Video_games/Reports/Platform/PlayStation): observed Final Fantasy VII, Silent Hill and Vagrant Story with names, dates and publisher data.
- [PS2 report](https://www.wikidata.org/wiki/Wikidata:WikiProject_Video_games/Reports/Platform/PlayStation_2): observed Shadow Hearts: Covenant and Medal of Honor: Rising Sun; report also includes Fallout classified as a series.
- [Dreamcast report](https://www.wikidata.org/wiki/Wikidata:WikiProject_Video_games/Reports/Platform/Sega_Dreamcast): observed Shenmue, Shenmue II and Jet Set Radio. The report also includes a game engine (id Tech 3), a series (Sakura Wars), and a cancelled title (Air NiGHTS).

This is a purposive spot-check, not representative recall, precision or catalogue-wide field-completeness testing. Game-level dates, publisher and country of origin are not platform-specific UK retail release proof. No cover artwork is imported.

## Reproducible next measurement

Run `node scripts/benchmark-wikidata-coverage.mjs` from a checkout with Node 22 and internet access, or the read-only Benchmark Wikidata catalogue coverage GitHub Actions workflow. The script queries the official SPARQL service sequentially for each platform: platform items, direct video-game instances (P31=Q7889), English-labelled direct games, direct games with a publication date and with a publisher. A strict direct-class count excludes some genuine compilations or subclass-only games. It is not a final release filter. Query results remain aggregate, no new database/production changes. Direct live requests were not accessible from the assistant's web/runtime, so the published figures above are preliminary.

[Wikidata data access and CC0](https://www.wikidata.org/wiki/Wikidata:Data_access): use structured data, not copied prose or cover-art bytes. Store Wikidata QIDs and field provenance in a later separate candidate catalogue; use provider-independent GrailRaven identifiers, check collisions and duplicates, distinguish titles from editions, retain uncertainty. Artwork rights are separate. Use a neutral placeholder if no lawful catalogue art is available; use eBay listing images only within approved API terms.

## eBay access and customer trial

A GrailRaven-domain email may be a useful project contact, but there is no evidence Gmail caused the rejection. [eBay's troubleshooting article](https://developer.ebay.com/support/knowledge-base/5107) suggests a different email domain for **email verification failures**, not necessarily risk-control eligibility rejections. Use the [registration-rejection support path](https://developer.ebay.com/support/developer-account-support) to clarify whether a fresh registration with the project-domain email is permitted. Keep identity and status truthful; do not bypass suspension or eligibility restrictions. Developer-account approval is distinct from [production Buy API approval](https://developer.ebay.com/api-docs/buy/static/buy-requirements.html).

Next: review actual live benchmark output; decide whether Wikidata meets MVP coverage, then build an isolated text-only candidate catalogue from structured data. Verify source provenance and plan replacement of existing IGDB-derived material, without changing live data or ignoring earlier contractual obligations. Once legitimate production inventory access is granted, connect minimal search/filter/real-listing experience and test actual usefulness before public beta. Confirm welfare-reporting obligations and applicable provider terms before customer-facing activity. No payments or new subscriptions authorised.

## Live query result — 28 November 2026

[Successful GitHub Actions benchmark](https://github.com/channel9ch9-source/retronomad/actions/runs/46187161594), retrieved 20:35 UTC:

| Platform | All platform-tagged items | Direct video-game instances | English-labelled direct games | Publication date present | Publisher present |
| --- | ---: | ---: | ---: | ---: | ---: |
| PS1 | 2675 | 2464 | 2245 | 1967 | 1415 |
| PS2 | 3478 | 3164 | 2919 | 2781 | 2384 |
| Dreamcast | 568 | 505 | 478 | 457 | 360 |
| Total game-platform pairs | 6721 | 6133 | 5642 | 5205 | 4159 |

These live aggregate figures supersede the preliminary report snapshot for feasibility decisions. English-labelled records are candidates, not imported/cleaned records, exact physical editions, or verified unique titles across all three platforms. Recommend proceeding with an isolated importer and validating normalized titles, alias accuracy, duplicates, source provenance and coverage against representative search targets. Do not import artwork or deploy the candidate as a replacement for the existing IGDB catalogue yet. No eBay production access established.

## Isolated candidate importer — Roadmap 7, 28 November 2026

Owner reports a fresh eBay developer registration using the GrailRaven email is under review. No approval or production API access is assumed; do not submit duplicate applications or bypass eligibility restrictions.

Implemented on draft PR #11: `scripts/import-wikidata-candidate.mjs`, fixture tests and a read-only PR workflow named **Validate and generate Wikidata candidate**. It uses the same conservative direct-game/platform/English-label selection as the successful aggregate benchmark and adds English aliases and game-level publication dates. It deduplicates repeated rows by platform/QID, retains different QIDs with the same normalized title for review, suppresses ambiguous aliases, and holds unsearchable or conflicting labels. IDs are stable within this source (platform/QID), not yet reconciled to existing GrailRaven IDs. Game-level dates are provenance only: no unsupported platform-specific year, country, edition, artwork or PALScout coverage is inferred. All records are BASE_ONLY with CC0 source references.

The workflow runs fixtures then generates candidate.json, search-index.json and report.json in a fresh OS temporary directory and uploads them as a short-lived Actions artifact. It rejects missing or malformed responses and a >10% drop against benchmark candidate counts; it does not retry an unavailable public service. Search smoke targets are a small purposive set, not representative recall. Real game-platform counts, ambiguity audit, source quality and smoke results remain pending until the workflow completes. No production files, D1, Cloudflare, existing catalogue, provider gates or IGDB-derived aliases are changed. No credentials or paid service required.

Next: inspect actual workflow output, review same-title collisions and ambiguous aliases, measure broader search coverage and field completeness, independently verify retained release evidence and plan existing ID/Saved Hunt reconciliation before any approved replacement. Preserve existing production until a separate licensing and migration decision. No public customer trial yet.

### Live retrieval correction — 30 November 2026

Run 46188472836 passed 5/5 importer fixtures but failed on live retrieval before the first platform completed, with Node's generic `terminated` message. Exact upstream cause is unconfirmed. Replaced the combined platform/alias/date query with a base title query per platform followed by sequential VALUES-constrained metadata batches (at most 250 QIDs), 750 ms spacing, stage-specific errors and a new regression test for safe enrichment joins. Same coverage gate, source boundaries and no-deployment rules remain. Revised live run and resulting catalogue are not yet confirmed.

### Successful isolated candidate generation — 30 November 2026

[Actions run 46472933534](https://github.com/channel9ch9-source/retronomad/actions/runs/46472933534) completed successfully at 17:26 UTC (tested head d646d1e0b1f5e4a053b988fc898579cf2624e12f). Fixture tests 6/6; live retrieval and artifact upload succeeded.

| Platform | Unique game/platform pairs | Accepted | Held | Ambiguous aliases suppressed |
| --- | ---: | ---: | ---: | ---: |
| PS1 | 2248 | 2248 | 0 | 23 |
| PS2 | 2920 | 2919 | 1 | 20 |
| Dreamcast | 479 | 479 | 0 | 2 |
| Total | 5647 | 5646 | 1 | 45 |

Compact index 801813 bytes (~0.76 MiB); 76 review findings total. 5646/8462 = ~66.7% relative record count, NOT measured overlap/recall. Search smoke 8/9 FOUND: Final Fantasy VII, Silent Hill, Vagrant Story, Shadow Hearts: Covenant, Medal of Honor: Rising Sun, Metal Gear Solid 3: Snake Eater, Shenmue, Shenmue II. Jet Set Radio (Dreamcast) returned no matches; investigate class/label/platform and aliases before changing selection. Artifact [15403333464](https://github.com/channel9ch9-source/retronomad/actions/runs/46472933534/artifacts/15403333464) includes candidate.json, search-index.json and report.json (7-day retention, 413445-byte ZIP; SHA256 e97852dfaa4391e98e932dedfdf4e280412e9420d58cc0814d98492070516e7a). Observations above verified from job logs, not a full row-level inspection of the artifact.

Next milestone: audit missing and ambiguous titles against the independently sourced 100-title PALScout regression population (first verify provenance), plus a broader representative collector search set. Check actual collision groups, alias and date completeness, and investigate conservative direct-class omissions without indiscriminately importing cancelled games or non-games. Preserve existing IDs/Saved Hunts via verified mappings before any replacement; do not merge/deploy or change IGDB/production state. eBay registration remains under review as last reported by owner.

### eBay developer account registration — 5 December 2026

Owner reports successful registration and ability to log into the eBay Developers Program. This supersedes earlier pending-registration notes. Account creation is not evidence of production Browse API approval or active keysets. Next: inspect Application Keys dashboard, create/verify Sandbox keyset, establish restricted Buy API production requirements and pursue approval for a UK listing-search/link-out use case (no checkout). Official references: https://developer.ebay.com/develop/get-started/get-started-on-a-buying-application and https://developer.ebay.com/api-docs/buy/buy-requirements.html . Review data retention/deletion notification requirements and provider contracts before production use. No credentials in chat or repository, no new production API calls, and no deployment or IGDB changes authorised by this status update.

### Expanded quality audit — 6 December 2026

Added scripts/audit-wikidata-candidate.mjs and two fixture tests. Audit validates CC0 provenance, stable platform/QID identity, no artwork or unsupported platform release dates, BASE_ONLY status, title/alias collision groups and field coverage, plus 60 purposive collector search checks (20 per platform, including regional alias Jet Grind Radio). Workflow runs audit after fresh isolated retrieval. Neither 60 checks nor record counts establish representative recall. The current Wikidata Dreamcast report lists Jet Set Radio as a video game, so do not assume its earlier missing search was caused by class filtering without inspecting actual fresh candidate and QID. Source: https://www.wikidata.org/wiki/Wikidata:WikiProject_Video_games/Reports/Platform/Dreamcast . No incumbent catalogue read by audit, no migration, no production changes. Latest CI/live audit not yet validated.

#### Live audit outcome and label correction

Run 47709270445 succeeded (8/8 importer/audit fixtures; full app 255/255 in 47709270438). Independent candidate: PS1 2250, PS2 2920, Dreamcast 479, total 5649. 60 purposive queries: 52 FOUND, 7 MISSING, 1 AMBIGUOUS. Missing: PS1 Final Fantasy IX, Castlevania: Symphony of the Night, Gran Turismo; Dreamcast Jet Set Radio, Jet Grind Radio, Crazy Taxi 2, Soulcalibur. Resident Evil PS1 is ambiguous between Q1248594 and Q622336; preserve ambiguity until independently resolved. Alias presence 658/2250, 896/2920, 136/479; game-level date presence 1897/2250, 2667/2920, 436/479 respectively. Public entity pages Q944320, Q2007022, Q2201064 and Q1060715 show default multilingual titles; English UI fallback does not imply an explicit en label. Revised selection uses mul fallback only when no en label exists, permits en/mul aliases, records label languages. Run 47709509215 passed 9/9 fixtures but live PS1 query returned HTTP 502; separate unchanged benchmark 47709509399 also returned HTTP 502. Full app 256/256 in 47709509249. Do not claim gaps fixed or retry repeatedly while service unavailable. Last successful candidate remains 5649; updated live coverage unknown. Next run revised query after service recovery, audit Resident Evil variants, and plan source-independent ID reconciliation without copying IGDB metadata. No deployment or changes to existing 8462 catalogue.

### Successful multilingual-label audit rerun — 6 December 2026

Run 47709815638 completed (9/9 importer/audit tests). Candidate 5964 platform-specific records: PS1 2429, PS2 3038, Dreamcast 497. 59/60 purposive search checks FOUND, 1 AMBIGUOUS (Resident Evil PS1, Q1248594 and Q622336), zero missing. Previously missing seven search terms now found. Alias-bearing records 722, 952, 150 respectively; game-level dates 1960, 2762, 452. 81 review findings; not all are identity collisions. Artifact 16012887777: https://github.com/channel9ch9-source/retronomad/actions/runs/47709815638/artifacts/16012887777 (short-lived, download if needed). This is not representative recall, exact-release proof or approval to replace production. Next independently resolve ambiguous editions/identity, audit reference coverage, design stable ID migration with existing Saved Hunts preserved and no unauthorized copied metadata. No deployment or production changes.
