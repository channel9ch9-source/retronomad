// Additional checks for normalized eBay candidates. Keep seller text distinct
// from platform, edition and physical-copy verification.
import {classifierForDiagnostics} from "./search-engine.js";
const classifier=classifierForDiagnostics();
const normalize=v=>String(v||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const values=(row,key)=>Array.isArray(row.itemSpecifics?.[key])?row.itemSpecifics[key]:[];
export function platformClaims(row){
 const claims=new Set();
 for(const value of [row.title,...values(row,"platform")]){
  const text=normalize(value);
  if(/\b(?:ps1|psx|playstation 1|playstation one)\b/.test(text))claims.add("PS1");
  if(/\b(?:ps2|playstation 2|playstation two)\b/.test(text))claims.add("PS2");
  if(/\bdreamcast\b/.test(text))claims.add("Dreamcast");
  if(/\b(?:ps[345]|playstation [345]|psp|ps vita|playstation vita|xbox|gamecube|nintendo switch|sega saturn|windows pc)\b/.test(text))claims.add("OTHER");
 }
 for(const value of values(row,"platform"))if(/^(?:sony )?playstation$/.test(normalize(value)))claims.add("PS1");
 return claims;
}
// Exclude explicit merchandise product wording, not incidental gifts or
// words that form part of a legitimate game's canonical title.
function titleWithoutTarget(title,target){
 const words=normalize(target.game);
 return words?(" "+normalize(title)+" ").replace(" "+words+" "," ").trim():normalize(title);
}
// Private seller evidence may use a literal, independently resolved leading
// catalogue alias. Do not hide product wording outside that name, ambiguous
// aliases, guessed numeral substitutions or any seller description.
function privateAliasRemainder(row,target,resolver){
 const identity=row.classification?.catalogueIdentity;
 if(!row.copyEvidence||!target.catalogueId||identity?.status!=="UNIQUE"||identity.id!==target.catalogueId)return null;
 const game=resolver?.resolveDiscoveryRecord?.(target);
 if(!game||game.id!==identity.id)return null;
 const title=String(row.title||"").normalize("NFC");
 const names=[game.title,...game.aliases].filter(x=>typeof x==="string"&&x).map(x=>x.normalize("NFC")).sort((a,b)=>b.length-a.length);
 for(const name of names){
  if(title.slice(0,name.length).toLowerCase()!==name.toLowerCase())continue;
  const rest=title.slice(name.length);
  if(rest&&/^[\p{L}\p{M}\p{N}]/u.test(rest))continue;
  const matched=resolver.resolveTitle(name,target.platform);
  if(matched?.status!=="UNIQUE"||matched.id!==identity.id)continue;
  if(resolver.resolveTarget({game:name,platform:target.platform})?.id!==identity.id)continue;
  return rest;
 }
 return null;
}
function nonGameMerchandise(row,target,resolver){
 const rest=privateAliasRemainder(row,target,resolver);
 const text=rest===null?titleWithoutTarget(row.title,target):normalize(rest);
 const product=/\b(?:mug(?:s)?(?: cup)?|cup(?:s)?|t shirt|tee shirt|hoodie|poster|keyring|keychain|mouse mat|mousepad|sticker(?:s)?|fridge magnet|coaster(?:s)?)\b/;
 if(!product.test(text))return false;
 // A real game accompanied by a free gift is not necessarily merchandise only.
 if(/\b(?:with|plus|includes?|including|bonus|free)\b.{0,30}\b(?:mug|cup|poster|keyring|keychain|sticker|coaster)\b/.test(text)&&/\b(?:cib|complete|disc|disk|boxed|manual)\b/.test(text))return false;
 return true;
}
function abbreviatedFinalFantasySet(title,target){
 if(target.platform!=="PS1"||!/^final fantasy (?:vii|viii|ix|7|8|9)$/i.test(target.game))return false;
 const raw=String(title||"").toLowerCase();
 // Require a numbered series sequence. Multi-disc games, years and
 // condition scores must not be confused with separate game numbers.
 const m=raw.match(/\bfinal fantasy\s+(viii|vii|ix|[789])\b((?:\s*(?:,|\/|&|\+|\band\b)\s*(?:viii|vii|ix|[789])\b){1,3})/i)||(/\b(?:bundle|trilogy|set|collection|job lot)\b/i.test(raw)?raw.match(/\bfinal fantasy\s+(viii|vii|ix|[789])\b((?:\s+(?:viii|vii|ix|[789])\b){1,3})/i):null);
 if(!m)return false;
 const nums=[m[1],...(m[2].match(/\b(?:viii|vii|ix|[789])\b/g)||[])].map(n=>({vii:"7",viii:"8",ix:"9"}[n]||n));
 // A named bonus demo does not turn a complete game into a multi-game set.
 if(nums.length===2&&/^\s*(?:playable\s+)?demo\b/i.test(raw.slice(m.index+m[0].length)))return false;
 return new Set(nums).size>1;
}

export function applyEbayEvidenceChecks(target,row,{identityResolver}={}){
 const c={...row.classification},m={...row.match},review=[],excluded=[];
 if(nonGameMerchandise(row,target,identityResolver)){
  c.itemType="MERCHANDISE";
  excluded.push("Listing title describes merchandise rather than a usable game copy.");
 }
 if(abbreviatedFinalFantasySet(row.title,target)){
  c.isBundle=true;
  if(target.excludeBundles!==false)excluded.push("Multi-game series set is excluded by the target.");
  else review.push("Multiple game releases in this set require separate verification.");
 }
 const platforms=platformClaims(row);
 if(platforms.size===1&&!platforms.has(target.platform))excluded.push("Explicit seller platform differs from the requested console.");
 else if(platforms.size>1)review.push("Listing title or item specifics contain conflicting platform claims.");
 if(platforms.size===0)review.push("Seller has not explicitly identified the requested console.");
 if(identityResolver){
  for(const name of values(row,"game name")){
   const identified=identityResolver.resolveTarget({game:name,platform:target.platform});
   if(identified&&target.catalogueId&&identified.id!==target.catalogueId)review.push("Seller game-name item specific conflicts with the selected game.");
  }
 }
 const hits=classifier.findEvidence("",c.detectedIdentifiers||[]);
 if(new Set(hits.map(hit=>hit[0]+"|"+hit[1])).size>1)review.push("Seller identifiers refer to different games or platforms.");
 if(typeof target.maxDeliveredGbp==="number"&&target.maxDeliveredGbp>0&&row.currency==="GBP"&&typeof row.itemPrice==="number"&&row.itemPrice>target.maxDeliveredGbp)excluded.push("Item price alone exceeds the delivered-price ceiling.");
 if(review.length)c.conflicts=[...new Set([...(c.conflicts||[]),...review])];
 if(excluded.length){m.state="FILTERED";m.reasons=[...new Set([...excluded,...(m.state==="FILTERED"?m.reasons||[]:[])])];}
 else if(review.length&&m.state!=="FILTERED"){m.state="REVIEW";m.reasons=[...new Set([...(m.reasons||[]),...review])];}
 return {...row,classification:c,match:m};
}
