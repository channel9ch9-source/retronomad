// Prospective first-party schedule state. No cron, upstream requests, email,
// listing identifiers, derived match state or changes to the legacy monitor.
// Leases protect overlapping scheduler invocations; the caller must still
// revalidate consent/revision immediately before and after a provider lookup.
export const HUNT_SCHEDULE_SCHEMA=`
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
`;
const safeId=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(s);
export function createHuntScheduleStore(db,{now=()=>new Date(),newLeaseId=()=>crypto.randomUUID()}={}){
 if(!db||typeof db.prepare!=="function")throw Error("schedule_database_required");
 return {
  // Server-internal selection only. Select the oldest due account first,
  // not an account supplied by a browser. Ignore live leases.
  async listDueOwners({limit=5}={}){
   if(!Number.isInteger(limit)||limit<1||limit>10)throw Error("invalid_due_owner_limit");
   const stamp=now().toISOString();
   const result=await db.prepare(`
    SELECT h.owner_id AS ownerId,MIN(CASE WHEN s.hunt_revision=h.client_updated_at THEN s.next_due_at ELSE h.client_updated_at END) AS oldest
    FROM saved_hunts h
    JOIN users u ON u.id=h.owner_id
    JOIN hunt_review_consent c ON c.hunt_id=h.id AND c.owner_id=h.owner_id
    LEFT JOIN hunt_review_schedule s ON s.hunt_id=h.id AND s.owner_id=h.owner_id
    WHERE h.status='ACTIVE' AND h.deleted_at IS NULL AND h.alert_requested=1
      AND c.opted_in=1 AND c.hunt_revision=h.client_updated_at
      AND (s.lease_until IS NULL OR s.lease_until<=?)
      AND (s.hunt_revision IS NULL OR s.hunt_revision<>h.client_updated_at OR s.next_due_at<=?)
    GROUP BY h.owner_id ORDER BY oldest,h.owner_id LIMIT ?
   `).bind(stamp,stamp,limit).all();
   if(!Array.isArray(result.results))throw Error("due_owner_list_unavailable");
   return result.results.map(row=>row.ownerId).filter(safeId);
  },
  async claimDue(ownerId,{limit=25,leaseMinutes=5,recurringOnly=false}={}){
   if(typeof recurringOnly!=="boolean"||!safeId(ownerId)||!Number.isInteger(limit)||limit<1||limit>50||!Number.isInteger(leaseMinutes)||leaseMinutes<1||leaseMinutes>10)throw Error("invalid_schedule_claim");
   const time=now(),stamp=time.toISOString(),until=new Date(time.getTime()+leaseMinutes*60000).toISOString(),leaseId=newLeaseId();
   if(!safeId(leaseId))throw Error("invalid_lease_id");
   // One SQLite statement atomically selects and leases current eligible hunts.
   // Missing or edited schedule state is due, unless a prior lease is still live.
   const result=await db.prepare(`
    INSERT INTO hunt_review_schedule(hunt_id,owner_id,hunt_revision,next_due_at,lease_id,lease_until)
    SELECT h.id,h.owner_id,h.client_updated_at,?, ?, ?
    FROM saved_hunts h
    JOIN users u ON u.id=h.owner_id
    JOIN hunt_review_consent c ON c.hunt_id=h.id AND c.owner_id=h.owner_id
    LEFT JOIN hunt_review_schedule s ON s.hunt_id=h.id AND s.owner_id=h.owner_id
    WHERE h.owner_id=? AND h.status='ACTIVE' AND h.deleted_at IS NULL
      AND h.alert_requested=1 AND c.opted_in=1 AND c.hunt_revision=h.client_updated_at
      AND (s.lease_until IS NULL OR s.lease_until<=?)
      AND (s.hunt_revision IS NULL OR s.hunt_revision<>h.client_updated_at OR s.next_due_at<=?)
      ${recurringOnly?"AND EXISTS (SELECT 1 FROM hunt_review_recurring_consent r WHERE r.hunt_id=h.id AND r.owner_id=h.owner_id AND r.hunt_revision=h.client_updated_at AND r.policy_version=\u0027possible-copy-review-v1\u0027 AND r.expires_at>?)":""}
    ORDER BY COALESCE(s.next_due_at,''),h.id LIMIT ?
    ON CONFLICT(hunt_id) DO UPDATE SET hunt_revision=excluded.hunt_revision,
      next_due_at=excluded.next_due_at,lease_id=excluded.lease_id,lease_until=excluded.lease_until
    WHERE hunt_review_schedule.owner_id=excluded.owner_id
      AND (hunt_review_schedule.lease_until IS NULL OR hunt_review_schedule.lease_until<=?)
    RETURNING hunt_id AS huntId,hunt_revision AS revision
   `).bind(stamp,leaseId,until,ownerId,stamp,stamp,...(recurringOnly?[stamp]:[]),limit,stamp).all();
   if(!Array.isArray(result.results))throw Error("schedule_claim_unavailable");
   return {leaseId,expiresAt:until,hunts:result.results.map(row=>({huntId:row.huntId,revision:row.revision}))};
  },
  // Load first-party target only while this exact lease is current and eligible.
  // Reuse before an outbound lookup and before consuming its result.
  async loadClaimedHunt({ownerId,huntId,revision,leaseId}={}){
   if(!safeId(ownerId)||!safeId(huntId)||!safeId(leaseId)||typeof revision!=="string"||!revision)return null;
   const stamp=now().toISOString();
   const row=await db.prepare(`
    SELECT h.id,h.target_json FROM hunt_review_schedule s
    JOIN saved_hunts h ON h.id=s.hunt_id AND h.owner_id=s.owner_id
    JOIN hunt_review_consent c ON c.hunt_id=h.id AND c.owner_id=h.owner_id
    JOIN users u ON u.id=h.owner_id
    WHERE s.owner_id=? AND s.hunt_id=? AND s.hunt_revision=? AND s.lease_id=? AND s.lease_until>?
      AND h.client_updated_at=s.hunt_revision AND c.hunt_revision=h.client_updated_at
      AND c.opted_in=1 AND h.alert_requested=1 AND h.status='ACTIVE' AND h.deleted_at IS NULL
   `).bind(ownerId,huntId,revision,leaseId,stamp).first();
   if(!row)return null;
   let target;try{target=JSON.parse(row.target_json);}catch{return null;}
   if(!target||typeof target!=="object"||Array.isArray(target))return null;
   return {id:row.id,target,status:"ACTIVE",alertRequested:true,nextCheckAt:null};
  },
  async complete({ownerId,huntId,revision,leaseId,delayMinutes=60}={}){
   if(!safeId(ownerId)||!safeId(huntId)||!safeId(leaseId)||typeof revision!=="string"||!revision||
      !Number.isInteger(delayMinutes)||delayMinutes<5||delayMinutes>1440)return false;
   const time=now(),stamp=time.toISOString(),next=new Date(time.getTime()+delayMinutes*60000).toISOString();
   // Stale/expired lease, edited hunt and withdrawn consent cannot commit.
   const row=await db.prepare(`
    UPDATE hunt_review_schedule SET next_due_at=?,lease_id=NULL,lease_until=NULL
    WHERE hunt_id=? AND owner_id=? AND hunt_revision=? AND lease_id=? AND lease_until>?
    AND EXISTS (SELECT 1 FROM saved_hunts h JOIN hunt_review_consent c
      ON c.hunt_id=h.id AND c.owner_id=h.owner_id
      WHERE h.id=hunt_review_schedule.hunt_id AND h.owner_id=hunt_review_schedule.owner_id
      AND h.client_updated_at=hunt_review_schedule.hunt_revision
      AND c.hunt_revision=h.client_updated_at AND c.opted_in=1 AND h.alert_requested=1
      AND h.status='ACTIVE' AND h.deleted_at IS NULL)
    RETURNING hunt_id
   `).bind(next,huntId,ownerId,revision,leaseId,stamp).first();
   return row?.hunt_id===huntId;
  }
 };
}
