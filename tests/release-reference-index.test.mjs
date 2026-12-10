import test from "node:test";
import assert from "node:assert/strict";
import {createReleaseReferenceIndex} from "../backend/release-reference-index.js";
import {auditLegacyReleaseEvidence} from "../backend/release-reference-audit.js";
import {RELEASE_EVIDENCE} from "../shared/release-evidence-data.js";
import {readFile} from "node:fs/promises";
const game={id:"ps1:fictional",title:"Moonlit Circuit",platform:"PS1"};
const other={id:"ps1:other",title:"Other Fictional Game",platform:"PS1"};
const resolveGame=t=>[game,other].find(g=>g.id===t.catalogueId&&g.title===t.game&&g.platform===t.platform);
const source={id:"fixture-source",kind:"ORIGINAL_PHYSICAL_INSPECTION",rights:"APPROVED_FOR_REFERENCE_FACTS",citation:"Fictional synthetic reference; not a real game.",reviewedBy:"Synthetic fixture",reviewedAt:"2026-12-10"};
const identifier=(kind,value,scope)=>({kind,value,scope,sourceIds:[source.id]});
const serial=identifier("DISC_SERIAL","SCES-99991","DISC");
const gtinA=identifier("GTIN","0000000000017","PACKAGING");
const gtinB=identifier("GTIN","0000000000024","PACKAGING");
const gtinC=identifier("GTIN","0000000000031","PACKAGING");
const attr=(value,scope)=>({value,scope,sourceIds:[source.id]});
const variant=(id,barcode,language,g=game)=>({id,catalogueId:g.id,title:g.title,platform:g.platform,edition:"original",market:"PAL",identifiers:[barcode,serial],attributes:{packaging:attr([language],"PRINTED_MATERIALS"),manual:attr([language],"PRINTED_MATERIALS"),gameLanguage:attr(["en"],"GAME_SOFTWARE"),requiredGameDiscs:attr(3,"ORIGINAL_DISC_SET")}});
const doc={schemaVersion:1,sources:[source],variants:[variant("en",gtinA,"en"),variant("de",gtinB,"de")]};
const build=d=>createReleaseReferenceIndex(d,{resolveGame});
const lookup=(index,identifiers)=>index.lookup({catalogueId:game.id,platform:game.platform,identifiers});
test("empty reviewed production reference dataset makes no unverified claims",async()=>{
 const d=JSON.parse(await readFile(new URL("../catalogue/physical-release-references.json",import.meta.url),"utf8"));
 const i=build(d);assert.equal(i.size,0);assert.equal(lookup(i,[gtinA]).status,"UNKNOWN");
});
test("legacy table audit never converts release markets into explicit material language",()=>{
 const a=auditLegacyReleaseEvidence(RELEASE_EVIDENCE);
 assert.ok(a.total>200);assert.ok(a.conflictingMarketGroups>0);
 assert.equal(a.packagingLanguageExplicit,0);assert.equal(a.manualLanguageExplicit,0);
});
test("shared disc serial remains ambiguous; unique disc alone cannot establish cover/manual",()=>{
 assert.deepEqual(lookup(build(doc),[serial]),{status:"AMBIGUOUS",variantIds:["de","en"],attributes:{}});
 const r=lookup(build({...doc,variants:[doc.variants[0]]}),[serial]);
 assert.equal(r.status,"DISC_REFERENCE_ONLY");assert.equal(r.attributes.packaging,undefined);assert.equal(r.attributes.manual,undefined);
 assert.equal(r.attributes.requiredGameDiscs.value,3);assert.equal(r.attributes.requiredGameDiscs.basis,"REFERENCE_VARIANT_ONLY");
});
test("packaging-specific validated barcode identifies reference language, not physical contents",()=>{
 const i=build(doc),r=lookup(i,[gtinA,serial]);assert.equal(r.status,"PACKAGING_REFERENCE");
 assert.deepEqual(r.attributes.packaging.value,["en"]);assert.deepEqual(r.attributes.manual.value,["en"]);
 assert.deepEqual(r.attributes.packaging.sourceIds,[source.id]);
 assert.equal(r.attributes.packaging.basis,"REFERENCE_VARIANT_ONLY");
 assert.deepEqual(lookup(i,[gtinB]).attributes.packaging.value,["de"]);
 assert.deepEqual(lookup(i,[{...gtinA,value:"00000000000017"}]).variantIds,["en"]);
});
test("contradictory identifiers and cross-game identity fail closed",()=>{
 assert.equal(lookup(build(doc),[gtinA,gtinB]).status,"IDENTIFIER_CONFLICT");
 assert.equal(lookup(build({...doc,variants:[...doc.variants,variant("other",gtinC,"en",other)]}),[gtinC]).status,"IDENTITY_CONFLICT");
});
test("bad provenance, unreviewed rights, invalid barcode, scope, identity and language cannot enter index",()=>{
 const bad=[
 {...doc,sources:[{...source,rights:"PENDING"}]},
 {...doc,variants:[{...doc.variants[0],catalogueId:"ps1:wrong"}]},
 {...doc,variants:[{...doc.variants[0],identifiers:[{...gtinA,value:"0000000000018"}]}]},
 {...doc,variants:[{...doc.variants[0],identifiers:[{...serial,scope:"PACKAGING"}]}]},
 {...doc,variants:[{...doc.variants[0],attributes:{packaging:attr(["English"],"PRINTED_MATERIALS")}}]},
 {...doc,variants:[{...doc.variants[0],attributes:{manual:attr(["en"],"GAME_SOFTWARE")}}]},
 {...doc,variants:[{...doc.variants[0],attributes:{packaging:{...attr(["en"],"PRINTED_MATERIALS"),sourceIds:["missing"]}}}]}
 ];
 for(const d of bad)assert.throws(()=>build(d),/invalid_release_reference/);
});

test("a packaging barcode shared across catalogue games does not establish printed language",()=>{
 const shared=variant("other-shared",gtinA,"en",other);
 const r=lookup(build({...doc,variants:[...doc.variants,shared]}),[gtinA]);
 assert.equal(r.status,"DISC_REFERENCE_ONLY");assert.equal(r.attributes.packaging,undefined);assert.equal(r.attributes.manual,undefined);
});
