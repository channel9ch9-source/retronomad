import test from "node:test";
import assert from "node:assert/strict";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {searchEbayCandidates} from "../backend/ebay-browse-provider.js";
import {loadPrivatePilotReference} from "../backend/ebay-private-worker.js";
import {PSXPAL_PILOT_DOCUMENT} from "../backend/psxpal-pilot-document.js";

const games=[
 ["Final Fantasy VII","PS1"],["Silent Hill 2","PS2"],["Silent Hill 3","PS2"],["Black","PS2"],
 ["Shenmue","Dreamcast"],["Moonlit Circuit","Dreamcast"],["Neon Rally","Dreamcast"],
 ["Moonlit Circuit Collection","Dreamcast"],["Neon Rally 2","Dreamcast"],["Neon Rally 3","Dreamcast"],
 ["Arcade Action","PS2"],["Who Am I?","PS1"]
].map(([title,platform],i)=>({title,platform,id:i?"fixture:"+i:"ps1:final-fantasy-vii",coverage:"BASE_ONLY"}));
games[10].aliases=["Arcade Action: 30 Games"];
const identityResolver=createCatalogueIdentityResolver(games);
const releaseReferenceIndex=loadPrivatePilotReference({PSXPAL_PRIVATE_PILOT_ENABLED:"true"},identityResolver);
async function evaluate(index,claims,overrides={},privateEvidence=true){
 const {title:game,platform,id:catalogueId}=games[index];
 const target={game,platform,catalogueId,releasePreference:"pal-compatible",editionPreference:"budget-ok",completeness:"cib",
  condition:"any",englishRequired:false,excludeBundles:true,excludePromo:true,...overrides};
 const rows=claims.map((claim,i)=>({source:"ebay",i,...(typeof claim==="string"?{title:game+" "+platform+" "+claim}:claim)}));
 const result=await searchEbayCandidates(target,{identityResolver,privateEvidence,releaseReferenceIndex,client:{search:async()=>({rows})}});
 assert.ok(result.rows.every(r=>r.match.state!=="MATCH"));
 return result.rows.sort((a,b)=>a.i-b.i);
}
function expectTier(rows,tier){
 for(const r of rows)assert.equal(r.presentation.tier,tier,JSON.stringify([r.title,r.sellerDescriptionEvidence,r.itemSpecifics,r.presentation.cautions]));
}
test("owner search retains affirmative boxed shorthand and explicit components, without manufacturing CIB",async()=>{
 const positive=["boxed w/ manual","boxed /w manual","boxed / W instruction manual","boxed with booklet","all discs, case and manual"];
 expectTier(await evaluate(0,positive.map(s=>"PAL Black Label "+s)),"LIKELY_MATCH");
 const negative=["boxed w/o manual","boxed w/ manual not included","manual included","case and manual only","case and booklet","boxed /w replacement manual","disc, manual and case sold separately"];
 for(const row of await evaluate(0,negative.map(s=>"PAL Black Label "+s)))assert.notEqual(row.presentation.tier,"LIKELY_MATCH",row.title);
});
test("negative detail beats title CIB even across a sentence boundary",async()=>{
 const title="Final Fantasy VII PS1 PAL black label CIB";
 const withDetails=values=>values.map(sellerDescriptionEvidence=>({title,sellerDescriptionEvidence}));
 expectTier(await evaluate(0,withDetails(["No instruction manual.","Missing the manual.","Instruction booklet is missing.","Without the manual.","Manual is not included.","Boxed w/o manual.","Disc 1 only."])),"EXCLUDED");
 const missing=withDetails(["Disc 2 is missing.","Disc 2 not included.","Missing the second disc.","The game disc is missing."]);
 expectTier(await evaluate(0,missing,{completeness:"any"}),"EXCLUDED");
 expectTier(await evaluate(0,withDetails(["No discs are missing.","All discs included."])), "LIKELY_MATCH");
 expectTier(await evaluate(0,withDetails(["Manual was lost.","Instructions have been lost.","Disc 2 has been lost."])),"EXCLUDED");
 expectTier(await evaluate(0,withDetails(["Disc 2 was missing but has been found.","Manual was lost and replaced."])),"NEEDS_REVIEW");
 expectTier(await evaluate(0,withDetails(["Bonus disc is missing.","Manual may be missing."])),"NEEDS_REVIEW");
});
test("private edition evidence distinguishes explicit details and structured claims from standard or speculative wording",async()=>{
 const title="Silent Hill 2 PS2 PAL CIB";
 const fields=value=>({title,itemSpecifics:{edition:[value]}});
 const description=sellerDescriptionEvidence=>({title,sellerDescriptionEvidence});
 const rows=await evaluate(1,[fields("Original UK Release"),fields("Re-release"),description("This is a reissue."),description("Original UK release."),fields("First pressing")]);
 expectTier(rows,"LIKELY_MATCH");
 assert.deepEqual(rows.map(r=>r.classification.edition),["Original","Budget / reissue","Budget / reissue","Original","Original"]);
 assert.ok(rows[0].presentation.evidence.some(x=>x.includes("item specifics")));
 assert.ok(rows[2].presentation.evidence.some(x=>x.includes("description")));
 expectTier(await evaluate(1,[fields("Standard Edition"),fields("Special two-disc set"),description("Possibly a reissue."),description("Reissue case available separately."),description("I also sell the original UK release."),description("Not a reissue."),description("Original release?"),description("Special two-disc set.")]),"NEEDS_REVIEW");
 expectTier(await evaluate(1,[fields("Reissue")],{editionPreference:"original"}),"EXCLUDED");
 expectTier(await evaluate(1,[fields("Original UK Release")],{},false),"NEEDS_REVIEW");
});
test("edition disputes and negated legacy labels never qualify as affirmative evidence",async()=>{
 const title="Final Fantasy VII PS1 PAL black label CIB";
 const rows=await evaluate(0,[{title,itemSpecifics:{edition:["Reissue"]}},{title,sellerDescriptionEvidence:"This is the Platinum edition."},{title,description:"Not black label."},{title:"Final Fantasy VII PS1 PAL CIB",itemSpecifics:{edition:["Original release","Reissue"]}}]);
 expectTier(rows,"NEEDS_REVIEW");
 for(const r of rows)assert.ok(r.presentation.cautions.some(s=>/edition/i.test(s)));
 expectTier(await evaluate(0,[{title,itemSpecifics:{edition:["Reissue"]}}],{editionPreference:"any"}),"NEEDS_REVIEW");
});
test("a unique packaging reference can contradict an edition, never supply a missing edition",async()=>{
 const itemSpecifics={ean:[PSXPAL_PILOT_DOCUMENT.variants[0].identifiers[0].value]};
 const rows=await evaluate(0,["black label","","Platinum"].map(e=>({title:"Final Fantasy VII PS1 PAL CIB "+e,itemSpecifics})));
 expectTier(rows.slice(0,2),"NEEDS_REVIEW");
 assert.equal(rows[0].releaseReference.discrepancies[0].attribute,"edition");
 expectTier([rows[2]],"LIKELY_MATCH");
});
test("region evidence retains explicit codes without deriving UK identity from a seller or postage",async()=>{
 const code=value=>({title:"Shenmue Dreamcast CIB original release",itemSpecifics:{"region code":[value]}});
 const rows=await evaluate(4,[code("PAL (UK)"),code("PAL (Europe, Australia)"),"PAL CIB black label free UK postage","PAL UK seller black label CIB"]);
 expectTier(rows,"LIKELY_MATCH");
 for(const r of rows.slice(1)){
  assert.equal(r.regionEvidence.territory,"UNKNOWN");
  assert.equal(r.copyEvidence.englishMaterials,"UNKNOWN");
 }
 expectTier(await evaluate(4,[code("PAL (UK)")],{releasePreference:"uk-only"}),"NEEDS_REVIEW");
 expectTier(await evaluate(4,["UK seller black label CIB","UK postage black label CIB","PAL console compatible black label CIB","PAL compatible black label CIB",code("PAL?")]),"NEEDS_REVIEW");
 expectTier(await evaluate(4,[code("NTSC-U/C (US/Canada)")]),"EXCLUDED");
 expectTier(await evaluate(4,[{...code("NTSC-J"),description:"PAL version."}]),"NEEDS_REVIEW");
});
test("PS2 Black as a game stays distinct from black label edition wording",async()=>{
 expectTier(await evaluate(1,["PAL black label CIB"]),"LIKELY_MATCH");
 expectTier(await evaluate(3,["PAL CIB original release"]),"LIKELY_MATCH");
 const row=(await evaluate(1,[{title:"Silent Hill 2 + Black PS2 PAL CIB"}]))[0];
 assert.notEqual(row.presentation.tier,"LIKELY_MATCH");
});
test("single-game searches separate bundles from a multi-disc copy, bonus extras or an official collection",async()=>{
 const multi=["PAL CIB original release set of 2 games","PAL CIB black label 3 game collection","PAL 2 games CIB black label",
  {title:"Moonlit Circuit Dreamcast PAL CIB black label",sellerDescriptionEvidence:"Includes three games."},
  "PAL CIB black label + other games","PAL CIB black label plus extra games",
  {title:"Moonlit Circuit + Neon Rally Dreamcast PAL CIB"}];
 const rows=await evaluate(5,multi);
 expectTier(rows,"EXCLUDED");
 assert.ok(rows.every(r=>r.classification.isBundle));
 expectTier(await evaluate(5,multi,{excludeBundles:false}),"NEEDS_REVIEW");
 expectTier(await evaluate(5,["PAL CIB black label 2 disc set","PAL CIB black label from my collection","PAL CIB original release with bonus demo disc","PAL CIB original release 2 game discs"]),"LIKELY_MATCH");
 for(const text of ["+ other games sold separately","see my other listings + other games","plus other games manuals","plus other games?"]){
  const [listing]=await evaluate(5,["PAL CIB black label "+text]);
  assert.ok(!listing.classification.isBundle,text);
 }
 expectTier(await evaluate(7,["PAL CIB black label"]),"LIKELY_MATCH");
 expectTier(await evaluate(1,["PAL CIB black label two-disc set"]),"LIKELY_MATCH");
});
test("abbreviated series sets require distinct catalogue games, not disc numbers or scores",async()=>{
 const set=title=>({title:title+" Dreamcast PAL CIB black label"});
 expectTier(await evaluate(8,[set("Neon Rally 2 + 3"),set("Neon Rally 2 & 3 collection"),set("Neon Rally 2/3 double pack")]),"EXCLUDED");
 expectTier(await evaluate(8,[set("Neon Rally 2 & 3 discs"),set("Neon Rally 2 9/10"),set("Neon Rally 2 + 3 bonus discs")]),"LIKELY_MATCH");
});
test("counts and punctuation inside a title are not listing claims",async()=>{
 const copy={title:"Arcade Action: 30 Games PS2 PAL CIB"};
 expectTier(await evaluate(10,[copy],{editionPreference:"any"}),"LIKELY_MATCH");
 expectTier(await evaluate(10,[{title:copy.title+" set of 3 games"}],{editionPreference:"any"}),"EXCLUDED");
 expectTier(await evaluate(11,["PAL CIB"],{editionPreference:"any"}),"LIKELY_MATCH");
 expectTier(await evaluate(11,["PAL? CIB"],{editionPreference:"any"}),"NEEDS_REVIEW");
});
test("detail claims distinguish game sets and missing cases from intact boxed games",async()=>{
 const title="Final Fantasy VII PS1 PAL black label CIB";
 const details=values=>evaluate(0,values.map(sellerDescriptionEvidence=>({title,sellerDescriptionEvidence})));
 expectTier(await details(["No case. Damage to disc.","Case is missing.","Box not included.","Without the case.","Includes both games.","Contains all three titles.","Comes with a two-game pack."]),"EXCLUDED");
 expectTier(await details(["No case damage.","Includes both game discs.","Includes both games?","Choose either of the two games.","Includes all three discs."]),"LIKELY_MATCH");
});
test("seller questions do not establish completeness, printed language or edition",async()=>{
 const title="Final Fantasy VII PS1 PAL black label";
 const [question]=await evaluate(0,[{title,sellerDescriptionEvidence:"Boxed with manual? English cover?"}]);
 assert.notEqual(question.presentation.tier,"LIKELY_MATCH");
 assert.equal(question.classification.englishFriendly,null);
 expectTier(await evaluate(1,["PAL CIB Re-issue"]),"LIKELY_MATCH");
 for(const r of await evaluate(1,["PAL CIB Re-issue rear cover","PAL CIB Re-issue?"]))assert.notEqual(r.presentation.tier,"LIKELY_MATCH");
});

test("private PS2 checks retain explicit edition evidence after a catalogue-resolved Roman numeral",async()=>{
 const title="Silent Hill II PS2 PAL CIB";
 const rows=await evaluate(1,[{title:title+" Reissue"},{title:title+" 1st Press"},{title:title+" First Release"},
  {title:title+" Blacklabel"},{title,itemSpecifics:{edition:["Platinum Edition"]}},
  {title,sellerDescriptionEvidence:"This copy is the first pressing."}]);
 expectTier(rows,"LIKELY_MATCH");
 assert.deepEqual(rows.map(r=>r.classification.edition),["Budget / reissue","Original","Original","Original / black label","Platinum","Original"]);
 assert.deepEqual(rows.map(r=>r.copyEvidence.editionSource),["TITLE","TITLE","TITLE","TITLE","ITEM_SPECIFIC","DETAIL"]);
 expectTier(await evaluate(1,[{title:title+" Reissue"}],{editionPreference:"original"}),"EXCLUDED");
 expectTier(await evaluate(1,[{title:title+" Reissue"}],{},false),"NEEDS_REVIEW");
});

test("Roman numeral edition handling rejects uncertainty, mismatched editions, accessories and alternate releases",async()=>{
 const title="Silent Hill II PS2 PAL CIB";
 const rows=await evaluate(1,["Blue Case 2009","Standard Edition","First Release Date 2001","1st Press Kit","Blacklabel manual","Reissue case","First release?","Not Platinum","Not a reissue","First pressing or reissue","Reproduction first press","Director's Cut","Silent Hill 3","First release with replacement cover"].map(s=>({title:title+" "+s})).concat([
  {title:title+" First release",itemSpecifics:{edition:["Platinum Edition"]}},
  {title:title+" Black Label",sellerDescriptionEvidence:"This is a reissue."},
  {title,itemSpecifics:{edition:["Standard Edition"]}},{title:title+" Reissue",sellerDescriptionEvidence:"Manual missing."}
 ]));
 for(const r of rows)assert.notEqual(r.presentation.tier,"LIKELY_MATCH",r.title);
});

test("numbered title equivalence uses only existing catalogue numerals and never skips edition conflicts",async()=>{
 const title="Final Fantasy 7 PS1 PAL CIB";
 const [positive]=await evaluate(0,[{title:title+" Reissue"}]);
 assert.equal(positive.presentation.tier,"LIKELY_MATCH");
 assert.equal(positive.copyEvidence.editionSource,"TITLE");
 expectTier(await evaluate(0,[{title:title+" not Platinum"},{title:title+" Blacklabel",itemSpecifics:{edition:["Platinum Edition"]}}]),"NEEDS_REVIEW");
});

test("independent catalogue aliases preserve explicit private edition claims at a console boundary",async()=>{
 const game={id:"ps2:wd-q907226",title:"Metal Gear Solid 2: Sons of Liberty",platform:"PS2",
  coverage:"BASE_ONLY",aliases:["MGS2","Metal Gear Solid 2","Sons of Liberty"]};
 const target={game:game.title,platform:game.platform,catalogueId:game.id,releasePreference:"pal-compatible",
  editionPreference:"original",completeness:"cib",condition:"any",englishRequired:false,excludeBundles:true,excludePromo:true};
 async function check(listing,others=[],privateEvidence=true){
  const identityResolver=createCatalogueIdentityResolver([game,...others]);
  const {rows:[result]}=await searchEbayCandidates(target,{identityResolver,privateEvidence,
   client:{search:async()=>({rows:[{source:"ebay",...listing}]})}});
  assert.notEqual(result.match.state,"MATCH");
  return result;
 }
 for(const alias of game.aliases){
  const result=await check({title:alias+" PS2 PAL CIB First Press"});
  assert.equal(result.copyEvidence.editionSource,"TITLE");
  assert.equal(result.presentation.tier,"LIKELY_MATCH");
 }
 const title="MGS2 PlayStation 2 PAL CIB";
 const detail=await check({title,sellerDescriptionEvidence:"This copy is the original release."});
 assert.equal(detail.copyEvidence.editionSource,"DETAIL");
 assert.equal(detail.presentation.tier,"LIKELY_MATCH");
 assert.equal((await check({title:title+" Reissue"})).presentation.tier,"EXCLUDED");
 for(const listing of [{title},{title:title+" Not first press"},{title:title+" First press manual"},
   {title:title+" First press?"},{title:title+" First press",itemSpecifics:{edition:["Platinum Edition"]}},
   {title:"MGS2 PAL CIB First press"},{title:"MGS2 PS2 PAL CIB MGS2 First press"},
   {title:"MGS2 PS2 PAL CIB First press + other games"},{title:"MGS2 PS1 PAL CIB First press"}]){
  assert.notEqual((await check(listing)).presentation.tier,"LIKELY_MATCH",listing.title);
 }
 const other={...game,id:"ps2:other",title:"Another Game",aliases:["MGS2"]};
 const offer={title:"MGS2 PS2 PAL CIB First press"};
 assert.notEqual((await check(offer,[other])).presentation.tier,"LIKELY_MATCH");
 assert.equal((await check(offer,[],false)).copyEvidence,undefined);
});

test("labelled detail separates edition, territory and contents from delivery terms",async()=>{
 const {normalizeEbayItem}=await import("../backend/ebay-browse-provider.js");
 const detail=description=>normalizeEbayItem({
  itemId:"v1|123456789012|0",itemWebUrl:"https://www.ebay.co.uk/itm/123456789012",
  title:"Silent Hill 2 PS2",description
 },{includeSellerDescription:true});
 const fields=["Edition: First Print","Region: UK PAL","Contents: Game disc in original case with instruction manual","Postage: UK only"];
 const blocks=fields.map(s=>"<li>"+s+"</li>").join("");
 const good=await evaluate(1,[detail(fields.join("<br>")),detail(fields.join("\r\n")),detail("<ul>"+blocks+"</ul>")]);
 expectTier(good,"LIKELY_MATCH");
 for(const row of good){
  assert.equal(row.copyEvidence.editionSource,"DETAIL");
  assert.equal(row.classification.edition,"Original");
  assert.equal(row.regionEvidence.territory,"UK_CLAIM");
  assert.equal(row.classification.completeness,"complete");
  assert.equal(row.match.state,"REVIEW");
 }
 const extra=label=>detail([...fields,label].join("<br/>"));
 expectTier(await evaluate(1,["Manual: No","Case: none","Disc: missing","Manual: Not supplied"].map(extra)),"EXCLUDED");
 expectTier(await evaluate(1,["Region: NTSC-J","Edition: Platinum"].map(extra)),"NEEDS_REVIEW");
 expectTier(await evaluate(1,[extra("Disc: no scratches")]),"LIKELY_MATCH");
 for(const replacement of ["Edition: Standard Edition","Edition: First print?","Region: UK shipping","Region: PAL console","Contents: bonus disc in case with manual","Contents: disc in case with replacement manual","Contents: case with manual","Contents: disc in case with manual sold separately"]){
  const input=fields.map(f=>f.split(":")[0]===replacement.split(":")[0]?replacement:f);
  const [row]=await evaluate(1,[detail(input.join("<br>"))]);
  assert.notEqual(row.presentation.tier,"LIKELY_MATCH",replacement);
 }
});

test("explicit named inventories require the selected game and a different same-platform game",async()=>{
 const title="Moonlit Circuit Dreamcast PAL CIB black label";
 const claims=[
  {title,description:"This listing includes Moonlit Circuit and Neon Rally."},
  {title,sellerDescriptionEvidence:"Games included: Neon Rally, Moonlit Circuit."},
  {title,sellerDescriptionEvidence:"Contains Moonlit Circuit + Neon Rally."},
  {title,sellerDescriptionEvidence:"Titles: Neon Rally 2, Neon Rally 3, and Moonlit Circuit."}
 ];
 const rows=await evaluate(5,claims);
 expectTier(rows,"EXCLUDED");
 assert.ok(rows.every(r=>r.classification.isBundle));
 expectTier(await evaluate(5,claims,{excludeBundles:false}),"NEEDS_REVIEW");
 const {extractSellerDescriptionEvidence}=await import("../backend/ebay-description-evidence.js");
 const sellerDescriptionEvidence=extractSellerDescriptionEvidence("<p>Games included: Moonlit Circuit &amp; Neon Rally</p><p>Postage: UK only</p>");
 expectTier(await evaluate(5,[{title,sellerDescriptionEvidence}]),"EXCLUDED");
});

test("disc sets, comparisons, accessory counts and separate offers do not establish a game bundle",async()=>{
 const title="Moonlit Circuit Dreamcast PAL CIB black label";
 const descriptions=[
  "Includes two games manuals.","Includes 2 games cases.","Contains both game discs.",
  "Includes Moonlit Circuit and Moonlit Circuit.","Includes Moonlit Circuit and Silent Hill 2.",
  "Contains Neon Rally and Neon Rally 2.","Includes Moonlit Circuit and Neon Rally?",
  "Includes Moonlit Circuit and Neon Rally demo.","Includes Moonlit Circuit and Neon Rally manual.",
  "Includes Moonlit Circuit and Neon Rally. Sold separately.","See my other listings. Games: Moonlit Circuit, Neon Rally.",
  "Plays like Moonlit Circuit and Neon Rally.","Games: Moonlit Circuit or Neon Rally."
 ];
 const rows=await evaluate(5,descriptions.map(sellerDescriptionEvidence=>({title,sellerDescriptionEvidence})));
 for(const row of rows)assert.equal(row.classification.isBundle,false,row.sellerDescriptionEvidence);
 expectTier(rows.slice(0,3),"LIKELY_MATCH");
 expectTier(await evaluate(5,[{title,description:"Includes two games, manuals and cases."}]),"EXCLUDED");
 const pairs=await evaluate(8,["3 game discs","3 official soundtrack","3 sold separately","3 bonus demo discs","3?"].map(end=>({title:"Neon Rally 2 + "+end+" Dreamcast PAL CIB black label"})));
 assert.ok(pairs.every(row=>!row.classification.isBundle));
});

test("one catalogue release or repeated alias in an inventory stays one game",async()=>{
 const {hasPrivateGameSet}=await import("../backend/private-game-sets.js");
 const resolver=createCatalogueIdentityResolver([
  {...games[5],aliases:["Moonlit Racer"]},games[6],
  {...games[7],aliases:["Moonlit Circuit and Neon Rally"]}
 ]);
 const target={platform:"Dreamcast",catalogueId:games[5].id,game:games[5].title};
 const check=text=>hasPrivateGameSet({title:games[5].title,classification:{},description:text},target,resolver);
 assert.equal(check("Includes Moonlit Circuit and Neon Rally."),false);
 assert.equal(check("Includes Moonlit Circuit and Moonlit Racer."),false);
 assert.equal(check("Games: Moonlit Racer, Neon Rally."),true);
});

test("a separately named demo beside a boxed game requires review without hiding other exclusions",async()=>{
 const title="Silent Hill 2 PS2 UK PAL First Print CIB";
 const statement="Includes Silent Hill 2 and Silent Hill 3 demo.";
 const rows=await evaluate(1,[{title,sellerDescriptionEvidence:statement},{title,description:statement}]);
 expectTier(rows,"NEEDS_REVIEW");
 for(const row of rows){
  assert.equal(row.classification.isBundle,false);
  assert.equal(row.classification.isPromo,false);
  assert.ok(row.classification.conflicts.some(reason=>reason.includes("named demo")));
 }
 const excluded=[
  {title,sellerDescriptionEvidence:"Includes Silent Hill 2 and Silent Hill 3."},
  {title,sellerDescriptionEvidence:"Includes Silent Hill 2 and Silent Hill 3 demo only."},
  {title:title+" demo only",sellerDescriptionEvidence:statement},
  {title,description:"Promo copy.",sellerDescriptionEvidence:statement},
  {title,description:"Missing disc 1.",sellerDescriptionEvidence:statement},
  {title,description:"Contains both games.",sellerDescriptionEvidence:statement}
 ];
 expectTier(await evaluate(1,excluded),"EXCLUDED");
 expectTier(await evaluate(1,[{title,sellerDescriptionEvidence:statement}],{},false),"EXCLUDED");
});

test("a series collection with a spaced sequel list is not a single copy",async()=>{
 const offer=title=>({title:title+" PAL CIB"});
 const inventory=["Neon Rally Collection Dreamcast - Neon Rally 2 3 4",
  "Neon Rally Trilogy: Neon Rally 2, 3, 4",
  "Dreamcast Neon Rally 2 3 4 Collection"].map(offer);
 for(const englishRequired of [false,true]){
  const rows=await evaluate(8,inventory,{englishRequired});
  expectTier(rows,"EXCLUDED");
  assert.ok(rows.every(r=>r.classification.isBundle));
 }
 expectTier(await evaluate(8,inventory,{excludeBundles:false}),"NEEDS_REVIEW");
 const singles=["from my collection","collection 2 3 4","2 3 4","3 4 disc set collection",
  "3 4 collection sold separately","3 4 collection choose one","3 4 collection?","3 4 from my personal collection",
  "3 3 collection","3 4 collection of manuals","3 4 collection of bonus discs","5 6 collection","3 4/10 collection"];
 for(const suffix of singles){
  const [r]=await evaluate(8,[offer("Neon Rally 2 "+suffix+" Dreamcast")]);
  assert.equal(r.classification.isBundle,false,suffix);
 }
});

test("edition alone can be singled out for review without upgrading or hiding other blockers",async()=>{
 const [single,extra,missing,conflict]=await evaluate(4,["UK PAL CIB","UK PAL","CIB",{title:"Shenmue Dreamcast UK PAL CIB",itemSpecifics:{edition:["Original release","Reissue"]}}]);
 assert.equal(single.presentation.tier,"NEEDS_REVIEW");
 assert.equal(single.presentation.editionOnlyReview,true);
 assert.equal(conflict.presentation.tier,"NEEDS_REVIEW");
 for(const row of [extra,missing,conflict,...await evaluate(4,["UK PAL CIB"],{editionPreference:"original"})]){
  assert.ok(!row.presentation.editionOnlyReview);
 }
});

test("explicit seller reissue labels resolve broad hunts while components and disputes stay out",async()=>{
 const title="Shenmue Dreamcast UK PAL CIB";
 const field=value=>({title,itemSpecifics:{edition:[value]}});
 const detail=sellerDescriptionEvidence=>({title,sellerDescriptionEvidence});
 const clear=[field("Budget Edition"),field("Re-release Edition"),detail("This copy is the reissue edition.")];
 const rows=await evaluate(4,clear);
 expectTier(rows,"LIKELY_MATCH");
 assert.deepEqual(rows.map(r=>r.copyEvidence.editionSource),["ITEM_SPECIFIC","ITEM_SPECIFIC","DETAIL"]);
 expectTier(await evaluate(4,clear,{editionPreference:"original"}),"EXCLUDED");
 const uncertain=[field("Standard Edition"),{...field("Budget Edition"),sellerDescriptionEvidence:"Not the budget edition."},field("Budget Edition?"),detail("Budget edition manual."),
  detail("Not a reissue edition."),detail("The budget edition is also available."),
  {...field("Reissue Edition"),title:title+" Original release"}, {...field("Budget Edition"),title:"Shenmue Dreamcast UK PAL"}];
 for(const r of await evaluate(4,uncertain))assert.notEqual(r.presentation.tier,"LIKELY_MATCH");
});

test("only a single unresolved private requirement can use corroborating photo evidence",async()=>{
 const gaps=async(i,claims,options)=> (await evaluate(i,claims,options)).map(r=>r.presentation.photoGap||"-");
 assert.deepEqual(await gaps(4,["original release complete","PAL original release all discs and case","PAL complete","PAL original release boxed","complete","PAL all discs and case"]),["pal","manual","-","-","-","-"]);
 assert.deepEqual(await gaps(1,["PAL complete","PAL complete stock photo","PAL no manual","PAL complete replacement cover"]),["platinum","-","-","-"]);
 assert.deepEqual(await gaps(4,["PAL all discs and case","PAL all discs and case except manual","PAL disc and case","complete","PAL maybe all discs and case","PAL all discs and case?"],{editionPreference:"any"}),["manual","-","-","pal","-","-"]);
 for(const options of [{englishRequired:true},{releasePreference:"uk-only"},{maxDeliveredGbp:50}])
  assert.deepEqual(await gaps(1,["PAL complete","original release complete"],options),["-","-"]);
});

test("unnumbered originals paired with a catalogued sequel are sets, while disc and case counts stay single",async()=>{
 const listing=title=>({title:"Neon Rally "+title+" Dreamcast PAL CIB"});
 const pairs=["1 and 2","1 & II","1+2","I and II"].map(listing);
 expectTier(await evaluate(6,pairs,{editionPreference:"any"}),"EXCLUDED");
 const controls=["1/2","1 and 2 discs","1 and 2 cases","1 and 2 bonus discs","1 and 2 days","1 and 2 sold separately","1 and 2 demo","1 and 2?","1 and 4","4 discs 2 cases"].map(listing);
 const singles=await evaluate(6,controls,{editionPreference:"any"});
 assert.ok(singles.every(r=>!r.classification.isBundle));
 assert.equal(singles.at(-1).presentation.tier,"LIKELY_MATCH");
 const [allowed]=await evaluate(6,[pairs[0]],{editionPreference:"any",excludeBundles:false});
 assert.equal(allowed.classification.isBundle,true);
 assert.notEqual(allowed.presentation.tier,"LIKELY_MATCH");
});

test("platform prefixes and a later w/manual do not hide two games",async()=>{
 const opts={editionPreference:"any"};
 const pair=title=>({title:title+" PAL CIB"});
 expectTier(await evaluate(6,["Sega Dreamcast - Neon Rally 1 and 2","Dreamcast Neon Rally 1 & II","Neon Rally 1+2 Dreamcast w/manual"].map(pair),opts),"EXCLUDED");
 const singles=await evaluate(6,["Sega Dreamcast - Neon Rally 4 discs 2 cases","Dreamcast Neon Rally disc 1 & 2","Dreamcast Neon Rally 1/2","Dreamcast Neon Rally 1 & 2 demo discs","Dreamcast Neon Rally 1 and 2 cases"].map(pair),opts);
 assert.ok(singles.every(r=>!r.classification.isBundle));
});

test("all game discs, packaging and instructions can be affirmative evidence without CIB shorthand",async()=>{
 const opts={editionPreference:"any"};
 const title="Shenmue Dreamcast PAL";
 const lists=["Includes all four discs, both cases and the manual","All discs and manual in original case","All discs + original box + instruction book","Includes game, box and manual","Game, case and instruction booklet"];
 for(const field of ["title","description","sellerDescriptionEvidence"]){
  const rows=lists.map(s=>({title,[field]:field==="title"?title+" "+s:s}));
  expectTier(await evaluate(4,rows,opts),"LIKELY_MATCH");
 }
 for(const row of await evaluate(4,["bonus disc, case and manual","case and manual","manual, case and game guide","game, case and manual sold separately","game, case and manual holder","all discs, both cases and manual missing","all discs and manual in case?","game, case and manual not included","game, case and photocopied manual","game, case and manual for display only","game, case and manual or disc only","game, case and manual wanted","game, case and manual pictures"].map(t=>"PAL "+t),opts))
  assert.notEqual(row.presentation.tier,"LIKELY_MATCH",row.title);
});

test("contradictions in any source block complete claims without assuming missing contents from damage",async()=>{
 const opts={editionPreference:"any"};
 const title="Shenmue Dreamcast PAL CIB";
 const negatives=["minus manual","except the booklet","manual sold separately","manual not present","replacement manual","photocopied manual","manual is a reproduction","2 of 4 discs","disc 2 not present","game discs only","missing bonus disc","disc 2 missing","disc 1 of 4 only"];
 for(const field of ["title","description","sellerDescriptionEvidence"]){
  const rows=await evaluate(4,negatives.map(s=>({title,[field]:field==="title"?title+" "+s:s})),opts);
  for(const row of rows)assert.notEqual(row.presentation.tier,"LIKELY_MATCH",field+" "+row[field]);
 }
 for(const row of await evaluate(4,["complete your set","complete the set","complete set of discs","complete set of cases","complete manual","complete walkthrough"].map(t=>"PAL "+t),opts))assert.notEqual(row.presentation.tier,"LIKELY_MATCH",row.title);
 expectTier(await evaluate(4,["CIB 4 of 4 discs","CIB manual has no tears","CIB all discs present","complete with case and manual","CIB no discs missing"].map(t=>"PAL "+t),opts),"LIKELY_MATCH");
});

test("private CIB rejects explicit component offers while keeping counts and qualified claims distinct",async()=>{
 const opts={editionPreference:"any"};
 const parts=["CD 2 only","Disc 1 & 2 only + manual","Passport disc and manuals only","Disks 2 and 3 only"];
 for(const r of await evaluate(4,parts,opts)){
  assert.equal(r.presentation.tier,"EXCLUDED",r.title);
  assert.equal(r.classification.completeness,"incomplete");
  assert.ok(!r.classification.missingGameDisc);
 }
 const controls=["PAL disc 1 & 2","PAL CD 2 only has light marks","PAL not CD 2 only","PAL disc 1 & 2 only tested","PAL postage UK only","PAL CIB CD 2 only?","PAL CD 2 only + case"];
 for(const r of await evaluate(4,controls,opts))assert.notEqual(r.presentation.tier,"EXCLUDED",r.title);
 const [sequel]=await evaluate(5,["PAL Passport disc and manuals only"],opts);
 assert.notEqual(sequel.presentation.tier,"EXCLUDED");
 const [loose]=await evaluate(4,["PAL CD 2 only"],{...opts,completeness:"any"});
 assert.notEqual(loose.classification.completeness,"incomplete");
});

test("plural manual inventories need an explicit package and a Japanese title cannot get a PAL shortcut",async()=>{
 const opts={editionPreference:"any"};
 expectTier(await evaluate(4,["PAL all discs & manuals with box","PAL all discs, both cases and manuals"],opts),"LIKELY_MATCH");
 for(const r of await evaluate(4,["PAL all discs & manuals","PAL all discs & manuals with box art","PAL all discs & manuals with box missing","PAL all discs & manuals with box?","PAL bonus discs & manuals with box"],opts))
  assert.notEqual(r.presentation.tier,"LIKELY_MATCH",r.title);
 const [foreign,unknown]=await evaluate(4,["Japan sealed","sealed"],opts);
 assert.ok(!foreign.presentation.photoGap);
 assert.equal(unknown.presentation.photoGap,"pal");
});
