-- First-party consent and dispatch metadata only. No listing data.

CREATE TABLE IF NOT EXISTS hunt_review_consent (
 hunt_id TEXT PRIMARY KEY REFERENCES saved_hunts(id) ON DELETE CASCADE,
 owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 hunt_revision TEXT NOT NULL,
 opted_in INTEGER NOT NULL CHECK(opted_in IN (0,1)),
 changed_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS hunt_review_dispatch (
 notice_id TEXT PRIMARY KEY,
 hunt_id TEXT NOT NULL REFERENCES saved_hunts(id) ON DELETE CASCADE,
 owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 reserved_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_hunt_review_dispatch_owner ON hunt_review_dispatch(owner_id,reserved_at);
