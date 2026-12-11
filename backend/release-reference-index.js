// Source-neutral physical release reference index; not a marketplace classifier.
// Approved references describe a manufactured variant, not the seller's copy.
// Do not infer printed language from country, disc serial, or game language.
const platforms=new Set(["PS1","PS2","Dreamcast"]);
const parts=new Set(["packaging","manual","gameLanguage","requiredGameDiscs"]);
const scope=new Set(["PACKAGING","DISC"]);
const text=(v,n=200)=>typeof v==="string"&&v.trim()===v&&v.length>0&&v.length<=n;
const code=(v)=>text(v,100)&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]*$/.test(v);
const gtin=v=>typeof v==="string"&&/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(v)&&[...v].reverse().reduce((sum,d,i)=>sum+Number(d)*(i%2?3:1),0)%10===0;
const validIdentifier=x=>x&&scope.has(x.scope)&&(
 x.kind==="GTIN"&&x.scope==="PACKAGING"&&gtin(x.value)||
 x.kind==="DISC_SERIAL"&&x.scope==="DISC"&&text(x.value,40)&&/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(x.value)
);
const sourceOK=s=>s&&code(s.id)&&["PUBLISHER","AUTHORIZED_DATABASE","ORIGINAL_PHYSICAL_INSPECTION"].includes(s.kind)&&s.rights==="APPROVED_FOR_REFERENCE_FACTS"&&text(s.citation,500)&&text(s.reviewedBy,100)&&/^\d{4}-\d{2}-\d{2}$/.test(s.reviewedAt||"")&&Number.isFinite(Date.parse(s.reviewedAt))&&new Date(s.reviewedAt).toISOString().slice(0,10)===s.reviewedAt;
const languageList=v=>Array.isArray(v)&&v.length>0&&v.length<=20&&new Set(v).size===v.length&&v.every(x=>typeof x==="string"&&/^[a-z]{2,3}$/.test(x));
const valueOK=(k,v)=>k==="requiredGameDiscs"?Number.isInteger(v)&&v>=1&&v<=12:languageList(v);
const attributeOK=(key,a,sources)=>a&&valueOK(key,a.value)&&Array.isArray(a.sourceIds)&&a.sourceIds.length>0&&a.sourceIds.length<=10&&a.sourceIds.every(id=>sources.has(id))&&a.scope===(key==="packaging"||key==="manual"?"PRINTED_MATERIALS":key==="gameLanguage"?"GAME_SOFTWARE":"ORIGINAL_DISC_SET");
const keyOf=x=>x.kind+"|"+(x.kind==="GTIN"?x.value.padStart(14,"0"):x.value);
export function createReleaseReferenceIndex(document,{resolveGame}={}){
 if(document?.schemaVersion!==1||!Array.isArray(document.sources)||!Array.isArray(document.variants)||typeof resolveGame!=="function")throw Error("invalid_release_reference_document");
 const sources=new Map(),variants=new Map(),index=new Map();
 for(const s of document.sources){
  if(!sourceOK(s)||sources.has(s.id))throw Error("invalid_release_reference_source");
  sources.set(s.id,structuredClone(s));
 }
 for(const v of document.variants){
  if(!v||!code(v.id)||variants.has(v.id)||!text(v.catalogueId)||!text(v.title)||!platforms.has(v.platform)||!text(v.edition,80)||!text(v.market,80)||!Array.isArray(v.identifiers)||!v.identifiers.length||v.identifiers.length>20||!v.attributes||typeof v.attributes!=="object"||Array.isArray(v.attributes))throw Error("invalid_release_reference_variant");
  const game=resolveGame({catalogueId:v.catalogueId,game:v.title,platform:v.platform});
  if(!game||game.id!==v.catalogueId||game.platform!==v.platform||game.title!==v.title)throw Error("invalid_release_reference_identity");
  const keys=new Set();
  for(const id of v.identifiers){
   if(!validIdentifier(id)||!Array.isArray(id.sourceIds)||!id.sourceIds.length||id.sourceIds.length>10||!id.sourceIds.every(s=>sources.has(s))||keys.has(keyOf(id)))throw Error("invalid_release_reference_identifier");
   keys.add(keyOf(id));
  }
  for(const [k,a] of Object.entries(v.attributes))if(!parts.has(k)||!attributeOK(k,a,sources))throw Error("invalid_release_reference_attribute");
  const copy=structuredClone(v);variants.set(v.id,copy);
  for(const key of keys){if(!index.has(key))index.set(key,new Set());index.get(key).add(v.id);}
 }
 function lookup({catalogueId,platform,identifiers}={}){
  if(!text(catalogueId)||!platforms.has(platform)||!Array.isArray(identifiers)||identifiers.length>20||identifiers.some(x=>!validIdentifier(x)))throw Error("invalid_release_reference_lookup");
  const matches=identifiers.map(id=>({id,candidates:[...(index.get(keyOf(id))||[])].map(k=>variants.get(k))})).filter(x=>x.candidates.length);
  if(matches.some(x=>x.candidates.every(v=>v.catalogueId!==catalogueId||v.platform!==platform)))return {status:"IDENTITY_CONFLICT",variantIds:[],attributes:{}};
  const relevant=matches.map(x=>({...x,candidates:x.candidates.filter(v=>v.catalogueId===catalogueId&&v.platform===platform)}));
  if(!relevant.length)return {status:"UNKNOWN",variantIds:[],attributes:{}};
  // Intersect independently observed identifiers; never select a favorable
  // variant when another known identifier contradicts it.
  const possible=relevant[0].candidates.filter(v=>relevant.every(x=>x.candidates.some(c=>c.id===v.id)));
  if(!possible.length)return {status:"IDENTIFIER_CONFLICT",variantIds:[],attributes:{}};
  const variantIds=possible.map(v=>v.id).sort();
  if(possible.length!==1)return {status:"AMBIGUOUS",variantIds,attributes:{}};
  const v=possible[0],attributes={};
  // A disc alone can suggest software/release identity but never establishes
  // printed cover/manual variant or actual contents.
  // A globally shared packaging identifier cannot be made unique merely by selecting a target.
  const packageMatch=matches.some(x=>x.id.scope==="PACKAGING"&&x.candidates.length===1&&x.candidates[0].id===v.id);
  for(const [k,a] of Object.entries(v.attributes)){
   if((k==="packaging"||k==="manual")&&!packageMatch)continue;
   attributes[k]={value:structuredClone(a.value),sourceIds:[...a.sourceIds],scope:a.scope,basis:"REFERENCE_VARIANT_ONLY"};
  }
  return {status:packageMatch?"PACKAGING_REFERENCE":"DISC_REFERENCE_ONLY",variantIds,attributes,
   ...(packageMatch?{packagingEdition:v.edition}:{})};
 }
 return {size:variants.size,lookup};
}
