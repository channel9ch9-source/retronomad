// Prospective first-party consent/dispatch storage. Not a deployed migration.
// Never store eBay content, provider IDs, listing URLs, or seller data.
// Separate opt-in is required for possible-copy review notices; a legacy
// alert_requested flag alone is not enough.
export const HUNT_REVIEW_SCHEMA=`
CREATE TABLE IF NOT EXISTS hunt_review_consent (
 hunt_id TEXT PRIMARY KEY REFERENCES saved_hunts(id) ON DELETE CASCADE,
 owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 hunt_revision TEXT NOT NULL,
 opted_in INTEGER NOT NULL CHECK(opted_in IN (0,1)),
 changed_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS hunt_review_dispatch (
 notice_id TEXT PRIMARY KEY,
 owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 reserved_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_hunt_review_dispatch_owner ON hunt_review_dispatch(owner_id,reserved_at);
`;
const safeId=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(s);
const identity=(huntId,ownerId)=>safeId(huntId)&&safeId(ownerId);
const ACTIVE_JOIN=`
 FROM hunt_review_consent c JOIN saved_hunts h ON h.id=c.hunt_id AND h.owner_id=c.owner_id
 JOIN users u ON u.id=c.owner_id
 WHERE c.hunt_id=? AND c.owner_id=? AND c.opted_in=1
 AND h.status='ACTIVE' AND h.deleted_at IS NULL AND h.alert_requested=1
 AND c.hunt_revision=h.client_updated_at
`;
export function createReviewNoticeStore(db,{now=()=>new Date()}={}){
 if(!db||typeof db.prepare!=="function")throw Error("review_store_required");
 return {
  // Explicit opt-in belongs to the signed-in owner and a specific saved
  // target revision. Never infer consent from legacy alert_requested.
  async getConsentState(huntId,ownerId){
   if(!identity(huntId,ownerId))return null;
   const row=await db.prepare(`
    SELECT h.id AS huntId,h.client_updated_at AS revision,
      CASE WHEN c.opted_in=1 AND c.hunt_revision=h.client_updated_at
        AND h.status='ACTIVE' AND h.alert_requested=1 THEN 1 ELSE 0 END AS optedIn
    FROM saved_hunts h LEFT JOIN hunt_review_consent c ON c.hunt_id=h.id AND c.owner_id=h.owner_id
    WHERE h.id=? AND h.owner_id=? AND h.deleted_at IS NULL
   `).bind(huntId,ownerId).first();
   return row?{huntId:row.huntId,revision:row.revision,optedIn:row.optedIn===1}:null;
  },
  async setConsent({huntId,ownerId,revision,optedIn}={}){
   if(!identity(huntId,ownerId)||typeof optedIn!=="boolean"||
      (optedIn&&(typeof revision!=="string"||!revision||revision.length>100)))return null;
   // Opt-out remains possible for paused hunts and stale clients. Opt-in
   // must match the current active revision; the SQL check is atomic.
   const row=await db.prepare(`
    INSERT INTO hunt_review_consent(hunt_id,owner_id,hunt_revision,opted_in,changed_at)
    SELECT h.id,h.owner_id,h.client_updated_at,?,?
    FROM saved_hunts h JOIN users u ON u.id=h.owner_id
    WHERE h.id=? AND h.owner_id=? AND h.deleted_at IS NULL
      AND (?=0 OR (h.status='ACTIVE' AND h.alert_requested=1 AND h.client_updated_at=?))
    ON CONFLICT(hunt_id) DO UPDATE SET hunt_revision=excluded.hunt_revision,
      opted_in=excluded.opted_in,changed_at=excluded.changed_at
    WHERE hunt_review_consent.owner_id=excluded.owner_id
    RETURNING hunt_id AS huntId,hunt_revision AS revision,opted_in AS optedIn
   `).bind(optedIn?1:0,now().toISOString(),huntId,ownerId,optedIn?1:0,revision||"").first();
   return row?{huntId:row.huntId,revision:row.revision,optedIn:row.optedIn===1}:null;
  },
  async loadConsent(huntId,ownerId){
   if(!identity(huntId,ownerId))return null;
   try{
    const row=await db.prepare("SELECT h.id AS huntId,h.owner_id AS ownerId,h.client_updated_at AS revision,u.email_display AS email"+ACTIVE_JOIN).bind(huntId,ownerId).first();
    return row?{...row,active:true,reviewAlertOptIn:true}:null;
   }catch{return null;}
  },
  async claimSend({noticeId,huntId,ownerId,huntRevision}={}){
   if(!safeId(noticeId)||!identity(huntId,ownerId)||typeof huntRevision!=="string"||!huntRevision)return false;
   try{
    const time=now(),ts=time.toISOString(),cutoff=new Date(time.getTime()-86400000).toISOString();
    // Single SQL statement rechecks consent/revision and atomically reserves
    // at most one review notice per owner in a rolling day. The ledger
    // intentionally retains only opaque notice ID, owner ID and time, so
    // deleting a hunt cannot reset the account's cooldown.
    const row=await db.prepare(`
      INSERT INTO hunt_review_dispatch(notice_id,owner_id,reserved_at)
      SELECT ?,h.owner_id,?`+ACTIVE_JOIN+`
      AND h.client_updated_at=?
      AND NOT EXISTS (SELECT 1 FROM hunt_review_dispatch d WHERE d.owner_id=h.owner_id AND d.reserved_at>?)
      ON CONFLICT(notice_id) DO NOTHING RETURNING notice_id
    `).bind(noticeId,ts,huntId,ownerId,huntRevision,cutoff).first();
    return row?.notice_id===noticeId;
   }catch{return false;}
  },
  async prune(){
   try{
    const cutoff=new Date(now().getTime()-7*86400000).toISOString();
    await db.prepare("DELETE FROM hunt_review_dispatch WHERE reserved_at < ?").bind(cutoff).run();
    return true;
   }catch{return false;}
  }
 };
}
