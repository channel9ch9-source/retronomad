// Draft first-party recurring consent and lease-bound send reservation.
// Not exposed by any route. Caller must authenticate owner and obtain the
// separate, informed recurring consent; preview consent never grants it.
export const RECURRING_POLICY="possible-copy-review-v1";
const safe=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(s);
const validRevision=s=>typeof s==="string"&&s.length>0&&s.length<=100;
const joined=`
 FROM hunt_review_schedule s
 JOIN saved_hunts h ON h.id=s.hunt_id AND h.owner_id=s.owner_id
 JOIN users u ON u.id=h.owner_id
 JOIN hunt_review_consent c ON c.hunt_id=h.id AND c.owner_id=h.owner_id
 JOIN hunt_review_recurring_consent r ON r.hunt_id=h.id AND r.owner_id=h.owner_id
 WHERE s.hunt_id=? AND s.owner_id=? AND s.hunt_revision=? AND s.lease_id=? AND s.lease_until>?
 AND h.client_updated_at=s.hunt_revision AND h.status='ACTIVE' AND h.deleted_at IS NULL AND h.alert_requested=1
 AND c.opted_in=1 AND c.hunt_revision=h.client_updated_at
 AND r.hunt_revision=h.client_updated_at AND r.policy_version='possible-copy-review-v1' AND r.expires_at>?
`;
export function createRecurringReviewStore(db,{now=()=>new Date()}={}){
 if(!db||typeof db.prepare!=="function")throw Error("recurring_database_required");
 const leaseValid=({huntId,ownerId,revision,leaseId}={})=>safe(huntId)&&safe(ownerId)&&validRevision(revision)&&safe(leaseId);
 return {
  async getState({huntId,ownerId}={}){
   if(!safe(huntId)||!safe(ownerId))return null;
   const row=await db.prepare(`
    SELECT h.id AS huntId,h.client_updated_at AS revision,
     CASE WHEN r.hunt_id IS NOT NULL AND r.hunt_revision=h.client_updated_at AND r.policy_version='possible-copy-review-v1'
       AND r.expires_at>? AND c.opted_in=1 AND c.hunt_revision=h.client_updated_at
       AND h.status='ACTIVE' AND h.alert_requested=1 THEN 1 ELSE 0 END AS optedIn,
     r.expires_at AS expiresAt
    FROM saved_hunts h
    LEFT JOIN hunt_review_recurring_consent r ON r.hunt_id=h.id AND r.owner_id=h.owner_id
    LEFT JOIN hunt_review_consent c ON c.hunt_id=h.id AND c.owner_id=h.owner_id
    WHERE h.id=? AND h.owner_id=? AND h.deleted_at IS NULL
   `).bind(now().toISOString(),huntId,ownerId).first();
   return row?{huntId:row.huntId,revision:row.revision,optedIn:row.optedIn===1,expiresAt:row.optedIn===1?row.expiresAt:null,hasGrant:row.expiresAt!=null}:null;
  },
  async grant({huntId,ownerId,revision,policyVersion}={}){
   if(!safe(huntId)||!safe(ownerId)||!validRevision(revision)||policyVersion!==RECURRING_POLICY)return false;
   const time=now(),stamp=time.toISOString(),expiry=new Date(time.getTime()+86400000).toISOString();
   const row=await db.prepare(`
    INSERT INTO hunt_review_recurring_consent(hunt_id,owner_id,hunt_revision,policy_version,accepted_at,expires_at)
    SELECT h.id,h.owner_id,h.client_updated_at,?,?,?
    FROM saved_hunts h JOIN users u ON u.id=h.owner_id
    JOIN hunt_review_consent c ON c.hunt_id=h.id AND c.owner_id=h.owner_id
    WHERE h.id=? AND h.owner_id=? AND h.client_updated_at=? AND h.status='ACTIVE' AND h.deleted_at IS NULL AND h.alert_requested=1
      AND c.opted_in=1 AND c.hunt_revision=h.client_updated_at
    ON CONFLICT(hunt_id) DO NOTHING RETURNING hunt_id
   `).bind(policyVersion,stamp,expiry,huntId,ownerId,revision).first();
   if(row?.hunt_id===huntId)return true;
   const existing=await db.prepare(`
    SELECT r.hunt_id FROM hunt_review_recurring_consent r
    JOIN saved_hunts h ON h.id=r.hunt_id AND h.owner_id=r.owner_id
    JOIN hunt_review_consent c ON c.hunt_id=h.id AND c.owner_id=h.owner_id
    WHERE r.hunt_id=? AND r.owner_id=? AND r.hunt_revision=? AND r.policy_version=?
      AND h.client_updated_at=r.hunt_revision AND h.status='ACTIVE' AND h.deleted_at IS NULL AND h.alert_requested=1
      AND c.opted_in=1 AND c.hunt_revision=h.client_updated_at AND r.expires_at>?
   `).bind(huntId,ownerId,revision,policyVersion,stamp).first();
   return existing?.hunt_id===huntId;
  },
  async withdraw({huntId,ownerId}={}){
   if(!safe(huntId)||!safe(ownerId))return false;
   await db.prepare("DELETE FROM hunt_review_recurring_consent WHERE hunt_id=? AND owner_id=?").bind(huntId,ownerId).run();
   return true;
  },
  async loadConsent(args){
   if(!leaseValid(args))return null;
   const {huntId,ownerId,revision,leaseId}=args;
   const row=await db.prepare("SELECT h.id AS huntId,h.owner_id AS ownerId,h.client_updated_at AS revision,u.email_display AS email"+joined).bind(huntId,ownerId,revision,leaseId,now().toISOString(),now().toISOString()).first();
   return row?{...row,active:true,reviewAlertOptIn:true}:null;
  },
  async claimSend(args,noticeId){
   if(!leaseValid(args)||!safe(noticeId))return false;
   const {huntId,ownerId,revision,leaseId}=args;
   const time=now(),ts=time.toISOString(),cutoff=new Date(time.getTime()-86400000).toISOString();
   // One atomic statement binds the current lease AND recurring consent to
   // the existing per-account rolling-day reservation. No provider IDs.
   const row=await db.prepare(`
    INSERT INTO hunt_review_dispatch(notice_id,owner_id,reserved_at)
    SELECT ?,h.owner_id,?`+joined+`
    AND NOT EXISTS (SELECT 1 FROM hunt_review_dispatch d WHERE d.owner_id=h.owner_id AND d.reserved_at>?)
    ON CONFLICT(notice_id) DO NOTHING RETURNING notice_id
   `).bind(noticeId,ts,huntId,ownerId,revision,leaseId,ts,ts,cutoff).first();
   return row?.notice_id===noticeId;
  }
 };
}
