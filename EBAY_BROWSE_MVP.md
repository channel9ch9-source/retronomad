# eBay Browse MVP — phase 1

6 December 2026. Owner wants a substantial public MVP, including live search, exact-copy evidence, filters, Saved Hunts and automatic alerts. Technical Production Browse access verified in API Explorer (HTTP 200). Deletion webhook live test succeeded after correcting Production credentials. See EBAY_ACCOUNT_DELETION.md.

## This branch
Private server-side client for UK search and getItem, with fixed eBay endpoints, application OAuth, category 139973, bounded results and explicitly selected detail enrichment. The existing search-engine classifier receives normalized title, short description, condition, allowlisted item specifics, image links and GBP fixed-price data. No seller account field, raw payload persistence, affiliate tracking, public route, new D1 table, scheduled provider, or deployment. Do not infer PAL from UK marketplace; seller claims and uninspected photos cannot establish verified exact-copy evidence. Shipping is an estimate only. All unverified MATCH candidates are held for REVIEW. Scope intentionally excludes live code execution until separately reviewed. Synthetic fixtures are not real listing validation.

## Documentation and release gates
- https://developer.ebay.com/develop/api/buy/browse_api/item/search
- https://developer.ebay.com/api-docs/buy/static/api-browse.html
- https://partnernetwork.ebay.com/page/developer-questionnaire explicitly exempts Browse from additional API approval.
- https://developer.ebay.com/api-docs/buy/buy-requirements.html describes wider Buy API eligibility/agreements. Technical access and the questionnaire exception do not settle all public-use licensing/contractual obligations. Review applicable API licence, display, refresh, retention, rate limits, and affiliate terms before public deployment; no new support request is a prerequisite to private implementation.
- Preserve currently deployed 8462-game catalogue; independent Wikidata PR #11 remains separate. No changes to provider configuration or production secrets.
- Next: validate CI, verify realistic listing detail and classifier accuracy in a controlled private test, then design a rate-limited search endpoint and separate attributed eBay results UI, followed by compliant deletion/retention and alert pipeline. Existing account deletion guard rejects stored eBay records; implement genuine targeted erasure and audit stores before retaining records or enabling scheduled hunts. Explicitly review public release/benefits implications with owner before real users.
