// Private eBay search presentation only. No change to the monitor's MATCH gate.
// A likely match describes agreement with seller claims, not verified authenticity,
// packaging, condition, or delivered price. Ranking is ordinal, not a probability.
import {classifierForDiagnostics} from "./search-engine.js";
import {platformClaims} from "./ebay-evidence-checks.js";

const classifier=classifierForDiagnostics();
const norm=s=>String(s||"").toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim()
 .replace(/\bviii\b/g,"8").replace(/\bvii\b/g,"7").replace(/\bix\b/g,"9").replace(/\biii\b/g,"3").replace(/\bii\b/g,"2");
const phrase=(text,part)=>Boolean(norm(part))&&(" "+norm(text)+" ").includes(" "+norm(part)+" ");
const PAL_MARKETS=new Set(["UK_EXACT","UK_SHARED_PAL","PAL_SHARED","UK_COMPATIBLE_EU_ENGLISH","UK_VISUAL_REQUIRED","PAL_EUROPE","EUROPEAN_ENGLISH_MATERIALS"]);
const CLAIM_ONLY=new Set(["The seller's physical copy has not been independently verified.","Physical copy evidence is not independently verified."]);
const PAL_REVIEW=new Set(["PAL/UK hardware compatibility is not confirmed.","Exact release market is not confirmed.","PAL-family release is not confirmed."]);
const UK_VISUAL="UK package/release still requires visual confirmation.";
const missingEdition="Edition remains unclear.";
const missingRelease="Edition is not confirmed; no evidence of the original or a permitted reissue.";
const KNOWN_EDITION=new Set(["original","original / black label","platinum","budget","budget / reissue","greatest hits","essentials","director's cut","special / limited edition"]);
const KNOWN_CONTENTS=new Set(["complete","no_manual","disc_only"]);
const TIER_ORDER={LIKELY_MATCH:0,NEEDS_REVIEW:1,EXCLUDED:2};

function titleSupportsGame(target,row){
 const game=norm(target.game);
 if(phrase(row.title,target.game))return true;
 // Only explicit aliases already in the reference catalogue, not fuzzy matching.
 return Object.entries(classifier.aliases()).some(([alias,title])=>!["mgs","mgs2","code veronica"].includes(alias)&&norm(title)===game&&phrase(row.title,alias));
}
export function describeEbayCandidate(target,row){
 const c=row.classification||{},m=row.match||{},evidence=[],cautions=[];
 if(m.state==="FILTERED")return {tier:"EXCLUDED",label:"Excluded",evidence,cautions:[...(m.reasons||[])],rank:0};
 let rank=0;
 const identity=c.catalogueIdentity;
 const game=norm(c.game)===norm(target.game)&&norm(c.titleGame)===norm(target.game)&&(identity?identity.status==="UNIQUE"&&(!target.catalogueId||identity.id===target.catalogueId):titleSupportsGame(target,row));
 const platformText=[row.title,...(Array.isArray(row.itemSpecifics?.platform)?row.itemSpecifics.platform:[])].join(" ");
 const platformSignal=classifier.detectPlatformSignal(platformText);
 const claims=row.copyEvidence?platformClaims(row):null;
 const platform=c.platform===target.platform&&(claims?claims.size===1&&claims.has(target.platform):platformSignal.value===target.platform&&platformSignal.confidence!=="Conflict");
 const conflict=Array.isArray(c.conflicts)&&c.conflicts.length>0;
 if(game){evidence.push("Listing title names the requested game.");rank+=30;}else cautions.push("Exact game title is not established.");
 if(platform){evidence.push("Listing explicitly names the requested platform.");rank+=15;}else cautions.push("Platform wording is missing or conflicting.");
 if(conflict)cautions.push(...c.conflicts);
 const limited=identity?.status==="UNIQUE"&&identity.coverage!=="PALSCOUT_DEEP";
 if(limited&&!row.copyEvidence)cautions.push("Catalogue title recognized; detailed physical-release reference coverage is limited.");
 const pref=target.releasePreference;
 const market=c.marketBucket||"";
 const genericPal=c.regionSignal?.kind==="pal_generic"&&c.compatibility?.state==="review"&&["uk-preferred","pal-compatible"].includes(pref);
 const marketPal=PAL_MARKETS.has(market)&&c.compatibility?.state==="compatible";
 const pal=genericPal||marketPal;
 if(pal){
  if(marketPal&&c.identifier){evidence.push("Seller-supplied identifier matches a reference release.");rank+=25;}
  else if(marketPal){evidence.push(row.regionEvidence?"Scoped seller region evidence indicates a PAL-family release.":"Seller wording indicates a European PAL release.");rank+=15;}
  else {evidence.push("Seller describes the copy as PAL; country is not established.");rank+=8;}
 }else cautions.push("Required region or compatibility is not established.");
 if(pref==="uk-preferred"){
  if(market==="UK_EXACT")rank+=10;
  else if(market==="UK_SHARED_PAL")rank+=6;
  else if(market==="UK_VISUAL_REQUIRED")rank+=3;
 }
 const edition=String(c.edition||"").toLowerCase();
 const editionKnown=KNOWN_EDITION.has(edition);
 if(editionKnown){
  const source={TITLE:"listing title",SUMMARY:"summary",DETAIL:"seller description",ITEM_SPECIFIC:"item specifics"}[row.copyEvidence?.editionSource];
  evidence.push("Edition evidence: "+c.edition+(source?" ("+source+")":"")+".");rank+=10;
 }
 else if(target.editionPreference!=="any")cautions.push(missingEdition);
 const contentsKnown=KNOWN_CONTENTS.has(c.completeness);
 if(contentsKnown){
  evidence.push("Seller-described contents: "+({complete:"complete",no_manual:"manual missing",disc_only:"disc only"}[c.completeness])+".");
  rank+=c.completeness==="complete"?10:5;
 }else if(target.completeness!=="any"||c.completeness==="incomplete")cautions.push("Contents are incomplete or unclear.");
 if(row.copyEvidence&&target.englishRequired){
  if(row.copyEvidence.languageBasis==="PACKAGING_CLAIM")evidence.push("Seller explicitly describes English packaging.");
  if(row.copyEvidence.languageBasis==="UK_RELEASE_CLAIM")evidence.push("Seller claims a UK release; packaging language is inferred, not confirmed.");
  if(row.copyEvidence.englishMaterials==="CONFLICTING")cautions.push("Packaging or manual language claims conflict.");
 }
 if(row.releaseReference?.status==="PACKAGING_REFERENCE")evidence.push("Seller-supplied barcode identifies a reviewed reference variant; actual packaging and contents remain unverified.");
 if(row.releaseReference?.status==="DISC_REFERENCE_ONLY")evidence.push("Reviewed disc reference found; packaging is not established.");
 if(row.releaseReference?.discrepancies.some(d=>d.attribute==="edition"))cautions.push("The packaging barcode points to a different edition from the seller’s claim.");
 if(c.majorDamage===true)cautions.push("Condition evidence indicates damage.");
 if(c.isBundle===true)cautions.push("Multiple games are indicated.");
 if(c.isPromo===true||c.itemType!=="GAME"||c.missingGameDisc===true)cautions.push("Listing may not contain the requested usable retail copy.");
 // Retain all existing target checks. Only relax the mandatory evidence caveat,
 // and provisional region wording when the user's region preference permits it.
 const softReasons=new Set(CLAIM_ONLY);
 if(genericPal)for(const reason of PAL_REVIEW)softReasons.add(reason);
 if(market==="UK_VISUAL_REQUIRED"&&marketPal&&["uk-preferred","pal-compatible","europe-pal"].includes(pref))softReasons.add(UK_VISUAL);
 for(const reason of m.reasons||[])if(!softReasons.has(reason)&&!cautions.includes(reason))cautions.push(reason);
 // Never treat unknown match state as a likely match.
 const likely=m.state==="REVIEW"&&game&&platform&&pal&&!conflict&&cautions.length===0;
 // A shortcut for broad private hunts, never a promotion. Require the
 // positive copy signals and fail closed on any additional matching caution.
 const editionOnlyReview=!!row.copyEvidence&&target.editionPreference==="budget-ok"&&
  m.state==="REVIEW"&&game&&platform&&pal&&!conflict&&c.completeness==="complete"&&
  !row.releaseReference?.discrepancies?.length&&
  cautions.includes(missingEdition)&&cautions.includes(missingRelease)&&
  cautions.every(reason=>reason===missingEdition||reason===missingRelease);
 // Offer a single conditional fact to the owner tab. All other checks must
 // already pass. Unknown reasons fail closed, including new matcher rules.
 let photoGap,contentsOnlyReview=false;
 const seller=[row.title,row.description,row.sellerDescriptionEvidence,...Object.values(row.itemSpecifics||{}).flat()].join(" ");
 if(row.copyEvidence&&identity?.status==="UNIQUE"&&m.state==="REVIEW"&&game&&platform&&!conflict&&
    !row.releaseReference?.discrepancies?.length&&!target.englishRequired&&
    ["uk-preferred","pal-compatible"].includes(pref)&&target.completeness==="cib"&&
    !seller.includes("?")&&!/\b(?:stock|illustration|example|unsure|possibly|probably|maybe|might|may|could|if|unknown|unconfirmed|unverified|assume|believe|excluding|excluded|minus|except|replacement|repro\w*|replica|missing|without|only|no|not|incomplete|separately|damaged|import|ntsc|promo|demo|bundle|job lot)\b/i.test(seller)){
  if(editionOnlyReview&&["PS1","PS2"].includes(target.platform))photoGap="platinum";
  else if(c.completeness==="complete"&&!pal&&row.regionEvidence?.hardwareFamily==="UNKNOWN"&&
    !/\b(?:japan|japanese|usa|north america)\b/i.test(row.title)&&
    row.regionEvidence.claims.length===0&&cautions.includes("Required region or compatibility is not established.")&&
    cautions.every(r=>PAL_REVIEW.has(r)||r==="Required region or compatibility is not established."))photoGap="pal";
  else if(pal&&c.completeness==="unknown"&&
    cautions.includes("Contents are incomplete or unclear.")&&
    cautions.every(r=>r==="Contents are incomplete or unclear."||r==="Completeness is not confirmed.")){
   // The review shortcut may include cases where several parts need checking.
   // Only the narrower, explicit inventory below can qualify for photo assistance.
   contentsOnlyReview=true;
   if(/\ball (?:game )?discs (?:with|and|[+&]) (?:the )?(?:case|box)\b/i.test(row.title)&&
      !/\b(?:manual|booklet|instructions|except|excludes?|minus|lost|lacks?)\b/i.test(seller))photoGap="manual";
  }
 }
 const unresolved=photoGap?cautions.length:0;
 if(likely&&market==="UK_VISUAL_REQUIRED")cautions.push("Exact UK package still needs visual confirmation.");
 if(likely&&genericPal)cautions.push("Generic PAL wording is not independent proof of hardware compatibility.");
 if(limited&&row.copyEvidence)cautions.push("Catalogue title recognized; detailed physical-release reference coverage is limited.");
 cautions.push("Physical copy and seller claims are not independently verified.");
 if(row.deliveredGbp==null)cautions.push("Delivered price is unconfirmed.");
 return {...(contentsOnlyReview?{contentsOnlyReview:true}:{}),...(photoGap?{photoGap,unresolved}:{}),...(editionOnlyReview?{editionOnlyReview:true}:{}),tier:likely?"LIKELY_MATCH":"NEEDS_REVIEW",label:likely?"Likely match — seller evidence":"Needs review",evidence,cautions:[...new Set(cautions)],rank};
}
export function rankEbayCandidates(target,rows){
 return rows.map(row=>({...row,presentation:describeEbayCandidate(target,row)})).sort((a,b)=>{
  const tier=TIER_ORDER[a.presentation.tier]-TIER_ORDER[b.presentation.tier];
  if(tier)return tier;
  const strength=b.presentation.rank-a.presentation.rank;
  if(strength)return strength;
  // Preserve original provider order for ties; never compare unknown delivery
  // costs as zero or claim that a lower price is a better physical copy.
  return 0;
 });
}
