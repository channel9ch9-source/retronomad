// Node preview only. Never send a URL, credentials or raw OCR to a model service.
import {execFile} from "node:child_process";
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";

const reader=fileURLToPath(new URL("./search_photo_reader.py",import.meta.url));
const observations=JSON.parse(await readFile(new URL("./offline/packaging-observations.json",import.meta.url)));
const {variants}=JSON.parse(await readFile(new URL("./offline/psxpal-reviewed-pal.json",import.meta.url)));
const matches=(target,ref)=>target.game===ref.title&&target.platform===ref.platform;
const id=i=>"v1|"+(900000000000+i)+"|0";

export function infer(job){
 return new Promise((resolve,reject)=>{
  const {PATH,PYTHONPATH}=process.env;
  const child=execFile("python3",["-B",reader],{
   env:{PATH,PYTHONPATH,OMP_THREAD_LIMIT:"1",OPENBLAS_NUM_THREADS:"1"},
   timeout:job.source==="licensed-api-images"?45000:300000,maxBuffer:128*1024
  },(err,out)=>{
   if(err)return reject(Error("Photo reader unavailable"));
   try{
    const rows=JSON.parse(out);
    if(!Array.isArray(rows)||rows.length!==job.photos.length)throw Error();
    resolve(rows);
   }catch{reject(Error("Incomplete photo results"));}
  });
  child.stdin.on("error",()=>{});
  child.stdin.end(JSON.stringify(job));
 });
}

export function photoReport(target,row,frames){
 const notes=[],art=new Set(),codes=new Set(),marks=new Set();
 let read=0,conflict=false;
 frames.forEach((f,i)=>{
  if(!f)return;
  read++;
  const clues=[];
  for(const kind of f.artwork){
   art.add(kind);
   clues.push(kind==="booklet"?"booklet artwork resembles reference":"disc artwork resembles reference");
  }
  if(f.manualHeading)clues.push("manual heading");
  if(f.bonusDvdLabel)clues.push("bonus DVD wording");
  if(f.discLabelNumbers.length)clues.push("disc labels "+f.discLabelNumbers.join(", "));
  if(f.spine)clues.push("check spine digits visually");
  for(const serial of f.serials)clues.push("possible serial "+serial);
  if(f.languages.length)clues.push("possible printed language "+f.languages.join(", ").toUpperCase());
  for(const mark of f.marks){marks.add(mark);clues.push(mark+" print");}
  for(const code of f.barcodes){
   const key=code.padStart(14,"0");
   codes.add(key);
   const known=variants.filter(v=>v.identifiers.some(x=>x.kind==="GTIN"&&x.value.padStart(14,"0")===key));
   const seen=observations.filter(v=>v.gtin.padStart(14,"0")===key);
   let label="barcode "+code;
   if(known.length+seen.length>1){conflict=true;label+=" (ambiguous)";}
   else if(known.length||seen.length){
    const ref=known[0]||seen[0];
    if(!matches(target,ref)){conflict=true;label+=" (different game or platform)";}
    else if(known.length){
     label+=" (reference "+ref.market+" "+ref.edition+")";
     if((target.editionPreference==="original"||/^Original( \/ black label)?$/i.test(row.edition))&&ref.edition==="Platinum")conflict=true;
    }else label+=" (one observed "+ref.market+" package)";
   }
   clues.push(label);
  }
  if(clues.length)notes.push("Photo "+(i+1)+" · "+clues.join(" · "));
 });
 if(codes.size>1||[...marks].some(x=>x.startsWith("NTSC"))||
    (target.editionPreference==="original"||/^original/i.test(row.edition||"")&&!row.edition.includes("not flagged"))&&
    ["PLATINUM","GREATEST HITS","ESSENTIALS"].some(x=>marks.has(x)))conflict=true;
 if(art.has("booklet")&&["no_manual","disc_only"].includes(row.completeness))conflict=true;
 const manual=target.completeness==="cib"&&art.has("booklet");
 const disc=art.has("disc");
 // Positive clues only reorder unresolved reviews within their group.
 const priority=!conflict&&row.tier==="NEEDS_REVIEW"&&row.completeness==="unknown"?
  Number(manual)+Number(disc):0;
 return {read,total:frames.length,notes,priority,conflict};
}

function attach(target,row,frames){
 const report=photoReport(target,row,frames);
 row.photoReview=report;
 if(report.conflict){
  if(row.tier==="LIKELY_MATCH")row.tier="NEEDS_REVIEW";
  delete row.editionOnlyReview;
  row.cautions=["Photo clues may disagree with the listing or filters.",...(row.cautions||[])];
 }
}

export async function authorizedPixels(url,request=fetch){
 const u=new URL(url);
 if(u.protocol!=="https:"||u.port||u.username||u.password||!["i.ebayimg.com","thumbs.ebaystatic.com"].includes(u.hostname))throw Error("Host");
 const res=await request(u,{redirect:"error",signal:AbortSignal.timeout(4500),credentials:"omit",cache:"no-store"});
 const max=4*1024*1024;
 if(!res.ok||!/^image\/(jpeg|png)(;|$)/i.test(res.headers.get("content-type")||"")||
    Number(res.headers.get("content-length"))>max){await res.body?.cancel();throw Error("Unsupported image");}
 const chunks=[];
 let length=0;
 for await(const chunk of res.body){
  length+=chunk.length;
  if(length>max)throw Error("Oversize");
  chunks.push(chunk);
 }
 if(!length)throw Error("Empty");
 return Buffer.concat(chunks).toString("base64");
}

export async function photoPreview(config,live,read=infer,download=authorizedPixels){
 const {source,game,platform,references={},offers}=config;
 if(!game||!platform||!Object.keys(references).every(k=>["booklet","disc"].includes(k)))throw Error("Invalid photo target");
 const samples=new Map();
 if(live){
  if(source!=="licensed-api-images"||config.imageAnalysisRightsConfirmed!==true||offers)throw Error("Separate image analysis rights required");
 }else{
  if(!["own-photo-rights-confirmed","original-test-fixture"].includes(source)||!Array.isArray(offers)||!offers.length||offers.length>20)throw Error("Expected permitted photos");
  const photos=offers.flatMap(o=>o.photos);
  if(!photos.length||photos.length>24||!photos.every(p=>typeof p==="string")||
     offers.some(o=>!Array.isArray(o.photos)||!o.title||!Number.isFinite(o.itemPrice)))throw Error("Invalid sample");
  const results=await read({source,references,photos});
  let at=0;
  offers.forEach((o,i)=>{
   const frames=results.slice(at,at+o.photos.length);
   at+=o.photos.length;
   samples.set(id(i),frames);
  });
 }
 return {
  rows(target){
   return matches(target,{title:game,platform})?offers.map(({title,itemPrice},i)=>({
    source:"ebay",externalId:id(i),title,itemPrice,currency:"GBP",canonicalUrl:"",imageUrl:""
   })):null;
  },
  async annotate(data,target){
   if(!matches(target,{title:game,platform}))return;
   const rows=(data.candidates||[data.candidate]).filter(r=>r&&r.itemId&&r.tier!=="EXCLUDED");
   if(!live){
    for(const row of rows){
     const frames=samples.get(row.itemId);
     if(frames?.length)attach(target,row,frames);
    }
    return;
   }
   // Only normalised provider thumbnails or detail gallery images. No URL from a browser parameter.
   const jobs=[];
   for(const row of rows){
    for(const url of new Set([row.imageUrl,...(row.gallery||[])].filter(Boolean))){
     if(jobs.length>=4)break;
     jobs.push({row,url});
    }
   }
   if(!jobs.length)return;
   const pixels=await Promise.all(jobs.map(j=>download(j.url).catch(()=>null)));
   let results=[];
   if(pixels.some(Boolean)){
    try{results=await read({source,references,imageAnalysisRightsConfirmed:config.imageAnalysisRightsConfirmed,photos:pixels.filter(Boolean)});}catch{/* Keep text results. */}
   }
   const byRow=new Map();
   jobs.forEach(({row},i)=>{
    if(!byRow.has(row))byRow.set(row,[]);
    byRow.get(row).push(pixels[i]?results.shift()||null:null);
   });
   for(const [row,frames] of byRow)attach(target,row,frames);
  }
 };
}
