import test from "node:test";
import assert from "node:assert/strict";
import {reconcilePsxPal} from "../scripts/psxpal-join-reconciliation.mjs";
const a={id:"ps1:a",platform:"PS1",title:"Moonlit Circuit",aliases:[]};
const b={id:"ps1:b",platform:"PS1",title:"Sun Garden",aliases:[]};
function row(i,patch={}){
 return {slug:"variant-"+i,url:"https://www.psxpaldb.com/variants/moonlit-circuit/variant-"+i+"/",serial:"SCES-00001",disk_suffix:"",disc_serial:"",title:"Moonlit Circuit",alt_title:"",release_type:"Original",case_type:"",hologram:"",ean:"0711719610021",no_ean:"",number_of_disks:"2",disk_design:"",publishers:"",developers:"",languages:"English",countries:"UK",case_stickers:"",loose_paperwork:"",tags:"",...patch};
}
test("reconciliation does not turn method agreement into approved evidence",()=>{
 const rows=[row(1),row(2,{title:"Moonlit-Circuit",ean:"0711719657422"}),row(3,{title:"Unknown",ean:"0711719657422"})];
 const result=reconcilePsxPal(rows,{games:[a,b]},[a,b]);
 assert.equal(result.counts.agreedCandidates,1);
 assert.equal(result.counts.normalizedOnlyReviewRows,1);
 assert.equal(result.agreed[0].canPromote,false);
 assert.equal(result.agreed[0].identityBasis,"TWO_JOIN_METHODS_SAME_SOURCE");
 assert.deepEqual(result.agreed[0].attributes,{});
 assert.equal(result.counts.approvedRows,0);
 assert.equal(result.agreed.length+result.review.length,rows.length);
});
test("literal join dependent on supplemental aliases remains a review candidate if other method disagrees",()=>{
 const rows=[row(1,{title:"Night Circuit"})];
 const result=reconcilePsxPal(rows,{games:[a,b]},[{...a,aliases:["Night Circuit"]},b]);
 assert.equal(result.counts.literalCandidates,1);
 assert.equal(result.counts.agreedCandidates,0);
 assert.equal(result.counts.disputedCandidates,1);
 assert.ok(result.review[0].reasons.includes("JOIN_DISAGREEMENT"));
});
