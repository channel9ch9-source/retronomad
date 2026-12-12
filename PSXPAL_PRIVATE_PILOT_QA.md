# Owner-only search and reference checks

## Status on 11 December 2026

The approved #70 deployment on 11 December removed the manually set pilot variable. See the [current handoff](CURRENT_HANDOFF_2026-12-06.md) for the latest deployment and gate status. The Worker module contains two PSX PAL Database v2026.12 packaging references, rows 292 and 329, for German and Spanish Platinum Final Fantasy VII. The [separate documentary proposal](PSXPAL_PILOT_SOURCE_REVIEW_2026-12-11.md) adds 15 UK-labelled rows offline. Do not activate those as part of this QA. The earlier owner trial found no conclusive live example of either pilot code.

## Before any live request

Obtain owner approval for the production deployment, configuration and bounded owner test. Use the validated main revision. The explicit `owner-search-test-psxpal` profile enables the owner-only interactive search and the two reviewed pilot rows together. Ordinary `owner-search-test` enables the same private search without the pilot. Every other profile explicitly disables the pilot. Keep public eBay access, scheduled monitoring and email off. Do not change limits. Check the deployed revision, owner session and server variables first. If the pilot is unavailable, report that comparison as untested. Flag changes and rollback need separate permission unless already authorised.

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

## Which searches add coverage?

Open **What each search found** after expansion. The list order follows the planner. The built catalogue and planner on 11 December produced the following queries.

| Game | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| Final Fantasy VII | Final Fantasy VII PS1 | Final Fantasy 7 PS1 | FF7 PS1 | Final Fantasy VII PlayStation |
| Silent Hill 2 | Silent Hill 2 PS2 | Silent Hill II PS2 | 寂静岭2 PS2 | Silent Hill 2 PlayStation 2 |
| Shenmue | Shenmue Dreamcast | Project Berkley Dreamcast | Shenmue Sega Dreamcast | Shenmue Isshou Yokosuka Dreamcast |

For each slot record the number returned and the three **Only here** counts. Returned means distinct normalised IDs on that page, including listings that other queries also retrieved. Only here means found by that query and none of the other completed searches, split into likely, review and excluded after automatic inspection. Unavailable listings removed by that inspection do not count in those three totals. Repeated IDs do not gain extra credit. Later manual checks do not rewrite this snapshot. Partial search runs withhold the comparison. The original standard search is a separate observation.

These counts help identify calls that add possible copies. They cannot measure all available stock or show what would have been returned on later pages. If the same slot repeatedly adds no useful copies, investigate a bounded alternative in its place. Do not discard catalogue aliases based on a single page, or weaken the matcher to make a query look productive.
