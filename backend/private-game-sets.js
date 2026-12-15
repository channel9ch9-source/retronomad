import {privateAliasRemainder} from "./catalogue-identity.js";
// Evidence for private single-copy searches. Never treat a disc count,
// a catalogue name containing "Collection", or a bonus demo as a game count.
const number="(?:[2-9]|[1-9][0-9]|two|three|four|five|six|seven|eight|nine|ten)";
const count=new RegExp("\\b"+number+" (?:games|titles|game (?:set|collection|bundle|lot|pack))\\b");
const countedOffer=new RegExp("\\b(?:includes?|contains?|comes with|set of|lot of|bundle of|collection of) "+number+" (?:games|titles)\\b");
const additionalOffer=new RegExp("\\b(?:(?:includes?|contains?|comes with) all|pack of) "+number+" (?:games|titles)\\b");
const normalized=text=>text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
function explicitSet(text,isTitle){
 const n=normalized(text).replace(/\b(?:playstation|ps) 2 games\b/g," ");
 if(/\b(?:not|no|without|other listings|choose|pick|select|buy|save|discount|postage|shipping|if|possibly|may|might|sold separately)\b/.test(n)||text.includes("?"))return false;
 if(countedOffer.test(n)||(isTitle&&count.test(n)))return true;
 if(/\b(?:separately|choice|either|also available|compatible with)\b/.test(n))return false;
 if(/\b(?:games|titles) (?:manuals?|cases?|boxes|covers?|guides?|discs?|disks?|demos?|only on)\b/.test(n))return false;
 // A plus sign is lost in normalization. Limit this cue to an explicit
 // offer at the end of a resolved title, never a cross-promotion.
 if(isTitle&&!/\b(?:see|check|view|available|listings?|wanted|looking for|combine|combined)\b/.test(n)&&
    /(?:\+|\bplus\b|\bincludes?\b|\bcomes with\b)\s*(?:other|additional|extra)\s+games[.!\s]*$/i.test(text))return true;
 const paired=/\b(?:includes?|contains?|comes with) (?:both games|both titles|(?:a )?(?:two|2) game (?:set|pack|collection))\b/.test(n);
 return paired||additionalOffer.test(n);
}
function seriesPair(title,target,resolver){
 // Require an anchored game title and independent catalogue support for
 // BOTH numbers. Never convert arbitrary Roman numerals or count scores.
 const parts=title.match(/^(.+?)\s+(\d{1,2}|ii|iii|iv|vi|vii|viii|ix)\s*(?:[+&/]|\band\b)\s*(\d{1,2}|ii|iii|iv|vi|vii|viii|ix)\b(.*)$/i);
 if(!parts||/^\s*(?:[./]\d|(?:bonus |extra |game |playable )?(?:dis[ck]s?|cds?|dvds?|demos?|manuals?|cases?|inserts?|hours?|days?)\b)/i.test(parts[4]))return false;
 const resolve=n=>resolver.resolveTarget({platform:target.platform,game:parts[1]+" "+n})?.id;
 const first=resolve(parts[2]),second=resolve(parts[3]);
 return !!first&&!!second&&first!==second&&[first,second].includes(target.catalogueId);
}
export function hasPrivateGameSet(row,target,resolver){
 const title=String(row.title||"").trim(),identity=row.classification.catalogueIdentity;
 const standalone=identity?.status==="UNIQUE"&&identity.id===target.catalogueId;
 // Counts in a recognised name (including compilation aliases) do not
 // describe the offer. A bare count in an unresolved title is ambiguous.
 if(explicitSet(title,standalone)&&explicitSet(privateAliasRemainder(row,target,resolver)??title,standalone))return true;
 for(const text of [row.description,row.sellerDescriptionEvidence]){
  if(String(text||"").slice(0,6000).split(/[.!;\n]+/).some(part=>explicitSet(part,false)))return true;
 }
 if(!resolver||!target.catalogueId)return false;
 if(seriesPair(title,target,resolver))return true;
 // Split explicit joins only when the full title was already ambiguous.
 // This preserves longer canonical names and colliding aliases for review.
 if(identity?.status!=="AMBIGUOUS"||/\b(?:demo|bonus|manual|poster|guide|choose|pick|or)\b/i.test(title))return false;
 const games=new Set();
 for(const part of title.split(/\s*(?:[+&]|\band\b|\bplus\b)\s*/i)){
  const hit=resolver.resolveTitle(part,target.platform,{privateEvidence:true});
  if(hit.status==="UNIQUE")games.add(hit.id);
 }
 return games.size>=2&&games.has(target.catalogueId);
}
