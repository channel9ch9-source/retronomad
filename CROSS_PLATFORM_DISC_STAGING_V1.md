# Cross-platform disc metadata staging — 10 December 2026

Research-only. [Libretro database, pinned commit](https://github.com/libretro/libretro-database/tree/c6bfd134a1161805429f1cd28c7a981d25df7b78/metadat/redump), DAT version 2026.11.14, derived from Redump according to [Libretro README](https://github.com/libretro/libretro-database/blob/c6bfd134a1161805429f1cd28c7a981d25df7b78/README.md). [Libretro licence](https://github.com/libretro/libretro-database/blob/c6bfd134a1161805429f1cd28c7a981d25df7b78/LICENSE) CC BY-SA 4.0. [Redump FAQ](https://wiki.redump.info/Redump) states metadata broadly reusable. This is an intermediate compilation, not an independent corroborating source for other Redump-derived databases. Commercial use allowed by CC BY-SA subject to attribution, applicable share-alike and upstream rights. No approval for mixing or distributing adapted source database; keep separate pending commercial licensing review. No ROMs, art, hashes or source rows retained/committed.

Actual files retrieved from immutable GitHub paths; initial independent audit:

| Metric | PS2 | Dreamcast |
|---|---:|---:|
| Metadata rows (not physical packaging variants) | 13718 | 1915 |
| Distinct raw serial values | 12990 | 1655 |
| Distinct source names (incl. revisions/discs) | 11110 | 1469 |
| Missing serial rows | 389 | 65 |
| Missing region rows | 248 | 11 |
| Single catalogue candidate | 8679 | 1285 |
| Ambiguous catalogue candidate | 74 | 4 |
| Unmatched | 4965 | 626 |
| Rows with European/Australian-associated market hint | 5139 | 557 |
| Above market hint and single catalogue candidate | 3556 | 436 |
| Raw serials associated with >1 normalized title hint | 7 | 26 |

Exact normalized title/alias union after recognized region tag split; preserves candidate only, not validation. Rows include multiple identifiers for same disc, demos, non-retail variants, revisions, and compilations. Region field not proof of PAL compatibility, specific UK release or language. Serial field not guaranteed to be printed disc serial; preserve original value, don't remove suffixes or infer scope. No packaging barcode, manual language, definitive edition, required game-disc count or English packaging inferred. Suffix includes potentially identity-critical edition names, so no automatic joins. Raw files not in repo; temporary CI input verified by pinned Git blob SHA1 and byte length, aggregate output only. Five synthetic tests; dedicated real-data workflow. Next independently examine source quality and scope, cross-check selected PS1 cases, implement evidence integration with test fixtures; obtain scoped printed-language evidence separately. 

## Independent catalogue and reuse review after #95

Rechecked the two [pinned Libretro files](https://github.com/libretro/libretro-database/tree/c6bfd134a1161805429f1cd28c7a981d25df7b78/metadat/redump) against the 15 December independent candidate. The byte lengths and Git blob IDs matched. Use temporary inputs outside the checkout and run the following aggregate-only audit.

```sh
node scripts/independent-disc-coverage.mjs /path/to/candidate.json /path/to/ps2.dat /path/to/dc.dat
```

| Measure | PS2 | Dreamcast |
| --- | ---: | ---: |
| Wikidata platform rows, worldwide | 3,039 | 497 |
| Source rows, worldwide | 13,718 | 1,915 |
| Consistent European serial groups | 1,160 | 261 |
| Withheld groups within the format and region screen | 876 | 129 |
| Distinct game IDs in consistent groups | 1,028 | 147 |
| Consistent groups with multiple numbered disc labels | 0 | 9 |
| Approved releases | 0 | 0 |

The screen starts with serial formats defined in the script and at least one Europe row. It groups before evaluating any title. Every occurrence must agree on one game, preserve the full serial, carry the Europe field and tag, and have a restricted suffix. Both the original title join and the catalogue resolver must agree, with punctuation-normalised canonical equality. The denominator includes non-European games. No percentage here measures actual PAL availability, physical completeness or marketplace recall.

Shenmue illustrates the danger of inferring completeness. One code spans three game discs and Passport. The bonus annotation takes that group outside the strict screen. The Silent Hill 2 source contains both five- and six-digit serial bodies. Never trim an extra digit to force agreement. The owned Metal Gear Solid 2 spine code agrees with the source title association, which cannot establish the barcode, actual disc or bonus DVD.

### Additional sources checked

- [PCSX2 GameIndex](https://github.com/PCSX2/pcsx2/blob/6025d9289441b8e58d8978ba164a8370d58d5cc1/bin/resources/GameIndex.yaml) at Git blob `9bc1e06eb0f0440949c85ead793535d16c52f2b7` had 12,917 parsed top-level keys. 3,558 keys matched SLES or SCES, a hyphen and five digits, with a PAL-prefixed region and a name. No top-level record fields for GTIN, UPC, EAN or barcode were found. The credits include Redump, SerialStation, SonyIndex and PSX DataCenter. [GPL-3.0 project](https://github.com/PCSX2/pcsx2/blob/6025d9289441b8e58d8978ba164a8370d58d5cc1/COPYING.GPLv3). Shared provenance prevents counting agreement with the Libretro data as independent verification. No import.
- [PS2 OPL CFG](https://github.com/Tom-Bruise/PS2-OPL-CFG-Database) credits ScreenScraper enrichment. Project licensing does not settle upstream commercial data reuse. [Dreamcast Rip Database](https://github.com/bucanero/dreamcast-ripdb) documents disc rips. [Game Console Barcodes](https://github.com/GamerGhosts/game-console-barcodes) provides replacement hardware graphics. Neither establishes game packaging barcodes.
- Libretro's [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) permits commercial use subject to its terms. Check attribution, upstream permissions and applicable share-alike obligations before product use. The directory also has PS1, Saturn, GameCube, Wii, Xbox, Xbox 360, PSP and PS3 files. Their presence establishes neither usable metadata coverage nor approved support. Keep the three existing platforms while measuring collector utility.

Recommendation for the next authorised private comparison is to count how often usable, explicitly scoped serials or packaging barcodes are actually available. If few sellers supply them, expanding the reference pool alone will have limited effect on matching. Keep only aggregate measures. No source rows, disc images, artwork, hashes of game files or marketplace data belong in the report.
