# Testing demand with an independent catalogue

Use the preview for internal checks only. External testing is on hold until search and API readiness, a new name and a full redesign are complete. Test whether a collector can select the right game, reject a cheaper wrong edition and explain what remains uncertain. A simulated listing cannot measure stock coverage, repeat usage, willingness to pay or trust in real alerts.

## Evidence and source limits

* [Draft #11](https://github.com/channel9ch9-source/retronomad/pull/11) records [a successful run](https://github.com/channel9ch9-source/retronomad/actions/runs/47709815638) with 2,429 PS1, 3,038 PS2 and 497 Dreamcast game/platform entries. Of 60 deliberately chosen title searches, 59 were found and Resident Evil on PS1 was ambiguous. The artifact expired. These are historical results. The 60 checks cannot establish general recall.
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

The compatibility check used three synthetic importer records, one per platform. It exercised the current search page, a PS2 selection, simulated prices, exclusions and two-copy comparison at 390 and 1366 pixels. This did not rerun the full catalogue. Never publish test QIDs.

## Deferred collector trial after owner approval

1. With the broader candidate available, ask five UK collectors to name a game they are actively hunting, the price ceiling and their deal-breakers before seeing results. Record misses and ambiguous titles too.
2. Tell them offers are simulated. Observe whether they select the platform, set filters, compare two copies and identify which seller claim needs checking. Record if they need help. Treat intent to save a hunt as a weak signal only.
3. If collectors find the comparison useful, move to a separately authorised, limited real-inventory trial. Measure how many find a plausible copy, voluntarily save a specific hunt and return within seven days. Compare missed copies against the collector's usual search. No automated emails or charges are needed to measure a return visit.

Before switching catalogues, regenerate and audit real data, isolate old metadata and artwork, and review links from existing Saved Hunts and release references. Map by platform and independently verified identity, with unresolved cases held for review. The current PS1 pilot points at legacy IDs and raises `invalid_release_reference_identity` against the test QIDs. Never silently reassign a hunt or enable the existing pilot on a new catalogue. Keep the deployed version intact pending explicit approval.
