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
await writeFile(dest+"/credits.txt","OpenCV, ZXing-C++, Tesseract and tessdata English use Apache-2.0. See vision-license.txt. ZXing-WASM uses MIT. See zxing-license.txt.\n");
