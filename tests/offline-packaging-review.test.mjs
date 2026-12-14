import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {createPackagingReview} from "../scripts/offline/packaging-review.mjs";
import {buildCatalogueSearchIndex} from "../shared/catalogue-core.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {PSXPAL_PILOT_DOCUMENT} from "../backend/psxpal-pilot-document.js";

const read = file => readFileSync(new URL("../"+file,import.meta.url),"utf8");
const aliases = JSON.parse(read("catalogue/search-aliases.json"));
const games = buildCatalogueSearchIndex(JSON.parse(read("catalogue/base-catalogue.json")),
  aliases.aliases, aliases.suppressAliases);
const resolver = createCatalogueIdentityResolver(games);
const resolve = target => resolver.resolveTarget(target);
const snapshot = read("scripts/offline/psxpal-reviewed-pal.json");
const pal = JSON.parse(snapshot);
const copies = JSON.parse(read("scripts/offline/packaging-observations.json"));
const review = createPackagingReview(pal,copies,resolve);

test("offline proposal matches regenerated reviewed PAL snapshot and resolves all 22 packaging codes",()=>{
  assert.equal(createHash("sha256").update(snapshot).digest("hex"),
    "02d740f4ecb5e6e1e2dfbd2cc80329eb0a736fbf5c89018fcdfb32cc0751be4b");
  assert.equal(pal.variants.length,22);
  assert.equal(new Set(pal.variants.map(v=>v.catalogueId)).size,19);
  for(const variant of pal.variants){
    const result=review(variant.identifiers[0].value);
    assert.equal(result.status,"PACKAGING_CANDIDATE");
    assert.equal(result.reference.id,variant.id);
    assert.equal(result.reference.edition,variant.edition);
    assert.match(result.reference.citations[0],/creativecommons.org/);
  }
  assert.equal(PSXPAL_PILOT_DOCUMENT.variants.length,2);
  assert.equal(createPackagingReview(PSXPAL_PILOT_DOCUMENT,[],resolve)("4012927021163").status,"NO_PILOT_REFERENCE");
});

test("one copy suggests Sons of Liberty without asserting an edition or contents",()=>{
  const result=review("4012927021163");
  assert.equal(result.status,"OBSERVED_PACKAGING_ONLY");
  assert.equal(result.observation.catalogueId,"ps2:metal-gear-solid-2-sons-of-liberty");
  assert.deepEqual(Object.keys(result.observation).sort(),["catalogueId","citations","id","market","platform","title"]);
  assert.equal(result.reference,undefined);
  assert.throws(()=>review("4012927021164"));
  assert.deepEqual(review("2000000000015"),{status:"NO_PILOT_REFERENCE"});
});

test("withhold overlapping observations and reject bad catalogue associations or checksums",()=>{
  const entry=copies[0];
  const withEntry=changes=>createPackagingReview(pal,[{...entry,...changes}],resolve);
  assert.throws(()=>withEntry({title:"Metal Gear Solid 2: Substance"}));
  assert.throws(()=>withEntry({gtin:"4012927021164"}));
  assert.deepEqual(withEntry({gtin:"711719737025"})("0711719737025"),{status:"AMBIGUOUS"});
  assert.deepEqual(createPackagingReview(pal,[entry,entry],resolve)(entry.gtin),{status:"AMBIGUOUS"});
});
