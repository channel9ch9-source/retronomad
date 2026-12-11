// Offline gate only. Caller must regenerate candidates from pinned source
// bytes and reviewed catalogue. No default approvals, runtime wiring or IO.
import {createHash} from "node:crypto";
import {SOURCE} from "./psxpal-source-audit-core.mjs";
import {createReleaseReferenceIndex} from "../backend/release-reference-index.js";
const statuses=new Set(["AGREED_CANDIDATE_NOT_APPROVED","ADDITIONAL_REVIEW_CANDIDATE_NOT_APPROVED"]);
const text=(v,n=300)=>typeof v==="string"&&v.trim()===v&&v.length>0&&v.length<=n;
const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function candidateDigest(c){
 return createHash("sha256").update(JSON.stringify([SOURCE.version,SOURCE.sha256,c.sourceRecord,c.sourceUrl,c.catalogueId,c.title,c.platform,c.edition,c.market,c.countries,c.identifiers,c.attributes])).digest("hex");
}
export function prepareReviewedPsxPalReferences(candidates,review,{resolveGame,existing={schemaVersion:1,sources:[],variants:[]}}={}){
 if(!Array.isArray(candidates)||!Array.isArray(review?.rows)||typeof resolveGame!=="function")throw Error("invalid approval inputs");
 const rights=review.rights;
 if(rights?.decision!=="APPROVED_FOR_REFERENCE_FACTS"||rights.sourceVersion!==SOURCE.version||rights.sourceSha256!==SOURCE.sha256||rights.licence!==SOURCE.licence||!text(rights.reviewedBy,100)||!date(rights.reviewedAt)||!text(rights.provenanceNotes)||rights.scope!=="PACKAGING_GTIN_AND_RELEASE_DESCRIPTORS_ONLY")throw Error("explicit source rights review required");
 if(!review.rows.length)throw Error("explicit row reviews required");
 createReleaseReferenceIndex(existing,{resolveGame});
 const document=structuredClone(existing),byRecord=new Map(),seenRows=new Set(),seenIds=new Set(document.variants.map(v=>v.id));
 const gtins=new Set(document.variants.flatMap(v=>v.identifiers.filter(i=>i.kind==="GTIN").map(i=>i.value.padStart(14,"0"))));
 for(const c of candidates){
  if(!Number.isSafeInteger(c.sourceRecord)||c.sourceRecord<1||byRecord.has(c.sourceRecord)||!statuses.has(c.status)||c.canPromote!==false||c.sourceVersion!==SOURCE.version||c.sourceSha256!==SOURCE.sha256)throw Error("invalid candidate manifest");
  byRecord.set(c.sourceRecord,c);
 }
 for(const r of review.rows){
  const c=byRecord.get(r.sourceRecord);
  if(!c||seenRows.has(r.sourceRecord)||r.decision!=="APPROVE_REFERENCE_FACTS"||!text(r.reviewedBy,100)||!date(r.reviewedAt)||!text(r.evidenceNote)||r.digest!==candidateDigest(c)||r.catalogueId!==c.catalogueId||r.sourceUrl!==c.sourceUrl||r.scope!=="PACKAGING_GTIN_AND_RELEASE_DESCRIPTORS_ONLY")throw Error("invalid or stale row approval");
  seenRows.add(r.sourceRecord);
  if(c.platform!=="PS1"||!text(c.edition,80)||c.market!=="PAL"||!Array.isArray(c.countries)||!c.countries.length||!c.attributes||Object.keys(c.attributes).length||c.identifiers?.length!==1||c.identifiers[0]?.kind!=="GTIN"||c.identifiers[0]?.scope!=="PACKAGING"||typeof c.identifiers[0].value!=="string"||!/^https:\/\/www\.psxpaldb\.com\/variants\/[a-z0-9-]+\/[a-z0-9_-]+\/$/i.test(c.sourceUrl))throw Error("invalid candidate field scope");
  const value=c.identifiers[0].value,key=value.padStart(14,"0"),id="psxpal-2026-12-row-"+c.sourceRecord;
  if(gtins.has(key)||seenIds.has(id))throw Error("duplicate approved reference identifier");
  gtins.add(key);seenIds.add(id);
  document.sources.push({id,kind:"AUTHORIZED_DATABASE",rights:"APPROVED_FOR_REFERENCE_FACTS",citation:SOURCE.citation+"; "+c.sourceUrl+"; "+SOURCE.licence+"; transformed catalogue association",reviewedBy:r.reviewedBy,reviewedAt:r.reviewedAt});
  document.variants.push({id,catalogueId:c.catalogueId,title:c.title,platform:c.platform,edition:c.edition,market:c.market,identifiers:[{kind:"GTIN",scope:"PACKAGING",value,sourceIds:[id]}],attributes:{}});
 }
 createReleaseReferenceIndex(document,{resolveGame});
 return {document,sourceRightsReview:structuredClone(rights),approvedRowReviews:structuredClone(review.rows),attribution:SOURCE,approvedCount:review.rows.length};
}
