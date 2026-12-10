// Local-only, read-only dry run: node scripts/audit-psxpal-staging.mjs /path/to/psxpal_variants.csv
import { readFile } from "node:fs/promises";
import { readPinnedDataset, stagePsxPal } from "./psxpal-staging-core.mjs";
if(process.argv.length!==3) throw new Error("Provide the local pinned PSX PAL CSV path; no network access or output file");
const rows=await readPinnedDataset(await readFile(process.argv[2]));
const catalogue=JSON.parse(await readFile(new URL("../catalogue/base-catalogue.json",import.meta.url),"utf8"));
console.log(JSON.stringify(stagePsxPal(rows,catalogue).report,null,2));
