// Dry-run planner for future Saved Hunt checks. No scheduler, provider fetch,
// database writes, notification dispatch or retained eBay listing data here.
// A group represents one catalogue game/platform and one shared Browse query;
// edition, completeness and region preferences remain distinct per hunt.
import {parseEbaySearchTarget,EBAY_SEARCH_PATH} from "./ebay-search-response.js";
const fields=["catalogueId","game","platform","releasePreference","editionPreference","completeness","condition","englishRequired","excludeBundles","excludePromo","maxDeliveredGbp"];
export function planEbayHuntChecks(hunts,{identityResolver,now=new Date(),maxGroups=25,maxHunts=250}={}){
 if(!identityResolver||!Number.isInteger(maxGroups)||maxGroups<1||maxGroups>50||!Number.isInteger(maxHunts)||maxHunts<1||maxHunts>500||!Number.isFinite(now.getTime()))throw Error("invalid_monitor_plan");
 const groups=new Map(),seen=new Set(),skipped={notDue:0,invalid:0,deferred:0};
 for(const h of (Array.isArray(hunts)?hunts:[])){
  if(!h||h.status!=="ACTIVE"||h.alertRequested!==true||h.deletedAt){skipped.notDue++;continue;}
  const due=h.nextCheckAt==null?0:Date.parse(h.nextCheckAt);
  if(!Number.isFinite(due)){skipped.invalid++;continue;}
  if(due>now.getTime()){skipped.notDue++;continue;}
  if(typeof h.id!=="string"||!h.id||seen.has(h.id)){skipped.invalid++;continue;}
  seen.add(h.id);
  const url=new URL("https://planner.invalid"+EBAY_SEARCH_PATH);
  const t=h.target||{};
  if(t.compatibility&&t.compatibility!=="UK_EU_PAL"){skipped.invalid++;continue;}
  for(const key of fields)if(t[key]!=null&&(key!=="maxDeliveredGbp"||t[key]!==0))url.searchParams.set(key,String(t[key]));
  const target=parseEbaySearchTarget(url),game=target&&identityResolver.resolveTarget(target);
  if(!game){skipped.invalid++;continue;}
  if(seen.size>maxHunts){skipped.deferred++;continue;}
  const key=game.id+"|"+game.platform;
  if(!groups.has(key)){
   if(groups.size>=maxGroups){skipped.deferred++;continue;}
   groups.set(key,{query:{catalogueId:game.id,game:game.title,platform:game.platform},hunts:[]});
  }
  groups.get(key).hunts.push({huntId:h.id,target:{...target,game:game.title,catalogueId:game.id}});
 }
 return {groups:[...groups.values()],skipped};
}
