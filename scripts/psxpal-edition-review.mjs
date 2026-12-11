// Candidate-only policy experiment; existing baseline is unchanged.
import {auditPsxPal,SOURCE} from "./psxpal-source-audit-core.mjs";
import {stagePsxPal} from "./psxpal-staging-core.mjs";
import {reconcilePsxPal} from "./psxpal-join-reconciliation.mjs";
const originalTypes=new Set(["Original","Reprint","Platinum","Value Series Black Label"]);
// Preserve exact source labels. These are named retail/reissue series,
// not interchangeable editions. No bundles, promos, rentals or unknowns.
const additionalTypes=new Set(["Zoo Classics","No 1 Bestseller Codemasters","Ricochet","Best Of Infogrames","Value Series Best of Infogrames","Acclaim Range","Value Series Ricochet","EA Classics","Value Series White Label","White Label","Value Series EA Classics","Value Series No 1 Bestseller","UbiSoft Exclusive","Legendes Collection","Eidos Classic Edition","Midway Classics","Pocket Price","Play It","Value Series Pocket Price"]);
export const editionTypes=new Set([...originalTypes,...additionalTypes]);
// Preserve all letters (including non-Latin), marks, numbers and token
// boundaries. Do not collapse words, strip numerals, or translate.
export const punctuationKey=s=>String(s||"").normalize("NFC").toLowerCase().replace(/[’']/g,"").replace(/[^\p{L}\p{M}\p{N}]+/gu," ").trim().replace(/\s+/g," ");
export function reviewPsxPalEditions(rows,catalogue,index){
 const baseline=reconcilePsxPal(rows,catalogue,index);
 const expanded=auditPsxPal(rows,index,{nameKeyForReview:punctuationKey,editionTypes});
 const staged=stagePsxPal(rows,catalogue).staged;
 const existing=new Set(baseline.agreed.map(r=>r.sourceRecord));
 const baselineIds=new Map(baseline.agreed.map(r=>[r.sourceRecord,r.catalogueId]));
 const counts={baseline:existing.size,baselinePreserved:0,baselineNotPreserved:0,additional:0,additionalGames:0,newGames:0,byEdition:{},byReason:{},rejectedExpanded:0,approvedRows:0};
 const baselineGames=new Set(baseline.agreed.map(r=>r.catalogueId));
 const additionalGames=new Set(),newGames=new Set(),additional=[],rejected=[];
 for(const c of expanded.candidates){
  const n=staged[c.sourceRecord-1];
  const valid=n?.joinStatus==="unique"&&n.candidateIds[0]===c.catalogueId&&!n.pending&&!n.identityReview.multiRelease&&!n.identityReview.disjointTitleAlt&&!n.identifiers.barcodeShared&&!n.identifiers.contradictoryBarcode&&n.identifiers.barcode===c.identifiers[0]?.value;
  if(!valid){
   counts.rejectedExpanded++;rejected.push({sourceRecord:c.sourceRecord,sourceTitle:c.sourceTitle,sourceAltTitle:c.sourceAltTitle,catalogueId:c.catalogueId,reason:"NORMALIZED_JOIN_OR_IDENTIFIER_DISAGREEMENT"});continue;
  }
  if(existing.has(c.sourceRecord)){
   if(baselineIds.get(c.sourceRecord)!==c.catalogueId)throw Error("baseline identity changed");
   counts.baselinePreserved++;continue;
  }
  const old=baseline.review.find(r=>r.sourceRecord===c.sourceRecord);
  // Must address a known name or edition limitation, never a barcode,
  // source URL, unknown market, title conflict or placeholder failure.
  const allowed=new Set(["IDENTITY_UNMATCHED","RELEASE_TYPE_NOT_REVIEWED","NORMALIZED_ONLY_REQUIRES_REVIEW"]);
  if(!old||!old.reasons.length||old.reasons.some(r=>!allowed.has(r))){
   counts.rejectedExpanded++;continue;
  }
  const reason=old.reasons.includes("IDENTITY_UNMATCHED")?(additionalTypes.has(c.edition)?"PUNCTUATION_AND_EDITION":"PUNCTUATION_ONLY"):"EDITION_ONLY";
  counts.byReason[reason]=(counts.byReason[reason]||0)+1;
  counts.byEdition[c.edition]=(counts.byEdition[c.edition]||0)+1;
  additionalGames.add(c.catalogueId);if(!baselineGames.has(c.catalogueId))newGames.add(c.catalogueId);
  additional.push({...c,sourceVersion:SOURCE.version,sourceSha256:SOURCE.sha256,status:"ADDITIONAL_REVIEW_CANDIDATE_NOT_APPROVED",reason,canPromote:false});
 }
 counts.baselineNotPreserved=counts.baseline-counts.baselinePreserved;
 counts.additional=additional.length;counts.additionalGames=additionalGames.size;counts.newGames=newGames.size;
 return {source:SOURCE,status:"RESEARCH_ONLY_NOT_APPROVED",counts,additional,rejected};
}
