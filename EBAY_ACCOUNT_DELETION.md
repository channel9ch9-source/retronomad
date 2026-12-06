# eBay marketplace account deletion — initial compliance listener

## Scope

Owner has created both Sandbox and Production keysets as an individual. Production remains disabled pending account-deletion compliance. No exemption requested. This branch starts from main, not the unrelated draft Wikidata PR #11. Do not change the catalogue, IGDB gates, marketplace provider, alert delivery, D1 schema or production deployment as part of this PR.

References: [eBay marketplace account deletion guide](https://developer.ebay.com/develop/guides/buy/marketplace-user-account-deletion), [eBay official Node notification SDK](https://github.com/eBay/event-notification-nodejs-sdk), [Cloudflare crypto support](https://developers.cloudflare.com/workers/runtime-apis/nodejs/crypto/).

## Endpoint and current data boundary

Canonical URL: https://grailraven.com/api/ebay/account-deletion (not live until approved deployment).
GET challenge: SHA-256 of challenge code + verification token + exact canonical URL; JSON response, no caching.
POST: bounded input, ECC signature verification using the key from the authenticated eBay production Notification API, limited in-memory public key cache for one hour and application token cache until expiry. Invalid signatures rejected; upstream verification failures return 503, never acknowledge unverified notices. The trusted key digest is used (SHA1/SHA256; SHA1 default follows official Node SDK). A real eBay notification test is still needed to confirm interoperability. No notification payload or personal identifiers persisted or logged by the listener.

The existing Worker has no active eBay API adapter or linked eBay identities, and marketplace monitoring is disabled. The existing D1 hunt_matches and notification_queue tables are checked for eBay sources before acknowledging a valid deletion notice. The handler returns 503 if provider monitoring is enabled, either table has eBay records, or the check fails. It does not delete unrelated GrailRaven user accounts or blindly erase other providers' listings. This is a zero-eBay-user-data implementation, NOT a general-purpose deletion engine. Before activating any eBay API inventory retention, caches, seller data, account linkage, history or notifications: implement targeted deletion across all stores, logs and backups as appropriate, review retention and prevent reintroduction. Confirm production has no eBay API user data and review other storage/logging before registering. Keep eBay search and monitoring disabled until separate approvals and privacy review.

## Configuration (owner only, after CI and deployment review)

Use Cloudflare Worker retronomad-app secrets (Settings > Variables and Secrets; never plaintext variables, GitHub files, chat or screenshots):
- EBAY_DELETION_VERIFICATION_TOKEN — privately generated 32–80 chars matching [A-Za-z0-9_-]; e.g. generate 32 random bytes as 64 hex chars in a local password manager or PowerShell.
- EBAY_PRODUCTION_CLIENT_ID — production App ID.
- EBAY_PRODUCTION_CLIENT_SECRET — production Cert ID.

Production OAuth is expected to be disabled until eBay validates the GET challenge; the GET does not require OAuth. POST verification needs active production credentials; don't bypass failed verification. Save the secrets privately, deploy reviewed code using existing controlled deployment workflow, verify the challenge against a locally computed digest without exposing token, and confirm production storage boundary. Do not submit the eBay endpoint until ready to receive real notifications. In eBay Alerts & Notifications, select Marketplace Account Deletion, exemption off, contact@grailraven.com for failure notices, exact URL above and matching token. Save; then send test notification and confirm verified POST and compliance status. If test fails, diagnose without disabling validation or disclosing payloads. Production keyset activation is separate from Buy Browse production access.

CI: run existing full app suite plus new six fixture tests with synthetic ECC keypairs/mock eBay API, no secrets/live calls. Worker Node compatibility flag explicitly set in deployment config; no changes to production configuration have been made. Before any merge/deployment, review CI and verify Worker bundle compatibility. No automated production deployment is authorised by this PR.

## First CI correction — 6 December 2026

Run 47678045960 passed 244/245 regression tests. The production public-key retrieval fixture failed with HTTP 503 rather than 204. Reproduced the PEM parser error locally: inserting extra newlines into a conventional multiline key causes Node crypto to reject it. Corrected the parser to validate the PEM envelope and decode the base64 SPKI DER payload, preserving ECC key-type and signature checks. Added regression coverage for compact PEM, malformed data and RSA keys. Revised CI and real eBay interoperability remain unconfirmed; do not deploy until validation and configuration review.

## Configuration and pre-deployment review — 6 December 2026

Run 47678946550 confirmed 246/246 regression tests passed, smoke script syntax and static asset build passed (existing 8462 catalogue records). Owner reports all three required Production Worker secrets added in Cloudflare; values not received or independently verified. Existing manual deployment workflow provisions existing provider/email secrets and uses generated config. Cloudflare Wrangler documentation confirms existing encrypted secrets are preserved on deploy. Added isolated Worker runtime validation using synthetic keys, mocked network and local D1; awaiting result before merging/deploying. This additionally verifies signed POST, tampering rejection and storage guard in workerd, rather than only Node. PR #11 remains untouched. No real eBay registration or deployment performed. After successful runtime validation, separately approve merge and manual deployment, test canonical live challenge, verify production data boundary and then subscribe/test in eBay.

## Worker runtime CI correction — 6 December 2026

Run 47680319391 failed before the Worker started: installed Miniflare did not expose the named createFetchMock export. Replaced that test-only helper with Miniflare's outboundService fixture, explicitly returning synthetic responses only for the two expected eBay URLs, checking authorization and expected call count, and rejecting all other outbound requests. No production endpoint code or verification checks changed. Runtime result still pending.

Second runtime attempt 47680419820 also failed before Worker startup, because the resolved Miniflare constructor rejected legacy top-level options and expected a workers array. Pin the test-only dependency to published Miniflare 4.20260521.0, verify the installed version explicitly, and configure a named worker in the workers array with isolated D1 and outbound fixture. No changes to deployment tooling or production code. Runtime test still needs to pass.

Third runtime attempt 47680572829 installed the pinned version but reported four high severity dependency vulnerabilities, then failed on ERR_MODULE_PARSE because Miniflare defaults .js dependencies to CommonJS. Removed the outdated test-only pin, restored the repository's ordinary Wrangler dependency installation, retained named workers-array configuration, and added explicit ESModule rules for .js per https://developers.cloudflare.com/workers/testing/miniflare/core/modules/. No production code changed. Full runtime validation remains a gate; do not weaken signature or storage checks to pass.

Fourth runtime attempt 47680683978 confirmed npm resolved Wrangler 4.171.0 with Miniflare 5.20261201.0-beta and zero reported vulnerabilities. Its constructor rejected v4 options, now requiring worker.config. Cloudflare's v5 changelog and source (workers-sdk packages/miniflare/src/config/v4-convert.ts) document the official convertV4MiniflareOptions migration helper and removal of automatic module graph discovery. Updated test to bundle existing Worker source as explicit ESM using the installed esbuild tooling, use the official converter with an explicit module list, and dispatch directly through the worker service binding so canonical host is retained. No production endpoint edits; runtime result remains outstanding.

Fifth runtime attempt 47680822377 progressed past the v5 option validation but aborted inside a Node worker thread: `require is not defined in ES module scope` at `[eval1]`. The inline `node --input-type=module` invocation is incompatible with the runtime's eval-based CommonJS worker thread. Extracted the unchanged runtime assertions into scripts/verify-ebay-worker-runtime.mjs and invoked it as an ordinary Node file with no inherited input-type flags, plus phase diagnostics. This is a targeted correction of the harness, not a verified runtime success. No production changes or deployment. Check Actions logs directly rather than asking the owner to repeatedly report status.

## Signed POST diagnosis — 6 December 2026

Run 47680956040 successfully bundled and started workerd, initialized isolated D1, and passed the exact GET challenge, but signed POST returned 503. Fixture-only diagnostics in run 47681127772 (ordinary app validation green) pinpointed `TypeError: Invalid redirect value. Use "follow" or "manual". To use "error", enable the fetch_redirect_error compatibility flag.` No outbound calls were attempted. Added the explicitly required `fetch_redirect_error` flag alongside `nodejs_compat` in both deployment config generator and isolated runtime fixture, preserving strict rejection of redirects for OAuth and public-key requests. Full runtime success remains unverified. No deployment or merge; no changes to catalogue or marketplace settings.
