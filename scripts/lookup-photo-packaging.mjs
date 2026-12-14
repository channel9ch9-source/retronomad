// Offline helper. stdin contains only one decoded packaging barcode.
import {readFileSync} from "node:fs";
import {buildCatalogueSearchIndex} from "../shared/catalogue-core.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {createPackagingReview} from "./offline/packaging-review.mjs";
import {PSXPAL_PILOT_DOCUMENT as pilot} from "../backend/psxpal-pilot-document.js";

const value=readFileSync(0,"utf8");
const read=name=>JSON.parse(readFileSync(new URL("../catalogue/"+name,import.meta.url),"utf8"));
const aliases=read("search-aliases.json");
const games=buildCatalogueSearchIndex(read("base-catalogue.json"),aliases.aliases,aliases.suppressAliases);
const resolver=createCatalogueIdentityResolver(games);
const options=process.argv.slice(2);
if(options.length && (options.length!==1 || options[0]!=="--offline"))throw Error("Unknown comparison option");
const offline=options.length===1;
const local=name=>JSON.parse(readFileSync(new URL("./offline/"+name,import.meta.url),"utf8"));
const review=createPackagingReview(
  offline?local("psxpal-reviewed-pal.json"):pilot,
  offline?local("packaging-observations.json"):[],
  target=>resolver.resolveTarget(target)
);
console.log(JSON.stringify(review(value)));
