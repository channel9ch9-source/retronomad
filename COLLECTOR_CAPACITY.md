# Collector capacity and operating economics

12 December 2026 • UK eBay • Planning exercise based on main through #78

**Recommendation.** Validate search value before selling frequent alerts. At the provisional £3.99 price, 26 paying collectors produce £103.74 gross monthly. Under the illustrative assumptions below, two hourly hunts per payer already exceed the monitor budget at that milestone. One summary-only hourly hunt per payer with no sharing would require 650 calls per 25 buckets. That fits the hypothetical 1,000-call monitor lane. It still needs multi-user scheduling, coverage validation and permission. Nothing here enables public access.

## What is known

- The [handover](CURRENT_HANDOFF_2026-12-06.md) records the owner's 7 December Developer Analytics result for production buy.browse, 5,000 calls per 86,400 seconds. Treat that as historical. Recheck [application limits](https://developer.ebay.com/api-docs/developer/analytics/resources/rate_limit/methods/getRateLimits) before launch. Exclude the separate bulk resource. The requested increase to 10,000 and UK Feed, storage, refresh and notice permissions remain unconfirmed. No duplicate submission.
- [Production private search](backend/ebay-private-worker.js) allows one authorised owner and 30 interactive reservations across the current and previous 24 UTC hours. Scheduled review and email are off. Current public eBay customer capacity is zero. The [library defaults](backend/ebay-call-budget.js) of 3,000 interactive and 1,000 monitor reservations are a hypothetical split, with an enforced combined local ceiling of 4,000. An unused slot in one lane cannot help the other. No new settings are proposed for tonight.
- One [standard search](backend/ebay-search-response.js) costs one call, with up to four extra single-page requests. [Expansion](backend/ebay-expanded-discovery.js) repeats the original query and can issue three more first-page searches and four item checks. At 50 rows per query that can mean up to 200 summaries before deduplication. Standard plus full expansion plus one manual detail costs ten. Failures can consume reservations. Local filters and side-by-side comparison in #77–78 add no Browse calls. OAuth, image display and database work are separate.
- The disabled [restricted trial](backend/ebay-restricted-owner-notice-trial.js) claims up to two hunts for one owner, plans **one** game/platform group per hourly tick, checks one recent page of up to 20 rows and permits at most two optional details. Its 100-call trial monitor limit is separate from the planning default. Two distinct games cannot both be checked in one tick. The [batch exercise](backend/ebay-scheduled-owner-review.js) is separate from that cron and also bounded. The [planner](backend/ebay-hunt-plan.js) shares a query only within the same batch. Identical filters reuse evaluation there. No cross-run inventory cache is assumed.
- The one-hour lookback can leave gaps after a delayed or missed tick. Changing cadence alone misses inventory. One page can also truncate busy titles. The [notice store](backend/hunt-review-recurring-store.js) permits one reservation per owner per rolling day, independent of hunt count. Provider acceptance does not prove delivery. Current capped hunts cannot establish a confirmed delivered total from estimated postage. Do not market guaranteed price alerts.

## Reproduce and change assumptions

Run `node scripts/render-collector-capacity.mjs > /tmp/collector-capacity.html` and open the file offline. The [model](scripts/collector-capacity.mjs) and [tests](tests/collector-capacity.test.mjs) use no dependencies, live listings, account data or provider credentials.

MAU means distinct monthly active collectors including free users. Assume 15% active on a typical day, two standard search sessions each, 25% expanding to the full eight additional calls, 0.25 extra pages and 0.5 manual checks per session. That gives 3.75 calls per session. Assume 5% of MAU pay, two monitored hunts per payer, none for free accounts, 80% distinct query groups after sharing, 24 rounds per day and 0.25 detail calls per group per round. Free users can still save searches in this scenario. These are inputs for sensitivity testing, not usage evidence or entitlements.

| MAU | Daily active | Paying | Distinct groups | Search/day | Monitor/day | Total/day | Search / monitor in 25 buckets |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 15 | 5 | 8 | 113 | 240 | 353 | 118 / 250 |
| 520 | 78 | 26 | 42 | 585 | 1,260 | 1,845 | 610 / **1,313** |
| 1,000 | 150 | 50 | 80 | 1,125 | 2,400 | 3,525 | 1,172 / **2,500** |
| 10,000 | 1,500 | 500 | 800 | 11,250 | 24,000 | 35,250 | **11,719** / **25,000** |

Round paying accounts down, active users and query groups up. At least one group is needed for any monitored hunts. Round daily calls up by lane. For 25 buckets assume level search traffic times 25/24 and synchronised rounds with one extra boundary round. Bold entries exceed the example lane. Bursts, missed pages, demand variation and retry work can reduce headroom. These are average workload estimates, not concurrency or latency guarantees.

### Which changes help

- At 1,000 MAU, the monitor lane covers 32 distinct hourly groups at 1.25 calls per group per round, or 40 summary-only. Even 50 paying members each tracking one different game hourly would need 1,250 reservations without details. Doubling eBay's quota alone leaves the local and scheduling limits unchanged.
- With 80 distinct groups, eight rounds per day would use 900 monitor reservations per 25 buckets at the same detail rate. This only works if the whole three-hour interval can be covered. A second page for every group takes that to 1,620. Require gap recovery, pagination bounds and measured freshness before offering any cadence.
- At 10,000 MAU even search alone exceeds the requested 10,000/day. Removing expansions reduces estimated daily search demand to 5,250 but sacrifices discovery. Reuse the first page only where permitted and fresh. Even avoiding one repeated baseline per expansion saves just 750 calls/day at this scale. Prioritise approved feed access and/or a larger quota supported by measured demand.
- Distinguish active from paying scale. At 5% conversion, 1,000 subscribers require 20,000 MAU and about 70,500 calls/day under these inputs. No assumption of additional accounts, quota pooling or automatic commercial approval.

## Money and decision thresholds

The [business direction](BUSINESS_DIRECTION.md) suggests £3.99 monthly. Illustrative costs only, £50 per month fixed, £0.05 per MAU per month, 2% plus £0.20 per monthly payment. These are stress inputs, not invoices or tariff claims. They imply £3.7102 per payer before operating overhead. No affiliate income. No allowance for VAT, annual discounts, refunds, labour, acquisition, or incremental feed/licence costs. Results below are pre-tax scenario balances, conditional on being able to serve that audience.

| MAU | Gross monthly at 5% | Fees + overhead | Balance at 5% | Balance at 2% / 10% | Break-even payers at same MAU |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | £19.95 | £56.40 | −£36.45 | −£47.58 / −£17.90 | 15 |
| 1,000 | £199.50 | £113.99 | £85.51 | −£25.80 / £271.02 | 27 |
| 10,000 | £1,995.00 | £689.90 | £1,305.10 | £192.04 / £3,160.20 | 149 |

At 1,000 MAU and 5% paid, the **entire** operating budget after illustrative payment fees is £185.51 per month before any profit. A further £100 monthly licence beyond the assumed £100 overhead makes the balance negative. Higher conversion increases both revenue and monitoring demand.

## Before any controlled public trial

1. Complete the [owner comparison](PSXPAL_PRIVATE_PILOT_QA.md). Measure marginal likely copies from extra calls, known misses and misleading results. Three titles can guide retrieval work but cannot establish conversion or real traffic distributions.
2. Confirm written provider permissions and effective quotas. Measure anonymous aggregate calls per session, peak 25-bucket use, page overflow, distinct groups per due batch and detail yield. Do not persist listing IDs, seller data or queries for analytics.
3. Prove a fair, bounded scheduler offline. Test two distinct simultaneous games, a delayed tick, consent withdrawal, provider throttling, a full page and duplicate delivery prevention. Measure Worker CPU and subrequests, D1 reads/writes and contention on the shared budget counter. Budget authentication email separately from hunt notices.
4. Replace cost assumptions with account-specific figures before setting prices. Recheck [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [D1](https://developers.cloudflare.com/d1/platform/pricing/), [Resend](https://resend.com/pricing), [UK payments](https://stripe.com/gb/pricing) and any catalogue licence and support expenses. Pricing pages were unavailable during this assessment. No spend or new integration is assumed.
