import test from "node:test";
import assert from "node:assert/strict";
import { isValidEan13,readPinnedDataset,stagePsxPal } from "../scripts/psxpal-staging-core.mjs";
const row=(o={})=>({slug:"fiction",title:"Fiction Game",alt_title:"",ean:"0711719694328",no_ean:"",serial:"SLES-00001",disc_serial:"",languages:"English",countries:"UK",number_of_disks:"3",release_type:"Original",...o});
const catalogue={games:[{id:"ps1:fiction",platform:"PS1",title:"Fiction Game",aliases:["Other Name"]},{id:"ps1:other",platform:"PS1",title:"Other Game",aliases:[]},{id:"ps2:fiction",platform:"PS2",title:"Fiction Game",aliases:[]}]};
test("EAN is validated as text, including leading zero",()=>{assert.equal(isValidEan13("0711719694328"),true);assert.equal(isValidEan13("0711719694329"),false);assert.equal(isValidEan13("711719694328"),false)});
test("checksum rejects unknown bytes",async()=>{await assert.rejects(readPinnedDataset(Buffer.from("bad")),/checksum/)});
test("staging joins PS1 only and never promotes language or disc count",()=>{
 const {staged,report}=stagePsxPal([row()],catalogue);const r=staged[0];
 assert.deepEqual(r.candidateIds,["ps1:fiction"]);assert.equal(r.packagingLanguages,null);assert.equal(r.manualLanguages,null);assert.equal(r.gameLanguages,null);assert.equal(r.expectedGameDiscs,null);assert.equal(r.identifiers.explicitDiscSerial,null);assert.equal(r.canPromote,false);assert.equal(report.approvedRows,0);
});
test("alias conflicts fail closed and unmatched rows are not assigned",()=>{
 const {staged,report}=stagePsxPal([row({alt_title:"Other Game"}),row({title:"Missing"}),row({title:"Other Name"})],catalogue);
 assert.equal(staged[0].joinStatus,"ambiguous");assert.equal(staged[1].joinStatus,"unmatched");assert.deepEqual(staged[2].candidateIds,["ps1:fiction"]);assert.equal(report.counts.unique,1);
});
test("shared identifiers include unmatched and pending rows; duplicate slug is not identity",()=>{
 const {staged,report}=stagePsxPal([row({slug:"x_pending"}),row({slug:"x_pending",title:"Missing",countries:"France"})],catalogue);
 assert.equal(report.identifiers.ean.shared,1);assert.equal(report.identifiers.ean.sharedCountrySets,1);assert.equal(report.identifiers.caseSerial.sharedCrossTitle,1);assert.equal(staged[0].identifiers.barcodeShared,true);assert.equal(staged[1].pending,true);assert.notEqual(staged[0].rowNumber,staged[1].rowNumber);
});
test("bad and contradictory EAN are not usable candidate values",()=>{
 const {staged,report}=stagePsxPal([row({ean:"0711719694329"}),row({no_ean:"true"}),row({ean:"",no_ean:"true"})],catalogue);
 assert.ok(staged.every(x=>x.identifiers.barcode===null));assert.equal(report.counts.invalidEAN,1);assert.equal(report.counts.contradictoryEAN,1);
});
