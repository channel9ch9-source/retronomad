// Private interactive evidence model. Fixed, bounded claims with provenance.
// No photo retrieval, provider retention, inferred language from disc IDs,
// or training data. Unknown is distinct from contradictory evidence.
const state=claims=>claims.some(x=>x.polarity==="positive")?(claims.some(x=>x.polarity==="negative")?"CONFLICTING":"SUPPORTED"):claims.some(x=>x.polarity==="negative")?"CONTRADICTED":"UNKNOWN";
const norm=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/[’']/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
const foreign="french|german|spanish|italian|dutch|portuguese|japanese|polish|russian|chinese|korean";
const scopes={packaging:"(?:cover|packaging|box|case artwork|rear cover|back cover)",manual:"(?:manual|booklet|instructions)",gameLanguage:"(?:game|gameplay|in game|audio|subtitles|game text|voice acting)"};
const languages="(?:english|"+foreign+")";
function add(claims,source,code,polarity){
 if(!claims.some(x=>x.source===source&&x.code===code&&x.polarity===polarity))claims.push({source,code,polarity});
}
function claimsFrom(text,source,out){
 // Sentence-local matching. No broad English keyword or marketplace location.
 for(const part of String(text||"").slice(0,6000).split(/[.!?;\n]+/).slice(0,100)){
  const n=norm(part);
  if(!n)continue;
  // Conditional, comparative, replacement and ambiguous statements are
  // not positive copy-specific claims. Negated language is handled below.
  const uncertain=/\b(?:if|may|might|could|possibly|probably|unsure|not sure|unknown|stock photo|example photo|replacement|reproduction|replica|not included|not supplied|not original|not guaranteed|cannot confirm|cant confirm)\b/.test(n);
  for(const [key,scope] of Object.entries(scopes)){
   const patterns=[new RegExp("\\b("+languages+")\\s+"+scope+"\\b","g"),new RegExp("\\b"+scope+"\\s+(?:(?:is|are|printed|written|language)\\s+)*(?:in\\s+)?("+languages+")\\b","g")];
   for(const pattern of patterns)for(const m of n.matchAll(pattern)){
    const prefix=n.slice(Math.max(0,m.index-42),m.index),suffix=n.slice(m.index+m[0].length,m.index+m[0].length+45);
    const negated=/\b(?:not|no|without|non|neither|rather than)\s+(?:(?:an?|the|original|in)\s+){0,3}$/.test(prefix);
    const alternate=/\b(?:or|and)\s+(?:english|french|german|spanish|italian|dutch|portuguese|japanese|polish|russian|chinese|korean)\b/.test(suffix)||/\b(?:english|french|german|spanish|italian|dutch|portuguese|japanese|polish|russian|chinese|korean)\s+(?:and|or)\s+$/.test(prefix);
    if(uncertain||alternate)continue;
    if(negated&&m[1]!=="english")continue;
    add(out[key],source,negated?"EXPLICIT_NOT_ENGLISH":"EXPLICIT_LANGUAGE",m[1]==="english"&&!negated?"positive":"negative");
   }
   if(new RegExp("\\b"+scope+"\\s+(?:(?:is|are|printed|written)\\s+)*not\\s+(?:in\\s+)?english\\b").test(n))add(out[key],source,"EXPLICIT_NOT_ENGLISH","negative");
  }
  if(!uncertain&&/\b(?:uk pal|pal uk|uk version|british version|only for sale in the uk)\b/.test(n)&&!/\b(?:not|no|non|unlike|rather than)\s+(?:(?:an?|the)\s+)?(?:uk pal|pal uk|uk version|british version|only for sale in the uk)\b/.test(n))
   add(out.releaseClaim,source,"SELLER_UK_RELEASE","positive");
 }
}
export function collectPrivateCopyEvidence(row){
 const out={packaging:[],manual:[],gameLanguage:[],releaseClaim:[]};
 for(const [source,text] of [["TITLE",row.title],["SUMMARY",row.description],["DETAIL",row.sellerDescriptionEvidence]])claimsFrom(text,source,out);
 for(const [field,key] of [["packaging language","packaging"],["manual language","manual"],["game language","gameLanguage"]]){
  const values=Array.isArray(row.languageSpecifics?.[field])?row.languageSpecifics[field]:[];
  for(const value of values.slice(0,10)){
   const n=norm(value);
   if(n==="english")add(out[key],"ITEM_SPECIFIC","EXPLICIT_LANGUAGE","positive");
   else if(new RegExp("^(?:"+foreign+")$").test(n))add(out[key],"ITEM_SPECIFIC","EXPLICIT_LANGUAGE","negative");
  }
 }
 const attributes=Object.fromEntries(Object.entries(out).map(([key,claims])=>[key,{state:state(claims),claims}]));
 // UK wording is indirect seller evidence, not confirmed printed language.
 // It is retained as a provisional likely-match route, never inferred from
 // a disc identifier, site country, listing language or "English version".
 const packageState=attributes.packaging.state,manualState=attributes.manual.state;
 const direct=packageState==="SUPPORTED",uk=attributes.releaseClaim.state==="SUPPORTED";
 let englishMaterials="UNKNOWN";
 if(packageState==="CONFLICTING"||manualState==="CONFLICTING"||((direct||uk)&&(packageState==="CONTRADICTED"||manualState==="CONTRADICTED")))englishMaterials="CONFLICTING";
 else if(packageState==="CONTRADICTED"||manualState==="CONTRADICTED")englishMaterials="CONTRADICTED";
 else if(direct||uk)englishMaterials="SUPPORTED";
 // Manual-only language does not establish the printed box.
 return {attributes,englishMaterials,languageBasis:englishMaterials==="SUPPORTED"?(direct?"PACKAGING_CLAIM":"UK_RELEASE_CLAIM"):"NONE"};
}
// Do not silently promote a manual mention to complete. Keep existing
// negative/partial states and explicit CIB/complete/sealed claims intact.
export function refinePrivateCompleteness(row,c){
 if(c.completeness!=="complete")return c.completeness;
 const text=[row.title,row.description,row.sellerDescriptionEvidence].map(norm).join(" ");
 if(/\b(?:cib|complete|sealed)\b/.test(text))return c.completeness;
 const manual=/\b(?:manual|booklet|instructions)\b/.test(text);
 const box=/\b(?:boxed|box|case|jewel case)\b/.test(text);
 return manual&&box?c.completeness:"unknown";
}
export function applyPrivateCopyEvidence(row){
 const copyEvidence=collectPrivateCopyEvidence(row),c={...row.classification};
 c.englishFriendly=copyEvidence.englishMaterials==="SUPPORTED"?true:copyEvidence.englishMaterials==="CONTRADICTED"?false:null;
 c.completeness=refinePrivateCompleteness(row,c);
 if(c.completeness==="unknown")c.completenessConfidence="None";
 return {...row,classification:c,copyEvidence};
}
