# Owner-only search and reference checks

## Status on 12 December 2026

The [approved #71 deployment](https://github.com/channel9ch9-source/retronomad/actions/runs/48916454763) restored the two-row pilot through an explicit profile after the #70 deployment removed its manual setting. See the [current handoff](CURRENT_HANDOFF_2026-12-06.md) for the latest deployment and gate status. The Worker module contains two PSX PAL Database v2026.12 packaging references, rows 292 and 329, for German and Spanish Platinum Final Fantasy VII. The [separate documentary proposal](PSXPAL_PILOT_SOURCE_REVIEW_2026-12-11.md) adds 18 UK-labelled rows offline. Do not activate those as part of this QA. The earlier owner trial found no conclusive live example of either pilot code.

## Before any live request

The owner has approved this deployment, pilot restoration and one bounded comparison. No further deployment or flag change is needed for this pass. The explicit `owner-search-test-psxpal` profile enables the owner-only interactive search and the two reviewed pilot rows together. Ordinary `owner-search-test` enables the same private search without the pilot. Every other profile explicitly disables the pilot. Keep public eBay access, scheduled monitoring and email off. Do not change limits. Check the deployed revision, owner session and server variables first. If the pilot is unavailable, report that comparison as untested. Flag changes and rollback need separate permission unless already authorised.

Open [the private search page](https://grailraven.com/search?privatePreview=1) signed in as the authorised owner. The initial allowance check reads existing counters without spending a Browse request. Look for **30 of 30 requests left** and **PSX PAL pilot on** before the consolidated pilot test. The balance updates after each search or detail response. Reload this page without clicking Search to recheck the balance. A full-allowance time assumes no further requests. It is the UTC hour at which the last counted reservation ages out of the local window. Reservations remain atomic and independent of the displayed snapshot. The figure says nothing about eBay’s own quota or the availability of particular listings.

The interactive ceiling is 30 reservations across 25 hourly buckets covering a rolling 24 hours. The earlier Shenmue expansion ran out of capacity. Confirm a clean allowance before starting. Each outbound Browse search or detail attempt needs its own reservation, even when the provider fails. The following is a maximum plan, not a reason to use every slot.

| Owner action per game | Maximum reservations | Three games |
| --- | ---: | ---: |
| One standard search | 1 | 3 |
| Find more listings, first page per query | 4 | 12 |
| Automatic details in that expansion | 4 | 12 |
| Optional manual inspection after all three comparisons | 1 | 3 |
| Total | 10 | 30 |

No pagination, repeated searches, additional English-only runs or retries in this pass. Defer any manual inspections unless remaining capacity is known. A prior reservation reduces available capacity. Stop on missing authorisation, quota exhaustion, unexpected provider errors or suspected misleading results. Never bypass the cap. No additional credentials, storage, public testing, marketplace OCR, notification trial or delivery tests.

## Record aggregates only

1. At `/search?privatePreview=1` as the authenticated owner, use Final Fantasy VII on PS1, Silent Hill 2 on PS2 and Shenmue on Dreamcast. Keep UK PAL and Other Europe selected together, original and budget/reissues allowed, standard, complete in box, any usable condition, English off, exclude bundles and promos, and no delivered-price ceiling.
2. For each game, record standard unique, likely, review and excluded counts. Expand once. Record completed/planned queries, first query unique, additional unique, duplicates, partial results and whether further pages exist. The expanded first query is a fresh request. Never add the standalone standard count to expanded totals.
3. Record automatic attempts, retrieved, unavailable, upgraded, likely/review/excluded after inspection, and remaining blockers by category. Count visible multi-game mistakes, wrong edition or region, and missed contents warnings. In manual spot checks prioritise a likely copy whose wording could be misleading. Check the seller’s own photos visually only. Do not preserve titles, URLs, IDs, images, seller details or raw payloads.
4. A matching scoped EAN may give advisory packaging reference status. Missing, unknown or conflicting identifiers cannot establish the copy, contents, packaging language, condition or authenticity. No matching pilot code means inconclusive coverage. An item price plus postage estimate is not confirmed delivery.
5. Compare the number of usable, distinct copies and the effort to identify them. Check that explanations agree with evidence and record misleading likely results separately. More rows alone do not show higher recall. This bounded first-page sample cannot measure all available inventory.

Before any wider testing, separately establish provider rights and capacity, actual notification delivery with consent, and desktop/mobile usability. The unconfirmed notification trial is outside this owner-search budget.

## Earlier owner observations for comparison

These are the owner's 11 December counts on #64, before the page size and automatic inspection changes. Each triplet gives likely, review and excluded counts.

| Game | Standard | Expanded | Upgraded after automatic inspection |
| --- | --- | --- | --- |
| Final Fantasy VII on PS1 | 1 / 12 / 7 | 4 / 17 / 24 | 1 |
| Silent Hill 2 on PS2 | 0 / 5 / 15 | 0 / 14 / 27 | 0 |
| Shenmue on Dreamcast | 0 / 13 / 7 | Allowance exhausted | Unknown |

Record the new counts alongside the earlier observations. A blocked search is missing evidence, never a zero. Inventory can change between runs, so check the quality of likely copies and the additional unique results in the current run before drawing conclusions.

## Which searches add coverage?

Open **What each search found** after expansion. The list order follows the planner. The built catalogue and planner on 11 December produced the following queries.

| Game | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| Final Fantasy VII | Final Fantasy VII PS1 | Final Fantasy 7 PS1 | FF7 PS1 | Final Fantasy VII PlayStation |
| Silent Hill 2 | Silent Hill 2 PS2 | Silent Hill II PS2 | 寂静岭2 PS2 | Silent Hill 2 PlayStation 2 |
| Shenmue | Shenmue Dreamcast | Project Berkley Dreamcast | Shenmue Sega Dreamcast | Shenmue Isshou Yokosuka Dreamcast |

For each slot record the number returned and the three **Only here** counts. Returned means distinct normalised IDs on that page, including listings that other queries also retrieved. Only here means found by that query and none of the other completed searches, split into likely, review and excluded after automatic inspection. Unavailable listings removed by that inspection do not count in those three totals. Repeated IDs do not gain extra credit. Later manual checks do not rewrite this snapshot. Partial search runs withhold the comparison. The original standard search is a separate observation.

These counts help identify calls that add possible copies. They cannot measure all available stock or show what would have been returned on later pages. If the same slot repeatedly adds no useful copies, investigate a bounded alternative in its place. Do not discard catalogue aliases based on a single page, or weaken the matcher to make a query look productive.

### Opening automatic checks on revisions that support it

When **Show checked details** appears, use it before considering manual requests. It reveals the automatic snapshot within the same five-minute window. Verify that opening and closing it leaves the displayed allowance unchanged. On these revisions the automatic checks favour lower fixed GBP item prices only among ties in blocker count and evidence rank. Unknown prices follow priced copies within the tie. This does not compare delivered totals.

**Inspect listing details** and **Refresh listing details** each request a new snapshot and count towards the optional manual inspection allowance. The original maximums and stop conditions still apply. On older deployments all inspection buttons may request a new snapshot.

## 14 December 2026 — owner comparison on #75

Confirmed 30/30 and pilot on. Used the filters above. Counts are likely / review / excluded. Standard and expanded are independent samples. Unique refers to listing IDs within a search, not verified physical copies.

| Game | Standard | Expanded | Expanded unique | First + additional | Duplicates | Details retrieved / attempted | Upgraded | Balance after standard / expansion |
| --- | --- | --- | ---: | --- | ---: | --- | ---: | --- |
| Final Fantasy VII | 2 / 29 / 19 | 8 / 44 / 59 | 111 | 50 + 61 | 89 | 4 / 4 | 2 | 29 / 21 |
| Silent Hill 2 | 1 / 17 / 32 | 1 / 36 / 58 | 95 | 50 + 45 | 57 | 4 / 4 | 0 | 20 / 12 |
| Shenmue | HTTP 503 | Not run | — | — | — | — | — | 11 / — |

Both expansions completed 4/4 queries with zero unavailable removals. More pages were indicated for Silent Hill 2. Further page availability for Final Fantasy VII was not recorded. No pagination, retries or separate manual detail requests. Opening and closing one automatically checked Final Fantasy VII card left the balance at 21.

Returned counts and exclusive likely / review / excluded in planner order above:

| Game | Slot 1 | Slot 2 | Slot 3 | Slot 4 |
| --- | --- | --- | --- | --- |
| Final Fantasy VII | 50 (0/9/4) | 50 (3/4/6) | 50 (1/3/5) | 50 (0/3/19) |
| Silent Hill 2 | 50 (0/3/10) | 50 (0/17/9) | 2 (0/0/2) | 50 (0/2/12) |

- Final Fantasy VII had 26 contents, 25 region, 25 edition, 2 identity and 2 other blockers. Of 52 visible candidates, 51 lacked scoped identifiers and one had identifiers the pilot could not check. The two packaging references remain inconclusive.
- Silent Hill 2 had 35 edition, 30 region, 30 contents, 4 identity and 4 platform blockers. All 37 visible candidates lacked scoped identifiers. Blockers overlap. The second slot contributed 17 exclusive reviews. The third yielded only exclusions in this sample. Test alternatives before dropping an alias.
- A limited text screen found no obvious bundle wording from the selected patterns in the visible results. This does not measure false positives or missed warnings. Seller images from i.ebayimg.com did not load in the restricted browser. No visual verification of contents, editions, regions or identity. The larger first pages and changing stock prevent attributing differences from 11 December solely to the code.
- Stopped on the first Shenmue error after a reservation. The private endpoint returned 503 while the pilot stayed on. Full allowance was projected for 15 December at 20:00 UTC if unused. No evidence of local quota exhaustion. The response does not identify the underlying failure. Investigate safe failure categories offline before a separately agreed retest.

## 14 December 2026 — offline follow-up to the failed search

The deployed #75 code attaches an updated allowance after the inner handler returns. The remaining balance fell from 12 to 11, so the failed search passed the owner gate and consumed a reservation. The inner 503 can cover OAuth, Browse, response parsing, classification or rendering the response. A reservation happens before OAuth. It does not establish that eBay received a Browse call. No retained provider payload or stage establishes which failure occurred.

Two fabricated responses reproduced a page-wide exception in the deployed normalizer. A null shipping option or a null availability entry caused an unchecked property read. The follow-up ignores malformed shipping options, excludes malformed availability rows and keeps unaffected listings. In a 50-row offline Dreamcast page with one out-of-stock row, two invalid rows and a null shipping option on another row, 47 reached evaluation. The sequel was excluded. Missing postage stayed unknown. This is a regression fixture, not an estimate of live recovery.

After deployment, a failed authenticated search can include a fixed explanation for timeout, connection, marketplace authentication, access, rate limit, response format, other lookup failure or local processing. Earlier failures can still produce a generic message. No raw provider text or credentials are returned. Record only the displayed category and before/after allowance. Stop on failure, do not retry or infer zero inventory.

For a separately authorised retest, prioritise the unfinished Shenmue standard lookup with the same filters. Check the current balance and deployed revision first. A new combined run requires the full allowance. For PS2, compare how often explicit edition evidence resolves a review, including numbered title variants. Do not count case colours, dates or Standard Edition alone as pressing evidence.

## Search readiness before public testing

Keep the live test stopped pending separate agreement. No public access. The 14 December comparison recorded more pages for Silent Hill 2 but did not identify which query had more inventory. It cannot establish how many additional qualifying copies exist.

After an approved deployment, a completed expansion can offer **Check more eBay listings** if the original query has another page. Each click uses one standard reservation. Original query pages remain capped at five including page one. Alternative queries still cover page one only. Do not add the initial query breakdown to later-page results. The combined list keeps the first snapshot per ID, including inspected details, and suppresses listings found unavailable during this search. No expiry extension.

For the next authorised comparison, confirm the deployed version, candidate source and remaining allowance first. Preserve the earlier Shenmue failure retest as the first priority. Use identical filters and a time-bounded manual eBay UK comparison where permitted. Record only aggregate findings.

- Separate unknown titles and ambiguous aliases from marketplace failures, no inventory and a genuine absence of qualifying copies.
- Record additional unique visible copies and likely, review and excluded counts after each page. Where manual evidence permits, distinguish an eligible copy never retrieved from an eligible copy incorrectly excluded or held for review. Count uncertain cases separately.
- Check likely results for wrong game, platform, pressing, region and contents. Missing seller evidence remains uncertain. Review at least one common, scarce and ambiguous title per platform before judging readiness.
- Report eligible copies found against the manually checked sample and the number of provider requests spent. Do not claim whole-market recall. Catalogue size and synthetic fixtures cannot measure this.

## Proposed consolidated private comparison after #89

Internal plan only. The previous approval was used. Wait for separate owner approval for the live comparison and for any deployment. Verify the deployed revision, catalogue source, owner access, expected pilot state and 30/30 allowance before the first request. The independent preview is simulated. Never enable the legacy pilot against unmapped Wikidata IDs. A test on the incumbent deployment cannot validate the independent catalogue or undeployed changes.

Use the [same filters](#record-aggregates-only) as 14 December. Start with Shenmue standard to isolate the earlier failure. Stop on an unexpected error, missing access, a cap warning, misleading results or a partial run. Record the failure category and remaining allowance. No retries. After a successful standard search, expand once per game. Finish the three comparisons before any optional page checks.

| Order | Game | Standard likely / review / excluded | Expanded likely / review / excluded | New unique / duplicates | Details attempted / upgraded | Main blockers | Allowance left |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Shenmue, Dreamcast | — | — | — | — | — | — |
| 2 | Silent Hill 2, PS2 | — | — | — | — | — | — |
| 3 | Final Fantasy VII, PS1 | — | — | — | — | — | — |

Maximum 27 reservations for three standard searches, up to 12 expansion searches and up to 12 detail calls. If approved and supported by the deployed build, use at most one additional original-query page per game, only where offered. That caps the whole run at 30. Do not substitute extra manual detail calls, other games or retries. Record each optional page's incremental visible copies separately.

For each game, use the same short time window and a permitted manual UK comparison. Record aggregate counts of manually eligible copies seen, eligible copies retrieved, eligible copies wrongly excluded, eligible copies held for review, and misleading likely results. Keep unresolved cases separate. If a manual comparison is unavailable, leave those cells unmeasured. Do not save any listing content, identifiers, seller data or images. No notification or public trial.

## 15 December reassessment and proposed single-search audit

**The previous run stopped.** No approval for another search or deployment is implied. This smaller proposal supersedes repeating the three-game run. The goal is to identify which step lost an independently eligible copy. The owner comparison panel requires a later approved release.

| Observed search | Standard likely / review / excluded | Expanded likely / review / excluded | Extra unique in expansion | Automatic upgrades / checks |
| --- | --- | --- | ---: | ---: |
| 14 Dec, Final Fantasy VII, #75 | 2 / 29 / 19 | 8 / 44 / 59 | 61 | 2 / 4 |
| 14 Dec, Silent Hill 2, #75 | 1 / 17 / 32 | 1 / 36 / 58 | 45 | 0 / 4 |
| 15 Dec, Shenmue, #96 | 1 / 28 / 21 | 1 / 41 / 35 | 27 | 0 / 4 |
| 15 Dec, Silent Hill 2, #96 | 1 / 17 / 32 | Stopped | — | — |

Expansion repeats page one. The extra unique count compares its own searches. The changes in likely counts are net differences across snapshots. Of the 15 December Shenmue reviews, 41 had an edition blocker and 29 had a contents blocker, so at most 12 could have edition alone. For Silent Hill 2 on 14 December at most 6 of 36 reviews could have edition alone because 30 had contents blockers. These bounds are not counts of eligible copies. The 15 December Silent Hill 2 screenshot appears to have English packaging on. Its counts agree with 14 December but do not establish identical inputs or copies. The collection in review is an observed inclusion error, not a false likely match.

### Evidence needed before another ranking change

1. With separate approval, start with Shenmue on Dreamcast. Before viewing GrailRaven results, manually review the first five distinct non-sponsored fixed-price offers in the same UK video game category for the game and platform, in displayed order. Keep the same short time window. Avoid cherry-picking promising offers. Use only permitted manual viewing, no scraping, screenshots, saved notes about individual listings or automated photo processing. Keep sample tabs open only as needed.
2. Use the [14 December filters](#record-aggregates-only). Mark eligible only when there is clear evidence for the game, console, allowed retail release, PAL family, usable condition and complete required contents. Use ineligible for affirmative conflicts including collections, missing required contents or a different release. Put insufficient or conflicting evidence and unresolved variations in Unsure. A UK seller or case colour alone cannot establish release or edition.
3. Verify the approved build, incumbent catalogue, signed-in owner, pilot and allowance. Run one standard search only, costing one reservation. Stop on failure, misleading results, a warning or a filter mismatch. No retries, expansion, pagination or detail requests. In **Compare a manual eBay sample**, check the broad PAL settings match. Enter only the unique item numbers from the open tabs under the preassigned judgements, then compare once within five minutes. The panel reads the full current snapshot including hidden exclusions, independent of the selected results tab. It clears input after comparison and discards the report on rerender or expiry. Do not send item numbers in chat.
4. Record only game, platform, build, time window, filters, allowance before and after, and the aggregate counts below. Do not conflate an unmeasured cell with zero. A small sample identifies failure examples and cannot estimate whole-market recall or precision.

| Manual judgement | Likely | Review | Excluded | Absent | Unavailable | Ambiguous |
| --- | --- | --- | --- | --- | --- | --- |
| Eligible | — | — | — | — | — | — |
| Ineligible | — | — | — | — | — | — |
| Unsure | — | — | — | — | — | — |

Prioritise ineligible likely matches first. For eligible copies, likely plus review is visible coverage in the sample. Add excluded for coverage among classified candidates. Report unavailable and ambiguous separately. Absence only means missing from the loaded snapshot. Query coverage, ordering, listing changes and normalisation losses can all cause absence. An exclusion calls for checking the reported filter categories, which can overlap. A review calls for checking seller evidence and the edition-only subset. Never promote unresolved copies based on these counts.
