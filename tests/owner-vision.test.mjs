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
 assert.deepEqual([...visualHints(tray,[tray])],[]);
 assert.deepEqual([...visualHints({...base,both:.31,empty:.309})],[]);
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

test("Dreamcast print keeps complete serials on one confident line, including separated suffixes",async()=>{
 const worker=await readFile(new URL("../owner-photo-worker.js",import.meta.url),"utf8");
 const {inspectText}=vm.runInNewContext(worker+'\n;({inspectText})',{
  self:{location:{origin:"https://fixture.invalid"}},importScripts(){},
  Tesseract:{createWorker:async()=>({setParameters(){}})},ZXingWASM:{prepareZXingModule(){}}
 });
 const read=(line,platform="Dreamcast")=>{
  const tsv=line.split("/").flatMap((s,i)=>s.split(" ").map((w,j)=>
   [5,1,1,1,i,j,0,0,20,10,w==="51058"?84:90,w].join("\t"))).join("\n");
  return [...inspectText(tsv,"Shenmue",platform)];
 };
 assert.deepEqual(read("MK 51059 50/T - 7022D - 50/SHENMUE PASSPORT/DISC 2 OF 3"),
  ["Possible serial MK-51059-50","Possible serial T-7022D-50","Shenmue Passport wording","DISC 2 OF 3 wording"]);
 for(const line of ["MK 51058 50","MK 51059/50","MK 51O59 50","MK 51059","MK 510590 50","T 7022 50","MK 51059 50 2"])
  assert.deepEqual(read(line),[]);
 assert.deepEqual(read("MK 51059 50","PS2"),[]);
});

test("a stacked PlayStation serial needs a single strong prefix and five unambiguous digits immediately below",async()=>{
 const worker=await readFile(new URL("../owner-photo-worker.js",import.meta.url),"utf8");
 const crops=[];
 class OffscreenCanvas{
  getContext(){return {drawImage(...args){crops.push(args.slice(1,5));}};}
  async convertToBlob(){return {};}
 }
 const {stackedSerial}=vm.runInNewContext(worker+'\n;({stackedSerial})',{
  self:{location:{origin:"https://fixture.invalid"}},importScripts(){},OffscreenCanvas,
  Tesseract:{createWorker:async()=>({setParameters(){}})},ZXingWASM:{prepareZXingModule(){}}
 });
 const token=(text,conf=96,y=90)=>[5,1,1,1,1,1,100,y,50,20,conf,text].join("\t");
 const read=(prefix,digits)=>stackedSerial({async recognize(_,opts){
  assert.equal(opts.tessedit_pageseg_mode,"7");return {data:{tsv:digits}};
 }},{width:300,height:230},prefix);
 assert.equal(await read(token("SLES"),token("01234")),"Possible serial SLES-01234");
 assert.deepEqual(crops,[[80,110,90,30]]);
 for(const prefix of [token("SLES",89),token("SLES",92,222),token("SLE5"),token("SLES")+"\n"+token("SLES"),token("SLES")+"\n"+token("SALE")])
  assert.equal(await read(prefix,token("01234")),undefined);
 assert.equal(crops.length,1);
 for(const digits of [token("01234",89),token("O1234"),token("1234"),token("123456"),token("01234")+"\n"+token("1")])
  assert.equal(await read(token("SCES"),digits),undefined);
});
