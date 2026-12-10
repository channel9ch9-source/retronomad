# Full catalogue false exclusion and identity audit

Baseline PR #49: 134114 synthetic fixtures, 133141 correct tiers, 0 false likely, 91 positive exclusions, 39 wrong catalogue identities. Previous report truncated generic failures at 120 samples; it could not enumerate these categories completely.

Initial CI log review: 2006 FIFA World Cup alias triggers merchandise wording; 5 Star Racing numeral variant resolves to another catalogue identity. Several alias/numeral variants containing title words like 'no' are downgraded to review. Do not assume every artificial Roman-numeral transformation preserves game identity (e.g. title numbers may be literal names, not sequel numbers).

Add full diagnostic census for every positive exclusion and wrong identity with reasons, fixture kind, actual/expected ID, item type/completeness and a literal canonical-title collision signal for numeral variants. Assert counts equal the legacy metrics. Keep original fixtures, labels and matcher unchanged. A literal collision is a review signal, not proof of distinct physical releases or authority to change ground truth. No live calls or deployment. Use output to design narrowly scoped fixes and paired negative controls; retain explicit merchandise, bundle, wrong platform, missing disc and wrong-game exclusions. Do not loosen matching simply to improve the synthetic score.
