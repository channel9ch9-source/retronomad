// Read first-party due hunts only. No upstream requests, scheduling, writes,
// email dispatch or listing content. Scope to a single authenticated owner.
import {planEbayHuntChecks} from "./ebay-hunt-plan.js";
export async function loadOwnerHuntPlan(db,ownerId,{identityResolver,now=new Date(),limit=100,maxGroups=25,manual=false}={}){
 if(!db||typeof db.prepare!=="function"||typeof ownerId!=="string"||!ownerId||ownerId.length>180||
    !Number.isInteger(limit)||limit<1||limit>250||typeof manual!=="boolean"||!Number.isFinite(now.getTime()))throw Error("invalid_owner_plan");
 const query=await db.prepare(`
  SELECT h.id,h.target_json,h.next_check_at,h.client_updated_at
  FROM saved_hunts h
  JOIN hunt_review_consent c ON c.hunt_id=h.id AND c.owner_id=h.owner_id
  JOIN users u ON u.id=h.owner_id
  WHERE h.owner_id=? AND h.deleted_at IS NULL AND h.status='ACTIVE'
    AND h.alert_requested=1 AND c.opted_in=1 AND c.hunt_revision=h.client_updated_at
    AND (?=1 OR h.next_check_at IS NULL OR h.next_check_at<=?)
  ORDER BY COALESCE(h.next_check_at,''),h.id LIMIT ?
 `).bind(ownerId,manual?1:0,now.toISOString(),limit+1).all();
 if(!Array.isArray(query.results))throw Error("owner_plan_unavailable");
 const rows=query.results.slice(0,limit);
 const hunts=rows.map(row=>{
  let target=null;
  try{target=JSON.parse(row.target_json);}catch{}
  return {id:row.id,target,status:"ACTIVE",alertRequested:true,nextCheckAt:manual?null:row.next_check_at};
 });
 const plan=planEbayHuntChecks(hunts,{identityResolver,now,maxGroups,maxHunts:limit});
 return {plan,moreDue:query.results.length>limit,revisions:new Map(rows.map(row=>[row.id,row.client_updated_at]))};
}
