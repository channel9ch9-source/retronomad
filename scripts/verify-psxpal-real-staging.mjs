// Offline real dataset validation, only aggregate counts logged.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {readPinnedDataset,stagePsxPal} from "./psxpal-staging-core.mjs";
import {benchmarkStagedIdentifiers} from "./release-candidate-lookup.mjs";
if(process.argv.length!==3) throw Error("Provide local pinned CSV");
const rows=await readPinnedDataset(await readFile(process.argv[2]));
const catalogue=JSON.parse(await readFile(new URL("../catalogue/base-catalogue.json",import.meta.url),"utf8"));
const {report,staged}=stagePsxPal(rows,catalogue);
const bench=benchmarkStagedIdentifiers(staged);
assert.equal(report.rows,5644);
assert.equal(report.distinctTitles,1466);
assert.equal(report.counts.eanPresent,4567);
assert.equal(report.counts.validEAN,4565);
assert.equal(report.counts.invalidEAN,2);
assert.equal(report.identifiers.ean.shared,394);
assert.equal(report.identifiers.caseSerial.shared,1053);
assert.equal(report.approvedRows,0);
assert.equal(report.counts.unique+report.counts.ambiguous+report.counts.unmatched,rows.length);
assert.equal(report.identityReview.singleReview+report.identityReview.ambiguousReview+report.identityReview.stillUnmatched+report.identityReview.bundleExcluded,report.counts.unmatched);
assert.ok(staged.every(r=>r.canPromote===false&&r.identityReview.canPromote===false&&r.packagingLanguages===null&&r.manualLanguages===null&&r.gameLanguages===null&&r.expectedGameDiscs===null));
assert.equal(bench.uniqueBarcodeRows,3711);
assert.equal(bench.uniquePairRows,3764);
assert.equal(bench.pairResolvesSharedBarcode,59);
assert.equal(bench.pairAmbiguousRows,795);
if(process.env.CATALOGUE_BLOB==="d6ae414c3c7afdd77886182c6b82a77ed8169273"){
  assert.equal(report.counts.unique,4676);
  assert.equal(report.counts.ambiguous,17);
  assert.equal(report.counts.unmatched,951);
  assert.equal(report.identityReview.uniqueCanonical,4092);
  assert.equal(report.identityReview.uniqueAliasOnly,584);
  assert.equal(report.identityReview.singleReview,138);
  assert.equal(report.identityReview.bundleExcluded,44);
  assert.equal(bench.singleGameUniqueBarcodeNonpendingNonbundle,3067);
}
console.log(JSON.stringify({report,benchmark:bench},null,2));
console.log("Pinned real PSX PAL staging validation passed; no approved reference records.");
