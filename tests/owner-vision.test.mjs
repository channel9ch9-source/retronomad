import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const src=await readFile(new URL("../owner-vision.js",import.meta.url),"utf8");
const {visualHints}=vm.runInNewContext(src+"\n;({visualHints})",{self:{location:{origin:"https://fixture.invalid"}}});
const base={other:.1,disc:.1,manual:.1,front:.1,back:.1,empty:.1,both:.1,lot:.1};
test("model abstains on ambiguous or invalid contents and a tray never proves a disc",()=>{
 for(const scores of [base,{...base,manual:.27,front:.269},{...base,disc:NaN},{...base,other:.4}])
  assert.equal(visualHints(scores).length,0);
 const tray={...base,empty:.31,disc:.27};
 assert.deepEqual([...visualHints(tray,[tray])],["AI: possible case interior"]);
 assert.deepEqual([...visualHints(tray,[{...base,disc:.3}])],["AI: possible disc"]);
 assert.deepEqual([...visualHints({...base,manual:.29})],["AI: possible booklet"]);
});
test("all vision classes have unit vectors for the 512 dimension encoder",async()=>{
 const vectors=JSON.parse(await readFile(new URL("../scripts/clip-prompts.json",import.meta.url)));
 assert.deepEqual(Object.keys(vectors).sort(),Object.keys(base).sort());
 for(const v of Object.values(vectors)){
  assert.equal(v.length,512);
  assert.ok(Math.abs(Math.hypot(...v)-1)<1e-5);
 }
});

test("the fast photo path still reads a barcode even if scene classification fails, without OCR",async()=>{
 const worker=await readFile(new URL("../owner-photo-worker.js",import.meta.url),"utf8");
 let scans=0,ocr=0;
 const {analyse}=vm.runInNewContext(worker+'\ncanvas=async()=>({getContext:()=>({getImageData:()=>({})})});({analyse})',{
  self:{location:{origin:"https://fixture.invalid"}},importScripts(){},
  Tesseract:{createWorker:async()=>({setParameters(){},recognize(){ocr++;}})},
  ZXingWASM:{prepareZXingModule(){},async readBarcodes(){
   scans++;
   return [{text:"1234567890128",isValid:true},{text:"1234567890129",isValid:false}];
  }},
  inspectScene(){throw Error("unavailable");}
 });
 const result=await analyse({},true);
 assert.deepEqual([...result.checks],["barcode"]);
 assert.deepEqual([...result.clues],["Barcode 1234567890128"]);
 assert.equal(scans,1);
 assert.equal(ocr,0);
});
