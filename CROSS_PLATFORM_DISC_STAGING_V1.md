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
