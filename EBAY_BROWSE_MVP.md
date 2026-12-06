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

## Initial validation and owner-only live QA

Run 47697428430 passed all 252 regression tests (five new Browse tests). UK video game category 139973 corroborated by https://www.ebay.co.uk/t/Video-Games/139973/bn_450842. Owner-only script scripts/qa-ebay-browse.mjs uses locally supplied Production credentials in process environment, never prints credentials or raw response. Maximum three search requests and six detail requests, no stored listing data, no public route, no deployment. Three targets: FFVII PS1, MGS3 Snake Eater PS2 and Shenmue Dreamcast. Output classification counts and local inspection rows; manual inspection required before accuracy claims. Do not paste raw rows or screenshots containing seller identities into chat. No live script executed by CI. Review eBay API license section 8 (https://developer.ebay.com/join/api-license-agreement) before public release: eBay content separated, freshness/removal, privacy, restricted derivations; no sitewide, seller or price statistics; no AI training. Public release remains unapproved. 
