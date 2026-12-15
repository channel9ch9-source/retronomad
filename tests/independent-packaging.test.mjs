import test from "node:test";
import assert from "node:assert/strict";
import {researchIndex} from "../scripts/offline/independent-packaging.mjs";

const game={id:"ps1:wd-q1",title:"Moonlit Circuit II",platform:"PS1",aliases:["Night Drive"]};
const ean="0711719610021";
const row=(i,changes={})=>({title:game.title,alt_title:"",ean,no_ean:"",countries:"UK",languages:"English",
 serial:"SLES-12345",disc_serial:"",slug:"row-"+i,release_type:"Original",
 url:"https://www.psxpaldb.com/variants/moonlit-circuit/row-"+i+"/",...changes});
const build=(rows,games=[game])=>researchIndex(rows,{games},games);

test("independent packaging research keeps attribution and never implies a verified copy",()=>{
 const {lookup,counts}=build([row(1)]);
 assert.deepEqual(counts,{rows:1,agreed:1,barcodes:1,games:1,approved:0});
 const result=lookup(ean);
 assert.deepEqual(lookup(ean.slice(1)),result);
 assert.equal(result.status,"RESEARCH_ONLY_NOT_APPROVED");
 assert.equal(result.canPromote,false);
 assert.ok(result.source.licence.includes("creativecommons.org"));
 assert.deepEqual(result.candidate,{catalogueId:game.id,title:game.title,platform:"PS1",scope:"PACKAGING",
  sourceEdition:"Original",sourceRecord:1,sourceUrl:row(1).url});
 assert.deepEqual(lookup("4012927021163"),{status:"NO_SOURCE_RECORD"});
 for(const bad of [null,Number(ean),ean+"0","0711719610022","SLES-12345"])assert.throws(()=>lookup(bad));
});

test("independent lookup withholds shared codes, alias-only joins and conflicting game identities",()=>{
 const other={...game,id:"ps1:wd-q2",title:"Moonlit Circuit 2",aliases:[]};
 for(const review of [
  build([row(1),row(2,{title:"Unknown"})]),
  build([row(1,{title:"Night Drive"})]),
  build([row(1,{alt_title:"Other title"})]),
  build([row(1)],[game,other]),
  build([row(1,{slug:"variant_pending"})]),
  build([row(1,{no_ean:"true"})]),
  build([row(1)],[{...game,platform:"PS2"}])
 ])assert.deepEqual(review.lookup(ean),{status:"WITHHELD"});
 for(const code of ["0711719698821","0711719742920"]){
  assert.deepEqual(build([row(1,{ean:code})]).lookup(code),{status:"WITHHELD"});
 }
});
