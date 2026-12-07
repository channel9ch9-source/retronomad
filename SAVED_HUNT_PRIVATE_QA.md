# Saved Hunt private QA gate

This branch is development only. Both private consent and manual dry-run flags default to false. Do not deploy or enable scheduling or delivery until the current commit passes regression and isolated Worker validation.

## Owner-only acceptance checks after approved deployment

- Confirm normal public wishlist has no private controls.
- Confirm private preview in a signed-out browser reveals no consent or monitoring controls.
- With the authorized owner session, create or sync an active test hunt. Verify legacy alert preference alone is not consent.
- Explicitly opt in, reload, confirm consent, then withdraw and confirm it stays off.
- With separate authorization to enable the manual dry run, check two hunts for the same game with distinct filters. Expect one shared lookup, separately assessed results, no listing storage and no email.
- Check the quota, disabled flags, stale revision, pause/deletion and revoked session paths. The UI must not claim a verified copy from seller evidence.
- Disable both preview flags when testing is complete.

## CI recovery, 7 December 2026

GitHub reported startup_failure with no jobs for current code at 860fe430c8a34aac24a03e1a8eb112f8ffe56cdc (runs 47900801777 and 47900805100). Owner screenshot confirms the platform's unexpected startup error, not a failing test assertion. Retry-failed-jobs API returned HTTP 403 "This workflow run cannot be retried" for both. This documentation-only commit provides a fresh pull-request event. No application changes, spending or production deployment. Last fully validated head is 1690088103160eda09c117c565c9dfd3215eaebf (304 tests plus isolated Worker checks). Do not infer the current code passes until current validation completes.
