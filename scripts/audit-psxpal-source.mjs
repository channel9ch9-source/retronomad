import {readFile,writeFile,mkdir} from "node:fs/promises";
import {resolve,join} from "node:path";
import {buildCatalogueSearchIndex} from "../shared/catalogue-core.js";
import {verifySource,auditPsxPal} from "./psxpal-source-audit-core.mjs";
const [csv,out]=process.argv.slice(2);
if(!csv||!out)throw Error("Usage: node scripts/audit-psxpal-source.mjs <verified CSV> <candidate output directory>");
const root=new URL("../",import.meta.url);
const doc=JSON.parse(await readFile(new URL("catalogue/base-catalogue.json",root),"utf8"));
const aliases=JSON.parse(await readFile(new URL("catalogue/search-aliases.json",root),"utf8"));
const rows=verifySource(await readFile(csv));
if(rows.length!==5644)throw Error("unexpected versioned dataset row count");
const index=buildCatalogueSearchIndex(doc,aliases.aliases||{},aliases.suppressAliases||{});
const result=auditPsxPal(rows,index);
await mkdir(resolve(out),{recursive:true});
for(const [name,value] of Object.entries({summary:{source:result.source,counts:result.counts},candidates:{source:result.source,status:"CANDIDATES_NOT_APPROVED",rows:result.candidates},quarantine:{source:result.source,rows:result.quarantine}})){
 await writeFile(join(resolve(out),name+".json"),JSON.stringify(value,null,2)+"\n",{flag:"wx"});
}
console.log(JSON.stringify({source:result.source,counts:result.counts},null,2));
