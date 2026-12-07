-- Proposed first-party schedule and lease timestamps only. No listing data.

CREATE TABLE IF NOT EXISTS hunt_review_schedule (
 hunt_id TEXT PRIMARY KEY REFERENCES saved_hunts(id) ON DELETE CASCADE,
 owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 hunt_revision TEXT NOT NULL,
 next_due_at TEXT NOT NULL,
 lease_id TEXT,
 lease_until TEXT,
 CHECK ((lease_id IS NULL AND lease_until IS NULL) OR (lease_id IS NOT NULL AND lease_until IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_hunt_review_schedule_due ON hunt_review_schedule(owner_id,next_due_at);
CREATE TRIGGER IF NOT EXISTS invalidate_hunt_review_schedule_on_consent_update
AFTER UPDATE ON hunt_review_consent
WHEN OLD.opted_in<>NEW.opted_in OR OLD.hunt_revision<>NEW.hunt_revision OR OLD.owner_id<>NEW.owner_id
BEGIN
 DELETE FROM hunt_review_schedule WHERE hunt_id=OLD.hunt_id AND owner_id=OLD.owner_id;
END;
CREATE TRIGGER IF NOT EXISTS invalidate_hunt_review_schedule_on_consent_delete
AFTER DELETE ON hunt_review_consent
BEGIN
 DELETE FROM hunt_review_schedule WHERE hunt_id=OLD.hunt_id AND owner_id=OLD.owner_id;
END;
