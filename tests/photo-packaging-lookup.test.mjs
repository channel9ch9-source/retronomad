import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const helper=fileURLToPath(new URL("../scripts/lookup-photo-packaging.mjs",import.meta.url));
const lookup=input=>spawnSync(process.execPath,[helper],{input,encoding:"utf8",timeout:15000});

test("offline photo lookup treats UPC and zero-prefixed EAN as the same packaging",()=>{
  const upc=lookup("711719737025");
  assert.equal(upc.status,0,upc.stderr);
  const review=JSON.parse(upc.stdout);
  assert.equal(review.status,"PACKAGING_CANDIDATE");
  assert.equal(review.reference.id,"psxpal-2026-12-row-292");
  assert.deepEqual(JSON.parse(lookup("0711719737025").stdout),review);
});

test("offline photo lookup rejects malformed and bad-checksum input without printing a reference",()=>{
  for(const input of ["0711719737026","0711719737025\n0711719737124","SLES-99991"]){
    const run=lookup(input);
    assert.equal(run.status,1);
    assert.equal(run.stdout,"");
  }
});
