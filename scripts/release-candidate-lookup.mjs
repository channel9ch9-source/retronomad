// Offline research candidate comparison. No live listings, approved facts or matcher integration.
import { isValidEan13 } from "./psxpal-staging-core.mjs";
const field={BARCODE:"barcode",CASE_SERIAL:"caseSerial",DISC_SERIAL:"explicitDiscSerial"};
function key(kind,value){return kind+"|"+value;}
function valid(kind,value){
  return typeof value==="string"&&(kind==="BARCODE"?isValidEan13(value):Object.hasOwn(field,kind)&&value.trim()===value&&value.length>0&&value.length<=80);
}
export function buildStagedCandidateLookup(staged){
  const index=new Map(),byRow=new Map();
  for(const row of staged){
    if(!Number.isSafeInteger(row.rowNumber)||byRow.has(row.rowNumber)||row.canPromote!==false)throw Error("invalid staged row");
    byRow.set(row.rowNumber,row);
    for(const [kind,name] of Object.entries(field)){
      const v=row.identifiers[name];
      if(!valid(kind,v))continue;
      const k=key(kind,v);
      if(!index.has(k))index.set(k,new Set());
      index.get(k).add(row.rowNumber);
    }
  }
  return function lookup(observations,{catalogueId=null}={}){
    if(!Array.isArray(observations)||!observations.length||observations.length>20||
      observations.some(o=>!o||!valid(o.kind,o.value)))throw Error("invalid identifier observation");
    const unique=[...new Set(observations.map(o=>key(o.kind,o.value)))];
    const hits=unique.map(k=>index.get(k)||new Set());
    const known=hits.filter(s=>s.size>0),unknown=hits.length-known.length;
    const possible=known.length?[...known[0]].filter(n=>known.every(s=>s.has(n))).sort((a,b)=>a-b):[];
    const status=!known.length?"UNKNOWN":!possible.length?"CONFLICT":unknown?"INCOMPLETE":possible.length===1?"SINGLE_REFERENCE_CANDIDATE":"AMBIGUOUS";
    const candidates=possible.map(n=>{
      const row=byRow.get(n);
      return {rowNumber:n,catalogueAssociation:row.joinStatus,pending:row.pending,
        targetAssociation:!catalogueId?"NOT_REQUESTED":row.candidateIds.includes(catalogueId)?row.candidateIds.length===1?"SINGLE_TARGET_CANDIDATE":"AMBIGUOUS_TARGET_CANDIDATE":row.candidateIds.length?"DIFFERENT_GAME_CANDIDATE":"UNMAPPED"};
    });
    return {status,candidates,unknownIdentifiers:unknown,canPromote:false};
  };
}
export function benchmarkStagedIdentifiers(staged){
  const lookup=buildStagedCandidateLookup(staged);
  const counts={uniqueBarcodeRows:0,uniqueCaseSerialRows:0,uniquePairRows:0,pairResolvesSharedBarcode:0,pairAmbiguousRows:0,singleGameUniqueBarcode:0,singleGameUniquePair:0,neitherIdentifier:0,singleGameUniqueBarcodeNonpendingNonbundle:0};
  for(const r of staged){
    const barcode=r.identifiers.barcode,serial=r.identifiers.caseSerial;
    const a=barcode?[{kind:"BARCODE",value:barcode}]:[],b=serial?[{kind:"CASE_SERIAL",value:serial}]:[];
    const uniqueBarcode=a.length&&lookup(a).status==="SINGLE_REFERENCE_CANDIDATE";
    const uniqueSerial=b.length&&lookup(b).status==="SINGLE_REFERENCE_CANDIDATE";
    const pair=a.length&&b.length?lookup([...a,...b]):null;
    const uniquePair=pair?.status==="SINGLE_REFERENCE_CANDIDATE";
    if(uniqueBarcode)counts.uniqueBarcodeRows++;
    if(uniqueSerial)counts.uniqueCaseSerialRows++;
    if(uniquePair){counts.uniquePairRows++;if(!uniqueBarcode)counts.pairResolvesSharedBarcode++;}
    if(pair?.status==="AMBIGUOUS")counts.pairAmbiguousRows++;
    if(!a.length&&!b.length)counts.neitherIdentifier++;
    if(r.joinStatus==="unique"){
      if(uniqueBarcode){counts.singleGameUniqueBarcode++;if(!r.pending&&!r.identityReview.multiRelease)counts.singleGameUniqueBarcodeNonpendingNonbundle++;}
      if(uniquePair)counts.singleGameUniquePair++;
    }
  }
  return counts;
}
