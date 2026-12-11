# Physical release reference sourcing — candidate assessment, 2026-12-11

## Priority candidate: PSX PAL Database release dataset
Official dataset: https://www.psxpaldb.com/dataset/
Repository: https://github.com/psxpaldb/psxpal-dataset
Column dictionary: https://github.com/psxpaldb/psxpal-dataset/blob/main/COLUMNS.md
Publisher-reported version 2026.12 (2026-12-01), 5,644 variants, 1,466 titles, 4,567 variants with recorded EAN, 620 placeholders; counts not independently measured yet. Publisher-reported CSV SHA-256 6384ca7f55491417baee7869a916f6035b7000c463b28288f2312499d406ebbb.

The dataset page and repository explicitly specify CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), including commercial reuse of the dataset with credit and links to the source and licence. Licence does not include photographs, scans, artwork or trademarks. Required attribution: PSX PAL Database (2026), PAL PlayStation release variants, version 2026.12; link to dataset and licence, identify GrailRaven's modifications. Source acknowledges community compilations, contributor photos and online listings; upstream provenance/rights limitations should be reviewed, especially before commercial use. No artwork ingestion or marketplace extraction. No raw dataset retrieved in this step.

Field-level scope: EAN is explicitly on the case; validate checksums and preserve leading zeros. Case serial is NOT a disc serial. The separately populated disc_serial may be scoped to disc, but blank does not mean no disc or justify copying case code. Language field is release-level, not specifically printed cover/manual; never use it to populate packaging, manual or game-software language without explicit scoped evidence. Number of discs is not necessarily required game discs (bonus discs possible). Countries, pressing type and case details are reference descriptors, not proof of actual seller copy. Blanks unknown; slugs not necessarily unique, especially placeholders. Conflicts and shared GTINs must be retained, not overwritten. Use unique catalogue ID resolution only, quarantine ambiguous or unmatched names, preserve source row trace and original version/hash. Do not insert into approved index until field/provenance review and conflict checks are complete.

Next task: download the versioned CSV once into a transient research environment, verify published checksum, parse as text, measure row/GTIN/identity/ambiguity coverage against actual PS1 catalogue and produce aggregate audit. Stage only candidate facts, no production promotion or runtime calls. Record attribution and transformation details.

## Other candidates
Wikidata structured data is CC0: https://www.wikidata.org/wiki/Wikidata:Licensing ; GTIN property https://www.wikidata.org/wiki/Property:P3962. Explore actual variant-specific coverage separately, not game-level GTIN guesses.
Redump disc database: https://redump.info/ and https://wiki.redump.info/Redump ; disc metadata only; no verified dataset reuse grant found in this review. Do not import until rights verified.
MobyGames: https://www.mobygames.com/info/terms/ and https://www.mobygames.com/api/ ; public API offers non-commercial use and terms restrict AI-associated use without consent. Not an approved source for this project.
Existing catalogue/physical-release-references.json remains empty. No approved rows or external agreements created.
