// Dedicated owner-tab worker. Discard raw pixels and text after each observation.
const base=self.location.origin+"/owner-readers/";
importScripts(base+"barcode.js",base+"ocr.js");
ZXingWASM.prepareZXingModule({overrides:{locateFile:()=>base+"zxing_reader.wasm"}});

const reader=Tesseract.createWorker("eng",1,{workerPath:base+"worker.min.js",workerBlobURL:false,
 corePath:base+"tesseract-core-lstm.wasm.js",langPath:base.slice(0,-1),cacheMethod:"none",
 errorHandler:()=>{}}).then(async engine=>{
 await engine.setParameters({tessedit_pageseg_mode:"11"});
 return engine;
}).catch(()=>null);
async function canvas(blob){
 if(!blob||blob.size>12582912)throw Error();
 const bmp=await createImageBitmap(blob);
 try{
  if(bmp.width*bmp.height>16000000)throw Error();
  const ratio=Math.min(2,1600/Math.max(bmp.width,bmp.height));
  const c=new OffscreenCanvas(Math.round(bmp.width*ratio),Math.round(bmp.height*ratio));
  c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);
  return c;
 }finally{bmp.close();}
}
function inspectText(tsv,game,platform){
 const normalize=s=>String(s||"").toUpperCase().replace(/[^A-Z0-9]+/g," ").trim();
 const title=normalize(game);
 const consoleMark={PS1:"PLAYSTATION",PS2:"PLAYSTATION 2",Dreamcast:"DREAMCAST"}[platform];
 const lines=new Map(),clues=new Set();
 for(const row of tsv.split("\n")){
  const v=row.split("\t");
  if(v[0]!=="5")continue;
  const id=v.slice(1,5).join("-");
  if(!lines.has(id))lines.set(id,[]);
  const word=Number(v[10])>=85?v[11]?.trim().toUpperCase():"?";
  if(word)lines.get(id).push(word);
  if(/^(?:S(?:CES|LES|LUS|CUS|LPS|LPM|CPS|CPM)-?\d{5}|MK-\d{5}-\d\d|T-\d{4,5}D-\d\d)$/.test(word))clues.add("Possible serial "+word);
 }
 const lexicons={English:"the and this with for from game your players only",French:"le les des une est dans pour avec vous jeu",German:"der die das und für mit von sie ein spiel",Italian:"il della con per del che una gioco giocatori",Spanish:"los las una con para por que del juego jugadores"};
 const words=new Set();
 for(const parts of lines.values()){
  const line=parts.join(" ");
  // Accept separated Dreamcast codes only as a full, confident line.
  // Preserve every digit and suffix. Do not repair OCR substitutions.
  if(platform==="Dreamcast"){
   const code=line.replace(/ *- */g,"-").replace(/ /g,"-");
   if(/^(?:MK-\d{5}|T-\d{4,5}D)-\d{2}$/.test(code))clues.add("Possible serial "+code);
   if(line==="SHENMUE PASSPORT")clues.add("Shenmue Passport wording");
  }
  if(title.length>=5&&!line.includes("?")&&normalize(line)===title)clues.add("Requested title print");
  if(consoleMark&&line===consoleMark)clues.add("Requested platform print");
  if(/^(?:PAL|NTSC(?:-J|-U)?|PLATINUM|GREATEST HITS|ESSENTIALS)$/.test(line))clues.add(line+" print");
  if(/^(?:INSTRUCTION (?:MANUAL|BOOKLET)|GAME MANUAL|USER MANUAL)$/.test(line))clues.add("Manual heading");
  if(/^(?:DISC [1-9](?: OF [1-9])?|BONUS DVD)$/.test(line))clues.add(line+" wording");
  if(parts.length>=4)parts.forEach(w=>words.add(w.toLowerCase()));
 }
 for(const [lang,list] of Object.entries(lexicons)){
  if(list.split(" ").filter(w=>words.has(w)).length>=4)clues.add("Possible "+lang+" text");
 }
 return [...clues].slice(0,9);
}
// Some PlayStation spines stack the five digits below the prefix. Read
// one tightly scoped line, without a digit whitelist or catalogue guesses.
async function stackedSerial(engine,c,tsv){
 const tokens=tsv.split("\n").map(line=>line.split("\t")).filter(v=>v[0]==="5");
 const prefixes=tokens.filter(v=>/^S(?:CES|LES|LUS|CUS|LPS|LPM|CPS|CPM)$/i.test(v[11]?.trim()));
 if(prefixes.length!==1||!(Number(prefixes[0][10])>=90))return;
 const prefix=prefixes[0];
 if(tokens.some(v=>v!==prefix&&v.slice(1,5).join("-")===prefix.slice(1,5).join("-")))return;
 const [x,y,w,h]=prefix.slice(6,10).map(Number);
 if(![x,y,w,h].every(Number.isInteger)||h<8||w<1.5*h||w>5*h||
    x<.4*w||x+1.4*w>c.width||y<0||y+2.5*h>c.height)return;
 const crop=new OffscreenCanvas(420,Math.round(420*1.5*h/(1.8*w)));
 crop.getContext("2d").drawImage(c,x-.4*w,y+h,1.8*w,1.5*h,0,0,crop.width,crop.height);
 const result=await engine.recognize(await crop.convertToBlob(),{tessedit_pageseg_mode:"7"},{tsv:true,text:false});
 const words=result.data.tsv.split("\n").map(line=>line.split("\t")).filter(v=>v[0]==="5");
 if(words.length!==1||!(Number(words[0][10])>=90)||!/^\d{5}$/.test(words[0][11]))return;
 return "Possible serial "+prefix[11].trim().toUpperCase()+"-"+words[0][11];
}

// A bounded, metadata-free preview of the same decoded view. Never return
// the original file or raw text. Failure must not interrupt the checks.
async function makePreview(c){
 const scale=Math.min(1,1024/Math.max(c.width,c.height));
 const preview=new OffscreenCanvas(Math.max(1,Math.round(c.width*scale)),Math.max(1,Math.round(c.height*scale)));
 preview.getContext("2d").drawImage(c,0,0,preview.width,preview.height);
 const blob=await preview.convertToBlob({type:"image/jpeg",quality:.8});
 if(blob.type==="image/jpeg"&&blob.size<=256*1024)return blob;
}
function features(data){
 const src=cv.matFromArray(data.height,data.width,cv.CV_8UC4,data.data),gray=new cv.Mat(),mask=new cv.Mat();
 const points=new cv.KeyPointVector(),desc=new cv.Mat(),detector=new cv.AKAZE();
 try{
  cv.cvtColor(src,gray,cv.COLOR_RGBA2GRAY);
  detector.detectAndCompute(gray,mask,points,desc);
  return {points,desc,w:data.width,h:data.height};
 }finally{src.delete();gray.delete();mask.delete();detector.delete();}
}
function dispose(f){f.points.delete();f.desc.delete();}
function overlap(a,b){
 if(a.desc.rows<20||b.desc.rows<20)return false;
 const keep=[],own=m=>{keep.push(m);return m;};
 try{
  const bf=own(new cv.BFMatcher(cv.NORM_HAMMING,false));
  function distinct(x,y){
   const pairs=own(new cv.DMatchVectorVector()),result=new Map();
   bf.knnMatch(x.desc,y.desc,pairs,2);
   for(let i=0;i<pairs.size();i++){
    const pair=pairs.get(i);
    if(pair.size()===2&&pair.get(0).distance<0.72*pair.get(1).distance)result.set(i,pair.get(0).trainIdx);
    pair.delete();
   }
   return result;
  }
  const reverse=distinct(b,a),left=[],right=[];
  for(const [i,j] of distinct(a,b))if(reverse.get(j)===i){
   const p=a.points.get(i).pt,q=b.points.get(j).pt;
   left.push(p.x,p.y);right.push(q.x,q.y);
  }
  if(left.length<40)return false;
  const mat=xy=>own(cv.matFromArray(xy.length/2,1,cv.CV_32FC2,xy)),mask=own(new cv.Mat());
  if(own(cv.findHomography(mat(left),mat(right),cv.RANSAC,4,mask)).empty())return false;
  const aligned=Array.from(mask.data).flatMap((v,i)=>v?[i]:[]);
  if(aligned.length<20||aligned.length<left.length/2*0.65)return false;
  function spread(xy,f){
   const hull=own(new cv.Mat());
   cv.convexHull(mat(aligned.flatMap(i=>xy.slice(2*i,2*i+2))),hull);
   return cv.contourArea(hull)/(f.w*f.h);
  }
  return spread(left,a)>=0.20&&spread(right,b)>=0.03;
 }finally{keep.reverse().forEach(m=>m.delete());}
}
// A circular tray is not evidence. Recheck artwork within at most two crops.
function* discCrops(c){
 const scale=Math.min(1,840/Math.max(c.width,c.height));
 const small=new OffscreenCanvas(Math.round(c.width*scale),Math.round(c.height*scale));
 const ctx=small.getContext("2d");
 ctx.drawImage(c,0,0,small.width,small.height);
 const rgba=cv.matFromArray(small.height,small.width,cv.CV_8UC4,ctx.getImageData(0,0,small.width,small.height).data);
 const gray=new cv.Mat(),circles=new cv.Mat();
 try{
  cv.cvtColor(rgba,gray,cv.COLOR_RGBA2GRAY);
  cv.medianBlur(gray,gray,5);
  cv.HoughCircles(gray,circles,cv.HOUGH_GRADIENT,1.2,100,90,60,60,245);
  for(let i=0;i<Math.min(2,circles.cols);i++){
   const [x,y,r]=circles.data32F.slice(3*i,3*i+3);
   if(x<r||y<r||x+r>small.width||y+r>small.height)continue;
   const crop=new OffscreenCanvas(1200,1200),context=crop.getContext("2d");
   context.drawImage(c,(x-r)/scale,(y-r)/scale,2*r/scale,2*r/scale,0,0,1200,1200);
   yield crop;
  }
  return false;
 }finally{rgba.delete();gray.delete();circles.delete();}
}
function discOverlap(c,ref){
 for(const crop of discCrops(c)){
  const f=features(crop.getContext("2d").getImageData(0,0,1200,1200));
  try{if(overlap(ref,f))return true;}finally{dispose(f);}
 }
 return false;
}
let cvReady;
function loadOpenCV(){
 return cvReady??=new Promise((resolve,reject)=>{
  importScripts(base+"vision.js");
  cv.then(module=>{self.cv=module;resolve();});
 });
}
const refs={};
async function analyse(blob,fast,game,platform){
 const c=await canvas(blob),data=c.getContext("2d").getImageData(0,0,c.width,c.height);
 const clues=[],checks=[];
 try{
  if(typeof inspectScene==="undefined")importScripts("/owner-vision.js?v=1");
  clues.push(...await inspectScene(c));
  checks.push("vision");
 }catch{/* Older browsers may still support barcode and print checks. */}
 try{
  const codes=await ZXingWASM.readBarcodes(data,{formats:["EAN-13","EAN-8","UPC-A"],maxNumberOfSymbols:4});
  for(const code of codes)if(/^\d{8}$|^\d{12,13}$/.test(code.text)&&code.isValid!==false)clues.push("Barcode "+code.text);
  checks.push("barcode");
 }catch{}
 // A back-cover code is useful even when this view has no OCR slot.
 const preview=await makePreview(c).catch(()=>undefined);
 if(fast)return {clues,checks,preview};
 try{
  const engine=await reader;
  const out=await engine.recognize(await c.convertToBlob(),{},{tsv:true,text:false});
  clues.push(...inspectText(out.data.tsv,game,platform));checks.push("print");
  if(["PS1","PS2"].includes(platform)&&!clues.some(c=>c.startsWith("Possible serial "))){
   const serial=await stackedSerial(engine,c,out.data.tsv);
   if(serial)clues.push(serial);
  }
 }catch{}
 if(Object.keys(refs).length)try{
  const f=features(data);
  try{
   for(const kind of Object.keys(refs))if(overlap(refs[kind],f)||(kind==="Disc"&&discOverlap(c,refs.Disc)))clues.push(kind+" artwork");
   checks.push("artwork");
  }finally{dispose(f);}
 }catch{}
 return {clues,checks,preview};
}
self.onmessage=async({data})=>{
 try{
  if(data.refs&&(data.refs.Booklet||data.refs.Disc))try{
   await loadOpenCV();
   for(const kind of ["Booklet","Disc"])if(data.refs[kind])try{
    const c=await canvas(data.refs[kind]);
    refs[kind]=features(c.getContext("2d").getImageData(0,0,c.width,c.height));
   }catch{}
  }catch{}
  self.postMessage(await analyse(data.blob,data.fast,data.game,data.platform));
 }catch{self.postMessage(null);}
};
