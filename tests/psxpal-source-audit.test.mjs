import test from "node:test";
import assert from "node:assert/strict";
import {parseCsv,verifySource,auditPsxPal} from "../scripts/psxpal-source-audit-core.mjs";
const header="slug,url,serial,disk_suffix,disc_serial,title,alt_title,release_type,case_type,hologram,ean,no_ean,number_of_disks,disk_design,publishers,developers,languages,countries,case_stickers,loose_paperwork,tags";
const index=[{id:"ps1:a",platform:"PS1",title:"Moonlit Circuit",aliases:["Night Circuit","Shared"]},{id:"ps1:b",platform:"PS1",title:"Sun Garden",aliases:["Shared"]},{id:"ps2:a",platform:"PS2",title:"Moonlit Circuit",aliases:[]}];
function row(n,patch={}){
 return {...Object.fromEntries(header.split(",").map(k=>[k,""])),slug:"variant-"+n,url:"https://www.psxpaldb.com/variants/moonlit-circuit/variant-"+n+"/",title:"Moonlit Circuit",release_type:"Original",countries:"UK | Germany",ean:"0711719610021",serial:"SCES-00001",languages:"English",number_of_disks:"2",...patch};
}
test("strict CSV parser preserves leading zeros, quotes, delimiters and multiline fields",()=>{
 const values=Object.values(row(1,{loose_paperwork:'Two "items", one\nleaflet'}));
 const quoted=values.map(v=>'"'+v.replace(/"/g,'""')+'"').join(",");
 const [parsed]=parseCsv(header+"\r\n"+quoted+"\r\n");
 assert.equal(parsed.ean,"0711719610021");
 assert.equal(parsed.loose_paperwork,'Two "items", one\nleaflet');
 assert.throws(()=>parseCsv(header+'\n"unclosed'),/unterminated/);
 assert.throws(()=>verifySource(Buffer.from("not dataset")),/checksum mismatch/);
});
test("candidate projection only stages exact unique PS1 identity and unshared valid packaging GTIN",()=>{
 const rows=[row(1),row(2,{title:"Night Circuit",ean:"0711719657422"}),row(3,{title:"Unrelated",ean:"0711719657422"}),row(4,{alt_title:"Sun Garden",ean:"0711719248125"}),row(5,{title:"Shared",ean:"0711719613220"}),row(6,{ean:"0000000000001"}),row(7,{ean:"",disc_serial:"SCES-00001"}),row(8,{ean:"0711719243724",release_type:"Double"})];
 const r=auditPsxPal(rows,index);
 assert.equal(r.counts.candidateRows,1);
 assert.equal(r.counts.identity.conflicting,1);
 assert.equal(r.counts.identity.ambiguous,1);
 assert.equal(r.counts.sharedGtinGroups,1);
 assert.equal(r.counts.quarantineReasons.SHARED_GTIN,2);
 assert.equal(r.candidates[0].identifiers[0].value,"0711719610021");
 assert.deepEqual(r.candidates[0].attributes,{});
 assert.equal(r.candidates[0].status,"CANDIDATE_NOT_APPROVED");
 assert.ok(!JSON.stringify(r.candidates[0]).includes("SCES-00001"));
 assert.ok(!JSON.stringify(r.candidates[0]).includes("English"));
 assert.equal(r.counts.candidateRows+r.counts.quarantinedRows,rows.length);
});
