import {readFile,mkdir,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {buildCatalogueSearchIndex} from "../shared/catalogue-core.js";
import {verifySource} from "./psxpal-source-audit-core.mjs";
import {reviewPsxPalEditions} from "./psxpal-edition-review.mjs";
const [csv,out]=process.argv.slice(2);
if(!csv||!out)throw Error("Provide pinned source CSV and output directory");
const root=new URL("../",import.meta.url);
const catalogue=JSON.parse(await readFile(new URL("catalogue/base-catalogue.json",root),"utf8"));
const aliases=JSON.parse(await readFile(new URL("catalogue/search-aliases.json",root),"utf8"));
const index=buildCatalogueSearchIndex(catalogue,aliases.aliases||{},aliases.suppressAliases||{});
const result=reviewPsxPalEditions(verifySource(await readFile(csv)),catalogue,index);
await mkdir(resolve(out),{recursive:true});
for(const [name,value] of Object.entries({summary:{source:result.source,status:result.status,counts:result.counts},additional:{source:result.source,status:result.status,rows:result.additional},rejected:{source:result.source,status:result.status,rows:result.rejected}})){
 await writeFile(join(resolve(out),name+".json"),JSON.stringify(value,null,2)+"\n",{flag:"wx"});
}
console.log(JSON.stringify({source:result.source,status:result.status,counts:result.counts},null,2));
