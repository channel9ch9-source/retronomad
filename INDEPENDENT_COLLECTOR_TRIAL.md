# Testing demand with an independent catalogue

Use the preview for internal checks only. External testing is on hold until search and API readiness, a new name and a full redesign are complete. Test whether a collector can select the right game, reject a cheaper wrong edition and explain what remains uncertain. A simulated listing cannot measure stock coverage, repeat usage, willingness to pay or trust in real alerts.

## Evidence and source limits

* [Draft #11](https://github.com/channel9ch9-source/retronomad/pull/11) was refreshed on 15 December via [attempt 2](https://github.com/channel9ch9-source/retronomad/actions/runs/47709815638/attempts/2). The candidate has 2,443 PS1, 3,039 PS2 and 497 Dreamcast game/platform entries. Of 60 deliberately chosen title searches, 59 were found and Resident Evil on PS1 remained ambiguous. These checks cannot establish general recall.
* [Wikidata structured data](https://www.wikidata.org/wiki/Wikidata:Licensing) is available under CC0. Restrict the catalogue to structured fields with traceable QIDs. Artwork and linked sites require separate rights. The environment returned HTTP 403 before a new [GTIN](https://www.wikidata.org/wiki/Property:P3962) query reached Wikidata. PS2 barcode coverage is unknown. Even a GTIN on a game item needs a specific platform and variant association.
* [PS2 disc staging](CROSS_PLATFORM_DISC_STAGING_V1.md) covers 13,718 source rows. Disc identifiers cannot verify case barcodes. Attribution, share-alike and upstream rights still need review. The GitHub repository search did not establish a scalable, commercially reusable PS2 PAL packaging source. The [owned sample](OFFLINE_COPY_EVIDENCE.md) remains a single observation. Defer broad barcode acquisition until real searches reveal where it would change a purchase decision.
* Keep eBay inventory separate from base metadata. Current owner access and any future quota increase do not establish [public Buy API permission](https://developer.ebay.com/api-docs/buy/static/buy-requirements.html). No marketplace data is needed for the exercise below.

## Reproduce the private preview

For an immediate walkthrough from the repository root with Node 22 or 24, run

```sh
node scripts/preview-ebay-search.mjs --sample
```

Open http://127.0.0.1:8790/search in a fresh local browser profile. Choose Final Fantasy VII, Metal Gear Solid 2 or Shenmue. Search listings, select one copy and compare it with another. This mode uses three hand-entered examples with local IDs. No build, credentials, catalogue download or external inventory needed. Use it to test navigation only. Stop the server before changing modes.

For a broader title test, use the isolated importer and audit from [the pinned branch](https://github.com/channel9ch9-source/retronomad/tree/40a4bdeb9a048931db9098dd99fcc40f3d6c58a5) in an environment permitted to query Wikidata. Keep the generated candidate outside this checkout. Run the audit on its output directory and inspect collisions first. From main, pass the resulting candidate file to the existing local search server.

```sh
node scripts/preview-ebay-search.mjs --wikidata /path/to/candidate.json
```

Use the same local URL in a fresh profile. The server uses the source search page and an allowlist of assets. It validates candidate identity and provenance fields and builds the same in-memory index for suggestions and listing resolution. It excludes the incumbent catalogue, supplemental aliases, browser release table and provider art. The backend still uses the existing PALScout classifier and its separate evidence rules. Validate their provenance before any public use. This mode refuses live or artwork options. Account sync is off, local browser saves may persist, and other site pages are unavailable. There is no delivery or account trial here.

The full 5,979-entry candidate passed the local preview loader. The independent fixture path uses private classification rules with simulated responses. In Chromium, MGS2 resolved to Sons of Liberty, returned two visible simulated candidates and one exclusion, and supported comparison at 390 and 1366 pixels. Never publish test QIDs.

## Independent catalogue check on 15 December

[Short-lived GitHub artifact 16871384029](https://github.com/channel9ch9-source/retronomad/actions/runs/47709815638/artifacts/16871384029) contains candidate.json and audit.json. The ZIP SHA-256 matched GitHub's digest `266cf8995247b5aeec7a22ace450311325759bb54a22cc927c739d4a1695a424`. The candidate.json SHA-256 is `27685d986cc64af02bb765e1dba13b74179bfe5b674f68b779bfdafa58bfb3b1`. Keep it separate from production.

All 5,979 exact title/platform/ID combinations resolved. To isolate listing identity, append the platform and “PAL CIB” to each title and pass it to resolveTitle with privateEvidence enabled. These constructed strings omit normal seller noise and do not measure eBay accuracy.

| Platform | Correct unique ID | Ambiguous | No identification | Wrong unique ID |
| --- | ---: | ---: | ---: | ---: |
| PS1 | 2,402 | 37 | 4 | 0 |
| PS2 | 3,010 | 28 | 1 | 0 |
| Dreamcast | 494 | 2 | 1 | 0 |

Three records lacked a safe expanded query, D2 on Dreamcast and Vs. and X2 on PS1. Keep short-name and collision safeguards while investigating contextual disambiguation. Additional title data alone cannot establish the contents, pressing or language of a seller's copy. Prioritise Wikidata and eBay. Use [PSX PAL](PSXPAL_PILOT_SOURCE_REVIEW_2026-12-11.md) only for scoped PS1 reference gaps with attribution and a reviewed independent ID mapping. Keep [disc metadata](CROSS_PLATFORM_DISC_STAGING_V1.md) separate until its reuse conditions are resolved.

## Deferred collector trial after owner approval

1. With the broader candidate available, ask five UK collectors to name a game they are actively hunting, the price ceiling and their deal-breakers before seeing results. Record misses and ambiguous titles too.
2. Tell them offers are simulated. Observe whether they select the platform, set filters, compare two copies and identify which seller claim needs checking. Record if they need help. Treat intent to save a hunt as a weak signal only.
3. If collectors find the comparison useful, move to a separately authorised, limited real-inventory trial. Measure how many find a plausible copy, voluntarily save a specific hunt and return within seven days. Compare missed copies against the collector's usual search. No automated emails or charges are needed to measure a return visit.

Before switching catalogues, regenerate and audit real data, isolate old metadata and artwork, and review links from existing Saved Hunts and release references. Map by platform and independently verified identity, with unresolved cases held for review. The current PS1 pilot points at legacy IDs and raises `invalid_release_reference_identity` against the test QIDs. Never silently reassign a hunt or enable the existing pilot on a new catalogue. Keep the deployed version intact pending explicit approval.

## Follow-up on the 73 unresolved listing titles

All 67 ambiguous records belong to 33 groups with the same normalised title and platform. The independent preview shows the Wikidata ID and, when available, a game-level year or distinctive alias. These cues distinguish records in the selector. They do not prove a platform release date, pressing, country or seller identity. Some pairs could be duplicate or misclassified source items. No records were merged.

Selecting one of two Resident Evil PS1 entries previously lost the ID on the next search. Chromium reproduced that loop and confirmed the corrected request carried the selected ID. Editing the title or changing platforms clears the selection. An unavailable Saved Hunt ID cannot silently select another record by name. Existing hunts require separate migration review.

The six short names were D, Z, X2 and Vs. on PS1, Up on PS2 and D2 on Dreamcast. D and Z now have exact single-letter suggestions on the chosen platform. D2, X2 and Vs. lacked expanded query plans. Private discovery can now pair their independently unique canonical titles with a console spelling. Single-letter names and Up already had longer aliases. Short tokens alone remain insufficient listing evidence.

A 390-pixel Chromium pass using the candidate above exercised suggestion selection and ID retention for all 73 records. All 5,979 entries produced bounded private query plans. The original constructed listing test still had 67 ambiguous and six unrecognised names, with no incorrect unique game assignments. Selecting a game cannot turn its ambiguous listings into likely matches. No live retrieval gain measured.
