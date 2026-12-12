# PSX PAL pilot source review — 2026-12-11

Reviewer: ChatGPT, AI-assisted documentary source review (not a human physical inspection or legal opinion). Scope: proposed private reference facts only, not owner approval or production activation.

Source: PSX PAL Database (2026), PAL PlayStation release variants, version 2026.12. https://www.psxpaldb.com/dataset/ ; DOI https://doi.org/10.5281/zenodo.24718381 ; licence https://creativecommons.org/licenses/by/4.0/ . Publisher explicitly permits commercial data reuse with credit, reports physical details researched from copies/photos and barcodes transcribed/checked by hand; acknowledges community-derived initial metadata. Photographs excluded. Only source-attributed barcode, title association, exact edition label and generic PAL descriptor proposed; no printed/software language, disc contents, date or specific-country claim imported. Country descriptions may be inferred by publisher. Upstream rights are not independently guaranteed. Do not store marketplace data; secondary pages are documentary cross-checks only, not imported facts.

## Row-specific recommendations

- Final Fantasy VII, Platinum, Germany — 0711719737025: source page https://www.psxpaldb.com/variants/final-fantasy-vii/00869-de-platinum-multiway-jewel-three-disk-hologram-b/ identifies title, EAN, edition and market. Documentary cross-check: https://www.ebay.de/p/2321757262 and https://www.ebay.de/itm/305689001909 associate the code with this title and Platinum seller claim. No independently inspected barcode photograph; seller metadata is weak corroboration. Recommend source-attributed pilot reference only.
- Final Fantasy VII, Platinum, Spain — 0711719737124: source https://www.psxpaldb.com/variants/final-fantasy-vii/00900-es-platinum-multiway-jewel-three-disk-hologram-b/ identifies title, EAN, edition and market. Cross-check https://www.ebay.es/itm/376918776836 associates code with Spanish Platinum seller claim. No physical inspection. Recommend source-attributed pilot reference only.
- Crash Bandicoot 2: Cortex Strikes Back, Original, UK — 0711719698821: source https://www.psxpaldb.com/variants/crash-bandicoot-2/00967-uk-original-mini-jewel-black-bordered-pal-hologram/ identifies title, EAN and launch release. Cross-check https://www.psko.cz/ps1hry/ps1-crash-bandicoot-2-cortex-strikes-back/ associates code with PS1 title; eBay catalogue conflates edition variants (https://www.ebay.de/p/2509), so do not use marketplace metadata to establish original edition. Recommend source-attributed pilot reference only if exact staged record agrees.
- Tekken 3 UK original — 0711719742920: HOLD. Source https://www.psxpaldb.com/variants/tekken-3/01237-uk-original-full-jewel-pal-hologram-a/ identifies title and barcode, but https://www.ebay.co.uk/p/47658899 associates barcode with Jak X PS2, and https://www.konsolenkost.com/products/tekken-3-de-ps1 labels it German. These are conflicting metadata observations, not proof of physical barcode reuse. Exclude from pilot and investigate before any approval. This is an important warning that a checksum and unique source row are not universal uniqueness.

All proposed rows must still pass the exact pinned-candidate gate: source URL, EAN, title, named edition, country descriptor, no shared barcode or identity disagreement, candidate digest. If absent, hold rather than substituting a row. No automatic activation, no claim of actual-copy verification, no human signoff fabricated. Proposed export is reviewable, not deployed.

## Additional UK-labelled records for offline review only

On 11 December 2026 Codex checked 15 specific records against the pinned CSV and the existing GrailRaven barcode table. Each has exact title agreement, a unique matching PS1 Original barcode marked UK_EXACT and verified_v2 in that older table, and a UK descriptor in the dataset. Both catalogue joins must still agree under the existing review rules. The two tables may have common upstream sources. This is an AI-assisted documentary comparison, with no separate variant-page check, human sign-off or physical inspection. The source and attribution limits above apply.

| CSV record | Catalogue title |
| --- | --- |
| 286 | Final Fantasy VII |
| 335 | Klonoa: Door to Phantomile |
| 653 | R-Type Delta |
| 1242 | Final Fantasy VI |
| 1247 | Final Fantasy Anthology |
| 1546 | Resident Evil |
| 2378 | Resident Evil 2 |
| 3555 | Fear Effect |
| 3609 | Dino Crisis |
| 3876 | Suikoden II |
| 4039 | Parasite Eve II |
| 4245 | Vagrant Story |
| 4441 | Koudelka |
| 4663 | Final Fantasy IX |
| 4951 | Dino Crisis 2 |

The optional `--reviewed-uk` argument to `scripts/prepare-psxpal-pilot-review.mjs` uses the exact catalogue IDs, GTINs and candidate digests in `scripts/psxpal-uk-review.mjs`. Each proposal retains the specific source URL. Run the existing packet, review, prepare and verify steps in `.github/workflows/validate-psxpal-pilot.yml` with separate temporary output directories. The initial check covered 17 records in this offline proposal and independently reproduced the unchanged two-record Worker module. None of the 15 additions are loaded by the app.

Scope is the title association, source edition, packaging identifier and generic PAL. No UK proof, contents, printed language or disc counts follow. In particular, stickers or demos on rows 335 and 1242 cannot establish contents, and the anthology is one release. Set aside rows 141 (MediEvil Platinum), 1324 (Tomb Raider Reprint), 2044 (Tomb Raider II Platinum) and 2045–2046 (Tomb Raider II Ricochet). The existing table calls those barcodes Original. Investigate with permitted physical evidence before relying on either edition claim. Crash Bandicoot 2 and Tekken 3 remain withheld for the earlier reasons.

## 12 December 2026 — three additional alternate titles, offline only

The same pinned CSV and verified_v2 PS1 barcode table agree on the following three UK-labelled Original entries. Each full alternate title matches the catalogue exactly. The review script pins the shorter source title, identifier, catalogue ID and record digest individually.

| CSV record | Source title | Alternate and catalogue title | Packaging EAN |
| --- | --- | --- | --- |
| 2830 | Rival Schools | Rival Schools: United by Fate | 5028587082092 |
| 3884 | Tenchu 2 | Tenchu 2: Birth of the Stealth Assassins | 5030917010996 |
| 3993 | Resident Evil 3 | Resident Evil 3: Nemesis | 5032921009263 |

The offline proposal now contains 20 records. The source credit, limitations, withheld records and two-record Worker pilot above still apply. This was an AI-assisted data comparison without separate page review or physical inspection.

## 12 December 2026 — two multi-market comparisons, offline only

The separate `--reviewed-pal` option adds these two individually pinned records to the 20-record comparison. The default two-record proposal and `--reviewed-uk` remain unchanged. All three use the same pinned PSX PAL Database release, attribution and licence above.

| CSV record | Title | Packaging EAN | Source country descriptors | Legacy barcode classification |
| --- | --- | --- | --- | --- |
| 2043 | Tomb Raider II | 5032921002837 | Netherlands, Spain, UK | PAL_SHARED |
| 4244 | Vagrant Story | 4036636200480 | Italy, Spain | NON_UK_EXACT |

The CSV and unique verified_v2 PS1 entries agree on title, packaging code and Original edition. These may share upstream data. This AI-assisted review did not inspect a physical copy or separate variant page. The proposal exports generic PAL only. Neither barcode establishes UK-specific packaging, language, contents or authenticity. Conflicting Tomb Raider II editions on records 2044 through 2046 remain withheld.
