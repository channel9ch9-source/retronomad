// Private, optional advisory comparison against a separately approved reference index.
// No provider requests, photos, persistence, or actual-copy verification.
const validGtin=s=>typeof s==="string"&&/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(s)&&[...s].reverse().reduce((sum,d,i)=>sum+Number(d)*(i%2?3:1),0)%10===0;
const validSerial=s=>typeof s==="string"&&/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(s)&&s.length<=40;
const conflictStatuses=new Set(["IDENTITY_CONFLICT","IDENTIFIER_CONFLICT"]);
export function collectScopedReferenceIdentifiers(row){
 const groups=[
  {kind:"GTIN",scope:"PACKAGING",source:"EAN_UPC_ITEM_SPECIFIC",values:["ean","upc"].flatMap(k=>Array.isArray(row.itemSpecifics?.[k])?row.itemSpecifics[k]:[]),valid:validGtin},
  {kind:"DISC_SERIAL",scope:"DISC",source:"DISC_SERIAL_ITEM_SPECIFIC",values:Array.isArray(row.referenceSpecifics?.discSerial)?row.referenceSpecifics.discSerial:[],valid:validSerial}
 ];
 const identifiers=[],seen=new Set();
 let invalidCount=0;
 for(const g of groups){
  if(g.values.length>10){invalidCount++;continue;}
  for(const raw of g.values){
   const value=typeof raw==="string"?raw.trim().toUpperCase():raw;
   if(!g.valid(value)){invalidCount++;continue;}
   const key=g.kind+"|"+(g.kind==="GTIN"?value.padStart(14,"0"):value);
   if(seen.has(key))continue;
   seen.add(key);identifiers.push({kind:g.kind,value,scope:g.scope,source:g.source});
  }
 }
 return {identifiers,invalidCount};
}
function empty(status,identifierCount=0,unrecognizedCount=0,invalidCount=0){
 return {status,identifierCount,unrecognizedCount,invalidCount,attributes:{},discrepancies:[],basis:"REFERENCE_ONLY",copyVerified:false};
}
export function comparePrivateReleaseReference(target,row,index){
 const {identifiers,invalidCount}=collectScopedReferenceIdentifiers(row);
 const count=identifiers.length;
 if(!count)return empty(invalidCount?"INVALID_OBSERVATION":"NO_SCOPED_IDENTIFIER",0,0,invalidCount);
 if(!index||typeof index.lookup!=="function")return empty("REFERENCE_UNAVAILABLE",count,0,invalidCount);
 const lookup=ids=>index.lookup({catalogueId:target.catalogueId,platform:target.platform,identifiers:ids});
 const single=identifiers.map(id=>lookup([id]));
 const combined=lookup(identifiers);
 const unknown=single.filter(r=>r.status==="UNKNOWN").length;
 if(conflictStatuses.has(combined.status))return empty(combined.status,count,unknown,invalidCount);
 if(invalidCount||unknown)return empty("INCOMPLETE_REFERENCE_EVIDENCE",count,unknown,invalidCount);
 if(!["PACKAGING_REFERENCE","DISC_REFERENCE_ONLY"].includes(combined.status))return empty(combined.status,count);
 const result={...empty(combined.status,count),attributes:combined.attributes};
 // A packaging GTIN can disprove agreement, never fill an unknown edition.
 const family=value=>{
  switch(String(value||"").toLowerCase()){
   case "original":case "original / black label":return "original";
   case "platinum":case "reprint":case "budget / reissue":return "reissue";
   default:return null;
  }
 };
 const expectedEdition=family(combined.packagingEdition),claimedEdition=family(row.classification?.edition);
 if(combined.status==="PACKAGING_REFERENCE"&&expectedEdition&&claimedEdition&&expectedEdition!==claimedEdition){
  result.discrepancies.push({attribute:"edition",code:"SELLER_EDITION_DIFFERS_FROM_REFERENCE",basis:"REFERENCE_ONLY"});
 }
 for(const key of ["packaging","manual","gameLanguage"]){
  const expected=combined.attributes[key],seller=row.copyEvidence?.attributes?.[key]?.state;
  if(!expected||!Array.isArray(expected.value))continue;
  const english=expected.value.includes("en")||expected.value.includes("eng");
  if((english&&seller==="CONTRADICTED")||(!english&&seller==="SUPPORTED")){
   result.discrepancies.push({attribute:key,code:"SELLER_LANGUAGE_DIFFERS_FROM_REFERENCE",basis:"REFERENCE_ONLY"});
  }
 }
 return result;
}
export function applyPrivateReleaseReference(target,row,index){
 if(!index)return row;
 const releaseReference=comparePrivateReleaseReference(target,row,index);
 const c={...row.classification};
 if(conflictStatuses.has(releaseReference.status)||releaseReference.discrepancies.length){
  c.conflicts=[...new Set([...(c.conflicts||[]),"Seller evidence conflicts with an approved release reference."])];
 }
 return {...row,classification:c,releaseReference};
}
