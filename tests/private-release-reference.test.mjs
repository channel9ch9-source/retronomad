import test from "node:test";
import assert from "node:assert/strict";
import {createReleaseReferenceIndex} from "../backend/release-reference-index.js";
import {collectPrivateCopyEvidence} from "../backend/private-copy-evidence.js";
import {collectScopedReferenceIdentifiers,comparePrivateReleaseReference} from "../backend/private-release-reference.js";
import {searchEbayCandidates,normalizeEbayItem} from "../backend/ebay-browse-provider.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
const game={id:"ps1:fictional",title:"Moonlit Circuit",platform:"PS1",coverage:"BASE_ONLY"};
const target={game:game.title,platform:game.platform,catalogueId:game.id,releasePreference:"pal-compatible",editionPreference:"any",completeness:"cib",condition:"any",englishRequired:true,excludeBundles:true,excludePromo:true};
const source={id:"fixture",kind:"ORIGINAL_PHYSICAL_INSPECTION",rights:"APPROVED_FOR_REFERENCE_FACTS",citation:"Fictional synthetic reference only.",reviewedBy:"Fixture",reviewedAt:"2026-12-10"};
const id=(kind,value,scope)=>({kind,value,scope,sourceIds:[source.id]});
const serial=id("DISC_SERIAL","SCES-99991","DISC"),barcodeA=id("GTIN","0000000000017","PACKAGING"),barcodeB=id("GTIN","0000000000024","PACKAGING"),unknown="0000000000031";
const attr=(value,scope)=>({value,scope,sourceIds:[source.id]});
const variant=(key,barcode,lang)=>({id:key,catalogueId:game.id,title:game.title,platform:game.platform,edition:"original",market:"PAL",identifiers:[barcode,serial],attributes:{packaging:attr([lang],"PRINTED_MATERIALS"),manual:attr([lang],"PRINTED_MATERIALS"),requiredGameDiscs:attr(3,"ORIGINAL_DISC_SET")}});
const build=(variants=[variant("en",barcodeA,"en"),variant("de",barcodeB,"de")])=>createReleaseReferenceIndex({schemaVersion:1,sources:[source],variants},{resolveGame:t=>t.catalogueId===game.id?game:null});
function row(title,ean=[],discSerial=[]){
 const r={title,source:"ebay",itemSpecifics:{ean},referenceSpecifics:{discSerial}};
 return {...r,copyEvidence:collectPrivateCopyEvidence(r)};
}
test("only explicitly scoped structured identifiers are accepted, normalized and deduplicated",()=>{
 const a=collectScopedReferenceIdentifiers({title:"SCES-99991 0000000000017",itemSpecifics:{mpn:["SCES-99991"],ean:[barcodeA.value],upc:["00000000000017"]}});
 assert.equal(a.identifiers.length,1);assert.equal(a.identifiers[0].scope,"PACKAGING");
 const b=normalizeEbayItem({itemId:"v1|123456789012|0",itemWebUrl:"https://www.ebay.co.uk/itm/123456789012",title:"Moonlit Circuit PS1",localizedAspects:[{name:"Disc Serial Number",value:"SCES-99991"}]});
 assert.deepEqual(b.referenceSpecifics.discSerial,["SCES-99991"]);
 assert.equal(b.itemSpecifics["disc serial number"],undefined);
});
test("unique barcode yields only reference attributes, never confirms copy or actual discs",()=>{
 const r=comparePrivateReleaseReference(target,row("English cover",[barcodeA.value]),build());
 assert.equal(r.status,"PACKAGING_REFERENCE");assert.deepEqual(r.attributes.packaging.value,["en"]);assert.equal(r.attributes.requiredGameDiscs.value,3);assert.equal(r.copyVerified,false);assert.deepEqual(r.discrepancies,[]);
});
test("unknown or invalid additional identifiers suppress attributes; incompatible known IDs conflict",()=>{
 for(const values of [[barcodeA.value,unknown],[barcodeA.value,"bad"]]){
  const r=comparePrivateReleaseReference(target,row("English cover",values),build());assert.equal(r.status,"INCOMPLETE_REFERENCE_EVIDENCE");assert.deepEqual(r.attributes,{});
 }
 assert.equal(comparePrivateReleaseReference(target,row("English cover",[barcodeA.value,barcodeB.value]),build()).status,"IDENTIFIER_CONFLICT");
});
test("disc-only observations cannot supply printed-language reference",()=>{
 const r=comparePrivateReleaseReference(target,row("English cover",[],[serial.value]),build([variant("de",barcodeB,"de")]));
 assert.equal(r.status,"DISC_REFERENCE_ONLY");assert.equal(r.attributes.packaging,undefined);assert.deepEqual(r.discrepancies,[]);
});
test("reference discrepancy is advisory, no promotion of unknown claims or monitor changes",async()=>{
 const index=build(),identityResolver=createCatalogueIdentityResolver([game]);
 const rows=[row("Moonlit Circuit PS1 PAL CIB English cover",[barcodeA.value]),row("Moonlit Circuit PS1 PAL CIB English cover",[barcodeB.value]),row("Moonlit Circuit PS1 PAL CIB",[barcodeA.value])];
 const client={search:async()=>({rows,total:rows.length})};
 const result=await searchEbayCandidates(target,{client,identityResolver,privateEvidence:true,releaseReferenceIndex:index});
 const find=i=>result.rows.find(r=>r.title===rows[i].title&&r.itemSpecifics.ean[0]===rows[i].itemSpecifics.ean[0]);
 assert.equal(find(0).presentation.tier,"LIKELY_MATCH");
 assert.equal(find(1).presentation.tier,"NEEDS_REVIEW");assert.equal(find(1).releaseReference.discrepancies[0].attribute,"packaging");
 assert.equal(find(2).presentation.tier,"NEEDS_REVIEW");assert.equal(find(2).classification.englishFriendly,null);
 assert.ok(result.rows.every(r=>r.match.state!=="MATCH"&&r.releaseReference.copyVerified===false));
 const defaultPath=await searchEbayCandidates(target,{client,identityResolver,privateEvidence:true});
 assert.ok(defaultPath.rows.every(r=>r.releaseReference===undefined));
 const legacy=await searchEbayCandidates(target,{client,identityResolver,releaseReferenceIndex:index});
 assert.ok(legacy.rows.every(r=>r.releaseReference===undefined));
});
