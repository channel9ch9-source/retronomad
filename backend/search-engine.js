// RetroNomad server-side search evaluation.
// Uses the same shared PALScout classifier + target matcher as the browser Deal Finder.

import {namedDemoField} from "./private-game-sets.js";
import { createPALScoutClassifier } from "../shared/palscout-core.js";
import { createSearchMatcher } from "../shared/search-matcher-core.js";
import { RELEASE_EVIDENCE } from "../shared/release-evidence-data.js";

const PALScout = createPALScoutClassifier(RELEASE_EVIDENCE);
const Matcher = createSearchMatcher();

// Only neutralize known phrase collisions inside a uniquely resolved literal
// title prefix, ending at an explicit console boundary. Preserve actual
// demo titles, suffix claims, descriptions, item specifics and identity.
function privateAttributeTitle(listing,target,identity,resolver){
 if(identity?.status!=="UNIQUE"||!target?.catalogueId||identity.id!==target.catalogueId)return undefined;
 const g=resolver?.resolveDiscoveryRecord?.(target);
 if(!g||g.id!==identity.id)return undefined;
 const title=String(listing.title||"").normalize("NFC");
 const names=[g.title,...g.aliases].map(x=>x.normalize("NFC")).sort((a,b)=>b.length-a.length);
 const consolePattern={PS1:/^\s+(?:ps1|psx|playstation(?:\s+1)?)\b/i,PS2:/^\s+(?:ps2|playstation\s+2)\b/i,Dreamcast:/^\s+(?:sega\s+)?dreamcast\b/i}[target.platform];
 for(const name of names){
  if(title.slice(0,name.length).toLowerCase()!==name.toLowerCase())continue;
  const rest=title.slice(name.length);
  if(!consolePattern?.test(rest))continue;
  if(resolver.resolveTarget({game:name,platform:g.platform})?.id!==g.id||resolver.resolveTitle(name,g.platform)?.id!==g.id)continue;
  // "Doko Demo" is a transliterated phrase, not a promo claim. Never
  // suppress standalone demo words in other names or explicit promo claims.
  const scoped=name.replace(/\bdoko\s+demo\b/gi,"doko_titleword").replace(/\bno\s+game\b/gi,"no_titleword");
  return scoped===name?undefined:scoped+rest;
 }
 return undefined;
}
export function classifyCandidate(target, listing, {identityResolver,privateEvidence=false} = {}) {
  const identity=identityResolver?.resolveTitle(listing.title,target?.platform,{privateEvidence});
  const attributeTitle=privateEvidence?privateAttributeTitle(listing,target,identity,identityResolver):undefined;
  const options = {
    platform: target?.platform || "",
    ...(identityResolver?{catalogueIdentity:identity}:{}),
    ...(privateEvidence?{privateContents:true}:{}),
    ...(attributeTitle!==undefined?{attributeTitle}:{})
  };
  const classified = PALScout.classifyMarketplaceListing(listing,options);
  const c=classified.classification;
  if(privateEvidence&&(c.isBundle||c.isPromo)&&c.itemType==="GAME"){
    const field=namedDemoField(listing,target,identity,identityResolver);
    if(field){
      // Check whether the other evidence independently indicates a bundle
      // or promo. Preserve original evidence and require manual review.
      const primary=PALScout.classifyListing({...listing,[field]:""},options);
      if(!primary.isBundle&&!primary.isPromo){
        c.isBundle=false;
        c.bundleGames=primary.bundleGames;
        c.isPromo=false;
        c.edition=primary.edition;
        c.confidence="Low";
        c.conflicts.push("Confirm the full game is included alongside the named demo.");
      }
    }
  }
  const match = Matcher.evaluate(target || {}, classified);
  return { ...classified, match };
}

export function evaluateNormalizedCandidates(target, listings = [], options = {}) {
  const rows = (Array.isArray(listings) ? listings : []).map(listing =>
    classifyCandidate(target, listing, options)
  );
  return Matcher.sortEvaluated(rows);
}

export function summarizeEvaluated(rows = []) {
  const counts = { MATCH: 0, REVIEW: 0, FILTERED: 0 };
  for (const row of rows) {
    const state = row?.match?.state;
    if (Object.prototype.hasOwnProperty.call(counts, state)) counts[state]++;
  }
  return { total: rows.length, ...counts };
}

export function classifierForDiagnostics() {
  return PALScout;
}

export function matcherForDiagnostics() {
  return Matcher;
}
