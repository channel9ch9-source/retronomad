// Offline checksum-gated candidate benchmark; no output file or network.
import { readFile } from "node:fs/promises";
import { readPinnedDataset,stagePsxPal } from "./psxpal-staging-core.mjs";
import { benchmarkStagedIdentifiers } from "./release-candidate-lookup.mjs";
if(process.argv.length!==3)throw Error("Provide pinned local PSX PAL CSV");
const rows=await readPinnedDataset(await readFile(process.argv[2]));
const catalogue=JSON.parse(await readFile(new URL("../catalogue/base-catalogue.json",import.meta.url),"utf8"));
const {staged}=stagePsxPal(rows,catalogue);
console.log(JSON.stringify(benchmarkStagedIdentifiers(staged),null,2));
