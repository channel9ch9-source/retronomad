// Local pinned inputs; aggregate report only.
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {verifyPinnedDat,stageDiscMetadata} from "./cross-platform-disc-staging.mjs";
if(process.argv.length!==4)throw Error("Provide pinned PS2 and Dreamcast DAT paths");
const catalogue=JSON.parse(await readFile(new URL("../catalogue/base-catalogue.json",import.meta.url),"utf8"));
for(const [i,platform] of ["PS2","Dreamcast"].entries()){
 const {staged,report}=stageDiscMetadata(platform,verifyPinnedDat(platform,await readFile(process.argv[i+2])),catalogue);
 assert.equal(report.counts.rows,platform==="PS2"?13718:1915);
 assert.equal(report.distinctRawSerials,platform==="PS2"?12990:1655);
 assert.equal(report.counts.single+report.counts.ambiguous+report.counts.unmatched,report.counts.rows);
 assert.ok(staged.every(x=>!x.canPromote&&x.packagingLanguages===null&&x.manualLanguages===null&&x.gameLanguages===null&&x.edition===null&&x.expectedGameDiscs===null));
 console.log(JSON.stringify(report,null,2));
}
console.log("Pinned PS2 and Dreamcast metadata staging passed; no approved rows.");
