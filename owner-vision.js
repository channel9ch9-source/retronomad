// Self-hosted OpenCLIP. One model per live search, no uploads or training.
const modelBase=self.location.origin+"/owner-readers/";
let modelPromise;
async function loadClip(){
 importScripts(modelBase+"ort.wasm.min.js");
 ort.env.wasm.numThreads=1;
 ort.env.wasm.wasmPaths=modelBase;
 const bytes=new Uint8Array(88521003);
 await Promise.all(Array.from({length:5},async(_,i)=>{
  const response=await fetch(modelBase+"clip-a2fbb26b-"+i+".bin");
  if(!response.ok)throw Error("Vision weights unavailable");
  bytes.set(new Uint8Array(await response.arrayBuffer()),18000000*i);
 }));
 const hash=await crypto.subtle.digest("SHA-256",bytes);
 if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,"0")).join("")!=="a2fbb26b5f6ab5c79dd9bf99ab2dbac4711abc88dc2e20afc02a0827aa3d59c2")throw Error("Bad vision weights");
 const prompts=await (await fetch(modelBase+"clip-prompts.json")).json();
 const session=await ort.InferenceSession.create(bytes,{executionProviders:["wasm"]});
 return {session,prompts};
}
async function visualScores(canvas){
 const {session,prompts}=await (modelPromise??=loadClip());
 const ctx=new OffscreenCanvas(224,224).getContext("2d");
 ctx.imageSmoothingQuality="high";
 ctx.drawImage(canvas,0,0,224,224);
 const pixels=ctx.getImageData(0,0,224,224).data;
 const n=224*224,input=new Float32Array(3*n);
 const means=[.48145466,.4578275,.40821073],std=[.26862954,.26130258,.27577711];
 for(let ch=0;ch<3;ch++)for(let i=0;i<n;i++)input[ch*n+i]=(pixels[4*i+ch]/255-means[ch])/std[ch];
 const result=await session.run({pixel_values:new ort.Tensor("float32",input,[1,3,224,224])});
 const vector=result.output.data,norm=Math.hypot(...vector);
 return Object.fromEntries(Object.entries(prompts).map(([label,v])=>[label,v.reduce((a,x,i)=>a+x*vector[i],0)/norm]));
}

// Cosine similarity and separation are abstention heuristics, not probabilities.
// Avoid inferring missing contents from a case, tray, or occluded view.
function visualHints(scores,crops=[]){
 const ranked=Object.entries(scores).sort((a,b)=>b[1]-a[1]);
 if(ranked.length!==8||ranked.some(([,v])=>!Number.isFinite(v)))return [];
 const [[label,score],[,second]]=ranked;
 const gap=score-second;
 if(score<.18||label==="other")return [];
 if(label==="lot")return gap>=.012?["AI: possible multi-game group"]:[];
 if(label==="manual")return gap>=.01?["AI: possible booklet"]:[];
 if(label==="back"||label==="front")return gap>=.005?
  [label==="back"?"AI: possible back cover":"AI: possible front cover"]:[];
 const clues=[];
 if(label==="disc"&&gap>=.005||crops.some(c=>c.disc>=.2&&c.disc>Math.max(c.empty+.009,c.manual,c.other,c.lot,c.front,c.back,c.both)))
  clues.push("AI: possible disc");
 if(label==="both"&&gap>=.012)clues.push("AI: possible booklet and disc");
 // Case backs and blank inserts also scored as interiors on the owner
 // review. Keep using tray scores for crop selection, never as a clue.
 return clues;
}
async function inspectScene(c){
 const scores=await visualScores(c);
 const crops=[];
 if(Math.max(scores.empty,scores.both,scores.disc)>=Math.max(scores.manual,scores.other,scores.front,scores.back,scores.lot)){
  try{
   await loadOpenCV();
   for(const crop of discCrops(c))crops.push(await visualScores(crop));
  }catch{/* The whole frame is still usable. */}
 }
 return visualHints(scores,crops);
}
