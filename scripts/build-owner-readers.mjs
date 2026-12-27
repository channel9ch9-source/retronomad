// Same-origin WebAssembly. No CDN, remote inference service or listing data.
import {copyFile,mkdir,writeFile} from "node:fs/promises";
const dest="dist/public/owner-readers";
await mkdir(dest,{recursive:true});
for(const [name,file] of Object.entries({
 "barcode.js":"zxing-wasm/dist/iife/reader/index.js",
 "zxing_reader.wasm":"zxing-wasm/dist/reader/zxing_reader.wasm",
 "vision.js":"@techstark/opencv-js/dist/opencv.js",
 "ocr.js":"tesseract.js/dist/tesseract.min.js",
 "worker.min.js":"tesseract.js/dist/worker.min.js",
 "tesseract-core-lstm.wasm.js":"tesseract.js-core/tesseract-core-lstm.wasm.js",
 "eng.traineddata.gz":"@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
 "zxing-license.txt":"zxing-wasm/LICENSE",
 "vision-license.txt":"@techstark/opencv-js/LICENSE",
 "ocr-license.txt":"tesseract.js/LICENSE.md",
 "core-license.txt":"tesseract.js-core/LICENSE",
 "tesseract.min.js.LICENSE.txt":"tesseract.js/dist/tesseract.min.js.LICENSE.txt",
 "worker.min.js.LICENSE.txt":"tesseract.js/dist/worker.min.js.LICENSE.txt"
}))await copyFile("node_modules/"+file,dest+"/"+name);
await writeFile(dest+"/credits.txt","OpenCV, ZXing-C++, Tesseract and tessdata English use Apache-2.0. See vision-license.txt. ZXing-WASM uses MIT. See zxing-license.txt. OpenCLIP via TIDY (slavabarkov/tidy, eb4aed4) and ONNX Runtime use MIT. See openclip-license.txt and onnxruntime-license.txt.\n");

// Fetch only at build time. Never load remote code or send user data to a model host.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const rev="eb4aed45656909b72992c51f3f11ac663759b2e7";
const digest="a2fbb26b5f6ab5c79dd9bf99ab2dbac4711abc88dc2e20afc02a0827aa3d59c2";
const dir=await mkdtemp(join(tmpdir(),"gr-clip-"));
try{
 const archive=join(dir,"model.zip");
 if(!process.env.GR_VISION_MODEL)execFileSync("curl",["--fail","--silent","--show-error","--retry","2","--max-time","180","-o",archive,"https://codeload.github.com/slavabarkov/tidy/zip/"+rev]);
 const bytes=process.env.GR_VISION_MODEL?await readFile(process.env.GR_VISION_MODEL):
  execFileSync("unzip",["-p",archive,"tidy-"+rev+"/app/src/main/res/raw/visual_quant.onnx"],{maxBuffer:90000000});
 if(createHash("sha256").update(bytes).digest("hex")!==digest)throw Error("Unexpected visual model digest");
 for(let part=0;part<5;part++)await writeFile(dest+"/clip-a2fbb26b-"+part+".bin",bytes.subarray(part*18000000,(part+1)*18000000));
}finally{await rm(dir,{recursive:true,force:true});}
for(const file of ["ort.wasm.min.js","ort-wasm-simd-threaded.mjs","ort-wasm-simd-threaded.wasm"])
 await copyFile("node_modules/onnxruntime-web/dist/"+file,dest+"/"+file);
await copyFile("scripts/clip-prompts.json",dest+"/clip-prompts.json");
for(const name of ["onnxruntime","openclip"])await copyFile("scripts/"+name+"-license.txt",dest+"/"+name+"-license.txt");
