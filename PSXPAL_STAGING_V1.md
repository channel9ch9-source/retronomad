# PSX PAL release staging v1 — 10 December 2026

Research-only; no production or approved reference records. PSX PAL Database (2026), *PSX PAL Database: PAL PlayStation release variants*, v2026.12. [Dataset](https://www.psxpaldb.com/dataset/) · [Pinned source](https://github.com/psxpaldb/psxpal-dataset/tree/14b30b73b12a67e69ab8b9f3195f244f98984e15) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Publisher excludes photographs and acknowledges community data sources. No source photo, full dataset, candidate rows or source-derived catalogue changes committed. Dataset-wide licence does not settle all upstream rights; no approved reuse or production promotion yet.

Actual pinned CSV fetched through GitHub, independently hashed (1,853,638 bytes, SHA256 6384ca7f55491417baee7869a916f6035b7000c463b28288f2312499d406ebbb matches SHA256SUMS). All 5,644 rows parsed, 21 columns, 1,466 distinct raw titles. Compared with 3,727 PS1 catalogue games at base f789c9bfa47edf7b32bf6eafae9556443f365ce9 using exact normalized title/alias union (not independent ground truth):

- 4,676 single candidate (82.85%), 17 ambiguous, 951 unmatched.
- 4,567 barcode entries; 4,565 checksum-valid, 2 invalid; 4,105 distinct valid EANs, 394 shared (3 across different raw titles, 98 across differing country strings).
- 5,622 case serial rows, 2,599 distinct case serials, 1,053 shared (3 across different raw titles, 710 across differing country strings); only 7 explicitly differing disc serial rows. Case code is not proof of actual disc.
- 620 pending slug rows; 6 explicit no-barcode flags; 5,619 unscoped language fields; 5,034 country fields.
- Potential bad alias joins exist (e.g. Asterix overlaps an unrelated Final Fantasy VI alias); single candidate is not proof, and ambiguous candidates need review. No fuzzy or bundle promotion.

Implementation: local pinned-input staging core and aggregate CLI, reusing existing strict CSV reader and catalogue title normalizer. Candidate records are in memory only; preserve row ordinal, source pin, ambiguity, barcode validation, case vs explicitly different disc serial, raw source country/edition/disc-count claims. No unscoped language converted to packaging/manual/game language; no expected game-disc count inferred; never promotes. Collisions assessed across entire CSV, including unjoined rows. Country string differences and raw title differences are review indicators, not established conflicts. No source rows output by CLI.

Reproduce offline with node scripts/audit-psxpal-staging.mjs /path/to/psxpal_variants.csv (obtain the pinned file separately). No network or writes in CLI. Synthetic tests added; actual audit above was an independent in-memory implementation, not a run of the committed CLI. Review CI before merging.

Next: review upstream provenance/rights, inspect candidate identity errors and curate alias/bundle rules, evaluate sample independently confirmed release mappings, establish scoped language evidence, then consider private matching integration. No live deployment or eBay photo analysis.
