# Release candidate lookup and source research — 10 December 2026

## PSX PAL identifier feasibility

Actual pinned dataset audit independently run in memory, no live listing observations:
- 3,711 rows have globally unique valid usable EANs. 1,546 rows have globally unique case serials.
- 3,764 rows have a globally unique barcode+case serial pair, including 59 rows whose barcode alone is shared; 795 pairs remain ambiguous.
- 3,100 rows have a single existing catalogue candidate and a unique barcode; 3,067 of those are nonpending and not explicitly multi-release. 3,156 have a single existing catalogue candidate and unique pair.
- 16 rows lack both usable barcode and case serial.
These are uniqueness measures within the supplied dataset, not a coverage, marketplace recall or accuracy guarantee. Not independent validation of individual physical references.

Added local lookup and aggregate benchmark: node scripts/benchmark-staged-release-identifiers.mjs /path/to/psxpal_variants.csv. Index includes all staged rows, including unresolved titles and pending variants; target selection does not make globally shared identifiers unique. Case vs disc identifiers stay separate. Unrecognized observation prevents a single candidate verdict even alongside a recognized identifier. Candidate result can never promote a release or infer packaging language, game disc count, actual contents or seller copy. Synthetic tests; real audit above was independent, not execution of committed CLI.

## Cross-platform source shortlist

- [Redump FAQ](https://wiki.redump.info/Redump) describes metadata as public information usable by individuals, researchers and organizations; [search documentation](https://wiki.redump.info/Redump_Search_Parameters) supports PS2 and Dreamcast disc metadata and serial/version exports. Promising for game/disc identity, not necessarily exact packaging or manual language. Review disclaimer, actual export schema, attribution, and provenance before production reuse. No disc images or game files needed.
- [Title Screen](https://titlescreen.org/about), [downloads](https://titlescreen.org/downloads), [sources](https://titlescreen.org/downloads/2026.10.09/SOURCES.md): CC BY 4.0 compilation with field evidence, downloadable dated datasets. Upstream sources include Redump, Wikidata and several community databases; verify field-level reuse and quality, avoid counting correlated sources as independent. Focus release identity, not physical packaging.
- [Cove of Classics](https://coveofclassics.com/) / [terms](https://coveofclassics.com/Home/Terms): PS2 PAL physical editions, barcodes, serials, cover scans and component distinctions. No commercial bulk reuse licence established; terms prohibit abusive scraping. Potential direct permission/partnership; do not scrape, copy photos or import.
- [Blue Spine Games](https://www.bluespinegames.com/pal-retail) / [code sheets](https://www.bluespinegames.com/pal-retail/pal-code-data-sheets): specialist Dreamcast PAL research, distinguishing component-specific product codes and regional variants. No reuse licence verified; potentially request permission. No image use or bulk extraction.
- [GameDB PS2](https://github.com/niemasd/GameDB-PS2), [GameDB Dreamcast](https://github.com/niemasd/GameDB-Dreamcast): machine-readable serial/title data, GPL-3.0 repo; review data and upstream terms separately. Not preferred over primary Redump metadata for provenance.
No external messages, paid services, production imports, permissions or deployment. No eBay photographs processed.

Next: evaluate actual Redump exports and field semantics, cross-check PS1 reference sample, keep user-facing changes blocked until vetted data and private integration ready. Broader packaging recognition and completeness still pending.
