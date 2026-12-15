// Local CSV and Wikidata candidate only. Never open an incumbent catalogue.
import {readFileSync} from "node:fs";
import {independentIndex} from "./independent-preview.mjs";
import {readPinnedDataset} from "./psxpal-staging-core.mjs";
import {researchIndex} from "./offline/independent-packaging.mjs";

const [csv,json,mode,...rest]=process.argv.slice(2);
if(!csv||!json||rest.length||(mode&&mode!=="--counts"))
 throw Error("Expected pinned CSV path, Wikidata candidate path and optional --counts");
const rows=await readPinnedDataset(readFileSync(csv));
const document=JSON.parse(readFileSync(json,"utf8"));
const review=researchIndex(rows,document,independentIndex(document));
console.log(JSON.stringify(mode?review.counts:review.lookup(readFileSync(0,"utf8").trim())));
