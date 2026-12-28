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
 if(/\b(?:separately|choice|either|also available|compatible with)\b/.test(n))return false;
 // "Two games, manuals and cases" still explicitly offers two games.
 if(/\b(?:games|titles)[’']?\s+(?:manuals?|cases?|boxes|covers?|guides?|discs?|disks?|demos?|only on)\b/i.test(text))return false;
 if(countedOffer.test(n)||(isTitle&&count.test(n)))return true;
 // A plus sign is lost in normalization. Limit this cue to an explicit
 // offer at the end of a resolved title, never a cross-promotion.
 if(isTitle&&!/\b(?:see|check|view|available|listings?|wanted|looking for|combine|combined)\b/.test(n)&&
    /(?:\+|\bplus\b|\bincludes?\b|\bcomes with\b)\s*(?:other|additional|extra)\s+games[.!\s]*$/i.test(text))return true;
 const paired=/\b(?:includes?|contains?|comes with) (?:both games|both titles|(?:a )?(?:two|2) game (?:set|pack|collection))\b/.test(n);
 return paired||additionalOffer.test(n);
}
// Free prose may mention other games for comparison. Require an explicit
// offer and exact names on this platform, including the selected game.
// Never break a recognised compilation title into its constituent games.
function namedOffer(part,target,resolver){
 if(!resolver?.resolveTarget||!resolver.resolveTitle||!target.catalogueId||part.length>400)return false;
 const offer=part.trim().match(/^(?:(?:this (?:listing|sale|lot|set) )?(?:includes?|contains?|comes with)\b\s*:?\s*|(?:games|titles)(?: included)?\s*:\s*)(.+)$/i);
 if(!offer)return false;
 const names=offer[1].trim();
 if(names.includes("?")||/\b(?:or|choose|pick|select|separately|demo|bonus|manual|guide|soundtrack|poster|only|without|not)\b/i.test(names))return false;
 const parts=names.split(/\s*(?:,\s*(?:and\b)?|[+&]|\band\b|\bplus\b)\s*/i);
 if(parts.length<2||parts.length>8||parts.some(name=>!name))return false;
 const ids=new Set();
 for(const name of parts){
  const hit=resolver.resolveTarget({game:name,platform:target.platform});
  if(!hit||resolver.resolveTitle(name,target.platform).id!==hit.id)return false;
  ids.add(hit.id);
 }
 if(ids.size<2||!ids.has(target.catalogueId))return false;
 return resolver.resolveTitle(names,target.platform).status==="AMBIGUOUS";
}
// Only a complete, standalone statement naming the retail game first
// can qualify a second title as a demo. Keep all other sources intact.
export function namedDemoField(listing,target,identity,resolver){
 if(!resolver?.resolveTarget||!target?.catalogueId||identity?.status!=="UNIQUE"||identity.id!==target.catalogueId)return null;
 if(!/\b(?:cib|complete in box)\b/i.test(listing.title)||/\b(?:demo|promo|bundle|lot|collection)\b/i.test(listing.title))return null;
 for(const field of ["description","sellerDescriptionEvidence"]){
  const raw=listing[field];
  if(typeof raw!=="string"||raw.length>400)continue;
  const parts=raw.trim().match(/^includes (.+?) (?:and|\+|&) (.+?) demo(?: disc)?[.!]?$/i);
  if(!parts)continue;
  const resolve=game=>resolver.resolveTarget({game,platform:target.platform});
  const game=resolve(parts[1]),extra=resolve(parts[2]);
  if(game?.id!==target.catalogueId||!extra||extra.id===game.id)continue;
  if(game.title.toLowerCase()!==parts[1].toLowerCase()||extra.title.toLowerCase()!==parts[2].toLowerCase())continue;
  return field;
 }
 return null;
}
// A series heading plus a compact list can name a set without repeating
// each title. Require the series in the listing, a collection cue, and
// at least two different games independently resolved on this platform.
function numberedCollection(title,target,resolver){
 if(!resolver?.resolveTarget||title.length>400||!/\b(?:collection|trilogy|box set)\b/i.test(title))return false;
 const series=String(target.game).match(/^(.+?)\s+([1-9]\d?)(?::.*)?$/);
 if(!series||title.includes("?"))return false;
 if(/\b(?:choose|pick|select|either|or|separately|other listings|not|no|without|from my|personal collection|collection of|only|bonus|demo|replacement)\b/i.test(title))return false;
 const stem=normalized(series[1]);
 const text=" "+normalized(title)+" ";
 // Do not turn ratings, dates or disc ranges into a numbered inventory.
 if(/\d\s*[./:]\s*\d/.test(title))return false;
 const start=text.lastIndexOf(" "+stem+" ");
 if(start<0)return false;
 const prefix=text.slice(0,start+1);
 const heading=["collection","trilogy","box set"].some(label=>prefix.includes(" "+stem+" "+label+" "));
 const tail=text.slice(start+stem.length+2);
 const list=tail.match(/^((?:[1-9]\d? ){3,8})(.*)$/);
 if(!list||(!heading&&!/^(?:collection|trilogy|box set)\b/.test(list[2])))return false;
 if(/^(?:dis[ck]s?|manuals?|cases?|inserts?|guides?|posters?|soundtracks?|cds?|dvds?)\b/.test(list[2]))return false;
 const numbers=new Set(list[1].trim().split(" "));
 if(numbers.size<3||!numbers.has(series[2]))return false;
 const ids=new Set();
 for(const n of numbers){
  const game=resolver.resolveTarget({platform:target.platform,game:series[1]+" "+n});
  if(game)ids.add(game.id);
 }
 return ids.size>=2&&ids.has(target.catalogueId);
}
const platformPrefix={
 Dreamcast:/^(?:sega\s+)?dreamcast\b[\s:–—-]+/i,
 PS1:/^(?:sony\s+)?(?:ps1|psx|playstation(?:\s*1)?)\b[\s:–—-]+/i,
 PS2:/^(?:sony\s+)?(?:ps2|playstation\s*2)\b[\s:–—-]+/i
};
function seriesPair(title,target,resolver){
 // Require an anchored game title and independent catalogue support for
 // BOTH numbers. Never convert arbitrary Roman numerals or count scores.
 const name=platformPrefix[target.platform]?title.replace(platformPrefix[target.platform],""):title;
 const parts=name.match(/^(.+?)\s+(\d{1,2}|i|ii|iii|iv|vi|vii|viii|ix)\s*(?:[+&/]|\band\b)\s*(\d{1,2}|ii|iii|iv|vi|vii|viii|ix)\b(.*)$/i);
 if(!parts||title.includes("?")||/\b(?:sold separately|choose|pick|either|or|not included)\b/i.test(title))return false;
 if(/^\s*(?:[./]\d|(?:(?:bonus|extra|game|playable|official) )*(?:dis[ck]s?|cds?|dvds?|demos?|manuals?|cases?|inserts?|soundtracks?|guides?|posters?|hours?|days?)\b)/i.test(parts[4]))return false;
 const resolve=n=>resolver.resolveTarget({platform:target.platform,game:parts[1]+" "+n})?.id;
 let first=resolve(parts[2]);
 const second=resolve(parts[3]);
 // A seller may number the unnumbered original in "Title 1 and 2".
 // Require a unique canonical base and distinct sequel on this platform.
 // Never infer a pair from a fraction, an alias alone or component counts.
 if(!first&&second&&/^(?:1|i)$/i.test(parts[2])&&/^(?:2|ii)$/i.test(parts[3])&&
    !name.slice(0,name.length-parts[4].length).includes("/")&&!/\b(?:rating|score|volumes?|chapters?|parts?|versions?|copies|controllers?|players?|for sale separately)\b/i.test(parts[4])){
  const base=resolver.resolveTarget({platform:target.platform,game:parts[1]});
  if(base&&normalized(base.title)===normalized(parts[1]))first=base.id;
 }
 return !!first&&!!second&&first!==second&&[first,second].includes(target.catalogueId);
}
export function hasPrivateGameSet(row,target,resolver){
 const title=String(row.title||"").trim(),identity=row.classification.catalogueIdentity;
 const standalone=identity?.status==="UNIQUE"&&identity.id===target.catalogueId;
 // Counts in a recognised name (including compilation aliases) do not
 // describe the offer. A bare count in an unresolved title is ambiguous.
 if(explicitSet(title,standalone)&&explicitSet(privateAliasRemainder(row,target,resolver)??title,standalone))return true;
 for(const text of [row.description,row.sellerDescriptionEvidence]){
  const description=String(text||"").slice(0,6000);
  const separate=/\b(?:sold separately|choose one|pick one|other listings|also available)\b/i.test(description);
  if(description.split(/[.!;\n]+/).some(part=>explicitSet(part,false)||(!separate&&namedOffer(part,target,resolver))))return true;
 }
 if(!resolver||!target.catalogueId)return false;
 if(seriesPair(title,target,resolver)||numberedCollection(title,target,resolver))return true;
 // Split explicit joins only when the full title was already ambiguous.
 // This preserves longer canonical names and colliding aliases for review.
 if(identity?.status!=="AMBIGUOUS"||/\b(?:demo|bonus|manual|poster|guide|choose|pick|or|sold separately|not included)\b/i.test(title))return false;
 const games=new Set();
 for(const part of title.split(/\s*(?:[+&]|\band\b|\bplus\b)\s*/i)){
  const hit=resolver.resolveTitle(part,target.platform,{privateEvidence:true});
  if(hit.status==="UNIQUE")games.add(hit.id);
 }
 return games.size>=2&&games.has(target.catalogueId);
}
