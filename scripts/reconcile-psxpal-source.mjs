import {readFile,mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {buildCatalogueSearchIndex} from "../shared/catalogue-core.js";
import {verifySource} from "./psxpal-source-audit-core.mjs";
import {readPinnedDataset} from "./psxpal-staging-core.mjs";
import {reconcilePsxPal} from "./psxpal-join-reconciliation.mjs";
const [csv,out]=process.argv.slice(2);
if(!csv||!out)throw Error("Provide pinned source CSV and output directory");
const bytes=await readFile(csv);
const rows=verifySource(bytes),other=await readPinnedDataset(bytes);
if(rows.length!==other.length||rows.some((r,i)=>Object.keys(r).some(k=>r[k]!==other[i][k])))throw Error("CSV parser disagreement");
const root=new URL("../",import.meta.url);
const catalogue=JSON.parse(await readFile(new URL("catalogue/base-catalogue.json",root),"utf8"));
const aliases=JSON.parse(await readFile(new URL("catalogue/search-aliases.json",root),"utf8"));
const index=buildCatalogueSearchIndex(catalogue,aliases.aliases||{},aliases.suppressAliases||{});
const result=reconcilePsxPal(rows,catalogue,index);
await mkdir(resolve(out),{recursive:true});
for(const [name,body] of Object.entries({summary:{source:result.source,status:result.status,counts:result.counts},agreed:{source:result.source,status:result.status,rows:result.agreed},review:{source:result.source,status:result.status,rows:result.review}})){
 await writeFile(join(resolve(out),name+".json"),JSON.stringify(body,null,2)+"\n",{flag:"wx"});
}
console.log(JSON.stringify({source:result.source,status:result.status,counts:result.counts},null,2));
