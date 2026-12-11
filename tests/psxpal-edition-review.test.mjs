import test from "node:test";
import assert from "node:assert/strict";
import {reviewPsxPalEditions,punctuationKey} from "../scripts/psxpal-edition-review.mjs";
const a={id:"ps1:a",platform:"PS1",title:"Moonlit Circuit",aliases:[]};
const b={id:"ps1:b",platform:"PS1",title:"Sun Garden",aliases:[]};
function row(i,patch={}){
 return {slug:"variant-"+i,url:"https://www.psxpaldb.com/variants/moonlit-circuit/variant-"+i+"/",serial:"SCES-00001",disk_suffix:"",disc_serial:"",title:"Moonlit Circuit",alt_title:"",release_type:"Original",case_type:"",hologram:"",ean:"0711719610021",no_ean:"",number_of_disks:"2",disk_design:"",publishers:"",developers:"",languages:"English",countries:"UK",case_stickers:"",loose_paperwork:"",tags:"",...patch};
}
function ean(n){const s="123456789"+String(n).padStart(3,"0");return s+String((10-[...s].reduce((a,d,i)=>a+Number(d)*(i%2?3:1),0)%10)%10);}
test("punctuation preserves sequel numbers, Unicode and word boundaries",()=>{
 assert.equal(punctuationKey("Moonlit-Circuit"),punctuationKey("Moonlit Circuit"));
 assert.notEqual(punctuationKey("Moonlit Circuit II"),punctuationKey("Moonlit Circuit 2"));
 assert.notEqual(punctuationKey("東京"),punctuationKey("大阪"));
 assert.notEqual(punctuationKey("MoonlitCircuit"),punctuationKey("Moonlit Circuit"));
});
test("additional exact named editions and punctuation joins remain unapproved, with conflicts excluded",()=>{
 const rows=[row(1,{ean:ean(1)}),row(2,{ean:ean(2),release_type:"EA Classics"}),row(3,{ean:ean(3),title:"Moonlit-Circuit"}),row(4,{ean:ean(4),release_type:"Rental"}),row(5,{ean:ean(5),release_type:"Double"}),row(6,{ean:ean(6),title:"Moonlit-Circuit",alt_title:"Sun Garden"}),row(7,{ean:ean(7),release_type:"Pocket Price"}),row(8,{ean:ean(7),title:"Unknown"})];
 const result=reviewPsxPalEditions(rows,{games:[a,b]},[a,b]);
 assert.equal(result.counts.baseline,1);
 assert.equal(result.counts.baselinePreserved,1);
 assert.equal(result.counts.additional,2);
 assert.deepEqual(result.additional.map(r=>r.sourceRecord),[2,3]);
 assert.deepEqual(result.additional.map(r=>r.reason),["EDITION_ONLY","PUNCTUATION_ONLY"]);
 assert.ok(result.additional.every(r=>r.canPromote===false&&Object.keys(r.attributes).length===0));
 assert.equal(result.counts.approvedRows,0);
});
