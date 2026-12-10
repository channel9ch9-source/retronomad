import test from "node:test";
import assert from "node:assert/strict";
import {parseDiscDat,stageDiscMetadata,titleHint,verifyPinnedDat} from "../scripts/cross-platform-disc-staging.mjs";
const header='clrmamepro (\n\tname "Fiction"\n)\n\n';
const game=(name,region,serial)=>'game (\n\tname "'+name+'"\n'+(region?'\tregion "'+region+'"\n':'')+(serial?'\tserial "'+serial+'"\n':'')+'\trom ( name "fiction.bin" size 10 crc DEADBEEF )\n)\n';
const catalogue={games:[{id:"ps2:fiction",title:"Fiction",platform:"PS2",aliases:[]},{id:"ps2:other",title:"Other",platform:"PS2",aliases:["Ambiguous"]},{id:"ps2:third",title:"Third",platform:"PS2",aliases:["Ambiguous"]},{id:"dreamcast:fiction",title:"Fiction",platform:"Dreamcast",aliases:[]}]};
test("DAT parser ignores ROM fields and retains missing values",()=>{
 const rows=parseDiscDat(header+game("Fiction (Europe) (Disc 2)","Europe","SLES-00001")+game("Other (USA)","",""));
 assert.equal(rows.length,2);assert.equal(rows[0].serial,"SLES-00001");assert.equal(rows[1].serial,null);assert.equal(rows[1].region,null);assert.ok(!JSON.stringify(rows).includes("DEADBEEF"));
});
test("invalid boundaries, fields and pins fail closed",()=>{
 assert.throws(()=>parseDiscDat(header+game("Fiction","Europe","SLES-00001")+"invalid"),/header/);
 assert.throws(()=>parseDiscDat(header+game("Fiction","Europe","SLES-00001").replace('\trom','\tserial "OTHER"\n\trom')),/field/);
 assert.throws(()=>verifyPinnedDat("PS2",Buffer.from("bad")),/blob mismatch/);
});
test("title hint strips regional suffix but retains edition and disc suffix as context",()=>{
 assert.deepEqual(titleHint("Fiction (Special) (Europe, Australia) (Disc 2)"),{baseTitle:"Fiction (Special)",recognizedTag:true,suffix:"(Europe, Australia) (Disc 2)"});
 assert.equal(titleHint("Fiction 2").baseTitle,"Fiction 2");
});
test("candidate staging is platform-specific and never asserts printed language, edition or disc count",()=>{
 const rows=parseDiscDat(header+game("Fiction (Europe) (Disc 2)","Europe","SLES-00001")+game("Fiction (Europe) (Demo)","Europe","SLES-00001")+game("Ambiguous (Japan)","Japan","SLES-00002")+game("Other (USA)","USA","SLES-00001"));
 const {staged,report}=stageDiscMetadata("PS2",rows,catalogue);
 assert.deepEqual(staged[0].candidateIds,["ps2:fiction"]);assert.equal(staged[1].nonRetailHint,true);
 assert.equal(staged[2].joinStatus,"ambiguous");assert.equal(report.serialsAcrossTitleHints,1);
 assert.equal(report.serialsAcrossCatalogueCandidates,2);
 assert.equal(report.counts.europeanOrAustralianMarketRows,2);
 assert.ok(staged.every(x=>!x.canPromote&&x.packagingLanguages===null&&x.manualLanguages===null&&x.gameLanguages===null&&x.edition===null&&x.expectedGameDiscs===null));
});
test("malformed source serial is withheld rather than normalized into a different code",()=>{
 const {staged,report}=stageDiscMetadata("Dreamcast",parseDiscDat(header+game("Fiction (Europe)","Europe","BAD#")),catalogue);
 assert.equal(staged[0].sourceSerial,null);assert.equal(report.counts.invalidSerial,1);
});
