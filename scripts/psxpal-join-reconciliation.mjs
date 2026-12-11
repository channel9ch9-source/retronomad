// Offline reconciliation of two existing candidate joins on the SAME source.
// Agreement is a consistency check, not independent evidence or approval.
import {auditPsxPal,SOURCE} from "./psxpal-source-audit-core.mjs";
import {stagePsxPal} from "./psxpal-staging-core.mjs";
export function reconcilePsxPal(rows,catalogue,index){
 const literal=auditPsxPal(rows,index);
 const normalized=stagePsxPal(rows,catalogue);
 if(normalized.staged.length!==rows.length)throw Error("inconsistent source row count");
 const candidatesByRow=new Map(literal.candidates.map(c=>[c.sourceRecord,c]));
 const quarantineByRow=new Map(literal.quarantine.map(c=>[c.sourceRecord,c]));
 const counts={rows:rows.length,literalCandidates:literal.candidates.length,agreedCandidates:0,agreedGames:0,disputedCandidates:0,normalizedOnlyReviewRows:0,normalizedOnlyReviewGames:0,sharedBarcodePairReviewRows:0,approvedRows:0,disagreements:{},quarantineReasons:{}};
 const agreed=[],review=[],games=new Set(),reviewGames=new Set();
 for(const [i,r] of rows.entries()){
  const n=normalized.staged[i],l=candidatesByRow.get(i+1),q=quarantineByRow.get(i+1);
  if(n.rowNumber!==i+1||n.canPromote!==false||!l&&!q)throw Error("source trace mismatch");
  const reasons=[];
  if(l){
   if(n.joinStatus!=="unique"||n.candidateIds[0]!==l.catalogueId)reasons.push("JOIN_DISAGREEMENT");
   if(n.identityReview.disjointTitleAlt||n.identityReview.multiRelease)reasons.push("TITLE_OR_BUNDLE_CONFLICT");
   if(n.pending||n.identifiers.barcode!==l.identifiers[0]?.value||n.identifiers.barcodeShared||n.identifiers.contradictoryBarcode)reasons.push("IDENTIFIER_DISAGREEMENT");
   if(!reasons.length){
    games.add(l.catalogueId);
    agreed.push({...l,status:"AGREED_CANDIDATE_NOT_APPROVED",sourceVersion:SOURCE.version,sourceSha256:SOURCE.sha256,identityBasis:"TWO_JOIN_METHODS_SAME_SOURCE",attributes:{},canPromote:false});
    continue;
   }
   counts.disputedCandidates++;
   for(const reason of reasons)counts.disagreements[reason]=(counts.disagreements[reason]||0)+1;
  }else{
   reasons.push(...q.reasons);
   if(q.reasons.includes("IDENTITY_UNMATCHED")&&n.joinStatus==="unique"&&!n.identityReview.disjointTitleAlt&&!n.identityReview.multiRelease){
    counts.normalizedOnlyReviewRows++;reviewGames.add(n.candidateIds[0]);
    reasons.push("NORMALIZED_ONLY_REQUIRES_REVIEW");
   }
  }
  for(const reason of new Set(reasons))counts.quarantineReasons[reason]=(counts.quarantineReasons[reason]||0)+1;
  review.push({sourceRecord:i+1,sourceTitle:r.title,sourceAltTitle:r.alt_title,sourceUrl:r.url,literalCatalogueId:l?.catalogueId??q?.catalogueId??null,normalizedCandidateIds:n.candidateIds,additionalReviewIds:n.identityReview.reviewCandidateIds,reasons:[...new Set(reasons)],canPromote:false});
 }
 // Shared barcode + case serial may narrow a candidate, never a printed
 // language claim. Count only globally unique pairs including quarantined rows.
 const pairs=new Map();
 for(const n of normalized.staged){
  const {barcode,caseSerial}=n.identifiers;
  if(barcode&&caseSerial){const key=barcode+"|"+caseSerial;pairs.set(key,(pairs.get(key)||0)+1);}
 }
 for(const n of normalized.staged){
  const {barcode,caseSerial,barcodeShared}=n.identifiers;
  if(barcodeShared&&barcode&&caseSerial&&pairs.get(barcode+"|"+caseSerial)===1&&n.joinStatus==="unique"&&!n.pending&&!n.identityReview.multiRelease&&!n.identityReview.disjointTitleAlt)counts.sharedBarcodePairReviewRows++;
 }
 counts.agreedCandidates=agreed.length;counts.agreedGames=games.size;counts.normalizedOnlyReviewGames=reviewGames.size;
 if(agreed.length+review.length!==rows.length||counts.agreedCandidates+counts.disputedCandidates!==counts.literalCandidates)throw Error("reconciliation accounting mismatch");
 return {source:SOURCE,status:"RESEARCH_ONLY_NOT_APPROVED",counts,agreed,review};
}
