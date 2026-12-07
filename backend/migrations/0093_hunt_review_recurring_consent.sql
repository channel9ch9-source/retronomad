-- Draft: separate recurring-consent grant. First-party metadata only.
CREATE TABLE IF NOT EXISTS hunt_review_recurring_consent (
 hunt_id TEXT PRIMARY KEY REFERENCES saved_hunts(id) ON DELETE CASCADE,
 owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 hunt_revision TEXT NOT NULL,
 policy_version TEXT NOT NULL CHECK(policy_version='possible-copy-review-v1'),
 accepted_at TEXT NOT NULL,
 expires_at TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS invalidate_recurring_consent_on_preview_update
AFTER UPDATE ON hunt_review_consent
WHEN OLD.opted_in<>NEW.opted_in OR OLD.hunt_revision<>NEW.hunt_revision OR OLD.owner_id<>NEW.owner_id
BEGIN
 DELETE FROM hunt_review_recurring_consent WHERE hunt_id=OLD.hunt_id AND owner_id=OLD.owner_id;
END;
CREATE TRIGGER IF NOT EXISTS invalidate_recurring_consent_on_preview_delete
AFTER DELETE ON hunt_review_consent
BEGIN
 DELETE FROM hunt_review_recurring_consent WHERE hunt_id=OLD.hunt_id AND owner_id=OLD.owner_id;
END;
CREATE TRIGGER IF NOT EXISTS invalidate_schedule_on_recurring_insert
AFTER INSERT ON hunt_review_recurring_consent
BEGIN
 DELETE FROM hunt_review_schedule WHERE hunt_id=NEW.hunt_id AND owner_id=NEW.owner_id;
END;
CREATE TRIGGER IF NOT EXISTS invalidate_schedule_on_recurring_delete
AFTER DELETE ON hunt_review_recurring_consent
BEGIN
 DELETE FROM hunt_review_schedule WHERE hunt_id=OLD.hunt_id AND owner_id=OLD.owner_id;
END;
