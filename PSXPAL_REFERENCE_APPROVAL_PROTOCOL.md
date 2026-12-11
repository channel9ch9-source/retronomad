# PSX PAL reference approval protocol

This is a proposed import gate, not source approval. Candidate records are not verified seller copies.

1. Pin the source commit, SHA-256 and version. Retain CC BY 4.0 attribution and source URL; document source rights/provenance review and restrictions (no photos/artwork).
2. Re-run the two catalogue association audits and the separate punctuation/edition review. Reject barcode conflicts across the entire source, unknown markets, placeholder rows, unsupported release types, and discrepant identities.
3. Review exact source-row URL, target catalogue ID, named edition, market and barcode for each approved row. Preserve the source's edition label; do not convert all budget releases to one edition or infer printed language. Keep newly eligible rows separate from the original 2,624 agreed candidates.
4. Record explicit reviewer, date, source hash, decision, citation, catalogue ID and approved field scopes. Bind review to an immutable candidate manifest and reject stale/modified reviews; approval of the source alone does not approve individual rows.
5. Export only validated records into the existing physical-release-reference schema. Run createReleaseReferenceIndex on the entire proposed document. Never replace the current approved index automatically or import candidate files directly. Reject duplicate GTINs across approved sources unless explicitly modeled as ambiguous. Keep packaging/manual/game language and original game disc count absent when unsupported.
6. Test the generated index in the private interactive search path with positive barcode matches, wrong-game conflicts, multiple identifiers, unknown identifiers, absent evidence and conflicting seller claims. Reference-only evidence must not prove the actual copy, its contents, authenticity or packaging language. No scheduled-monitor changes or public integration.
7. After reviewed data and tests are ready, prepare a bounded live owner-only comparison. Existing request budgets, no-store and authentication remain mandatory.

No review identity or rights approval is asserted in this document. A reviewer must actually confirm the evidence and sign off before generating approved reference facts. No records approved yet.
