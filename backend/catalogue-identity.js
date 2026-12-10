// Source-neutral base title identity. No provider data is bundled here.
// Match complete normalized token spans, never fuzzy substrings. A longer
// title can disambiguate its own prefix; separate titles or alias collisions
// remain ambiguous. Base identity alone establishes no physical release.
const platforms=new Set(["PS1","PS2","Dreamcast"]);
const coverage=new Set(["BASE_ONLY","PALSCOUT_PARTIAL","PALSCOUT_DEEP"]);
const generic=new Set(["game","games","video game","video games","pal","ntsc","manual","complete","original","disc","disk","boxed","sony","sega","playstation","dreamcast","ps1","ps2","uk","new","used","mint","edition","demo","platinum","black label","case","box","and","or","the","with","for","cib","cover","english","german","french","spanish","italian","dutch","japanese","language"]);
// The ASCII catalogue slug/search normalizer is intentionally not used for
// marketplace identity: e.g. Japanese aliases containing ＆ formerly
// collapsed to the standalone English word "and". Retain Unicode letters,
// marks and numbers, without changing catalogue IDs or browser search.
const identityText=value=>String(value||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[’']/g,"").replace(/&/g," and ").replace(/[^\p{L}\p{M}\p{N}]+/gu," ").trim().replace(/\s+/g," ");
const norm=value=>identityText(value).replace(/\bviii\b/g,"8").replace(/\bvii\b/g,"7").replace(/\bix\b/g,"9").replace(/\biii\b/g,"3").replace(/\bii\b/g,"2").replace(/\biv\b/g,"4").replace(/\bvi\b/g,"6");
const admissible=value=>[...value].length>=3&&!generic.has(value)&&/\p{L}/u.test(value)&&value.split(" ").some(t=>!generic.has(t));
const titleOnly=text=>String(text||"").replace(/(?:\+|\b(?:with|includes?|including|bonus|plus|and)\b)\s*(?:a\s+)?(?:final fantasy\s*(?:viii|8)|ff\s*(?:viii|8))\s+demo(?:\s+disc)?\b/gi," ");
const safeRecord=row=>({id:row.id,title:row.title,platform:row.platform,coverage:coverage.has(row.coverage)?row.coverage:"BASE_ONLY"});
export function createCatalogueIdentityResolver(index){
 if(!Array.isArray(index)||!index.length)throw Object.assign(new Error("catalogue_unavailable"),{code:"catalogue_unavailable"});
 const maps=new Map(),byId=new Map(),names=new Map(),discoveryRecords=new Map();
 for(const row of index){
  if(!row||typeof row.id!=="string"||!row.id||typeof row.title!=="string"||!row.title.trim()||!platforms.has(row.platform)||byId.has(row.id))throw Object.assign(new Error("catalogue_invalid"),{code:"catalogue_invalid"});
  const record=safeRecord(row);byId.set(row.id,record);
  discoveryRecords.set(row.id,{...record,aliases:(Array.isArray(row.aliases)?row.aliases:[]).filter(a=>typeof a==="string").slice(0,100)});
  const canonical=norm(row.title);
  for(const label of new Set([canonical,...(Array.isArray(row.aliases)?row.aliases:[]).map(norm).filter(admissible)].filter(Boolean))){
   const key=row.platform+"|"+label;
   if(!names.has(key))names.set(key,new Set());
   names.get(key).add(row.id);
   if(!admissible(label))continue;
   const tokens=label.split(" "),head=row.platform+"|"+tokens[0];
   if(!maps.has(head))maps.set(head,[]);
   maps.get(head).push({id:row.id,tokens,label});
  }
 }
 function resolveTarget(target){
  const ids=names.get(target.platform+"|"+norm(target.game))||new Set();
  if(target.catalogueId){
   if(!ids.has(target.catalogueId))return null;
   return byId.get(target.catalogueId);
  }
  return ids.size===1?byId.get([...ids][0]):null;
 }
 function resolveTitle(title,platform){
  const tokens=norm(titleOnly(title)).split(" ").filter(Boolean),hits=[];
  for(let start=0;start<tokens.length;start++){
   for(const candidate of maps.get(platform+"|"+tokens[start])||[]){
    const end=start+candidate.tokens.length;
    if(end<=tokens.length&&candidate.tokens.every((token,i)=>token===tokens[start+i]))hits.push({...candidate,start,end});
   }
  }
  const maximal=hits.filter(a=>!hits.some(b=>b.start<=a.start&&b.end>=a.end&&(b.end-b.start)>(a.end-a.start)));
  const ids=[...new Set(maximal.map(x=>x.id))];
  if(ids.length!==1)return {status:ids.length?"AMBIGUOUS":"NONE"};
  const hit=maximal.find(x=>x.id===ids[0]);
  return {status:"UNIQUE",...byId.get(ids[0]),matchedName:hit.label};
 }
 function resolveDiscoveryRecord(target){const record=resolveTarget(target);if(!record)return null;const g=discoveryRecords.get(record.id);return {...g,aliases:[...g.aliases]};}
 return {resolveTarget,resolveTitle,resolveDiscoveryRecord,size:byId.size};
}
