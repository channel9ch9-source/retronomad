// Short-lived, session-bound grants only for photos supplied by Browse.
const encode=s=>new TextEncoder().encode(s);
const allowed=value=>{
 try{
  const url=new URL(value);
  return value.length<=2048&&url.protocol==="https:"&&!url.username&&!url.password&&!url.port&&
   ["i.ebayimg.com","thumbs.ebaystatic.com"].includes(url.hostname)&&!url.hash;
 }catch{return false;}
};
const keyFor=hash=>crypto.subtle.importKey("raw",encode("owner-photo-v1:"+hash),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
const message=({expires,url})=>encode(JSON.stringify([expires,url]));
export async function grantPhotos(data,session,summaries=new Map()){
 if(!session.tokenHash)return data;
 const key=await keyFor(session.tokenHash),expires=Date.now()+300000;
 const rows=(data.candidates||[data.candidate]).filter(r=>r?.tier==="NEEDS_REVIEW"||r?.tier==="LIKELY_MATCH");
 // Search summaries can already include alternate views. Prefer one per copy.
 // Keep explicit detail galleries in provider order. No extra Browse lookup.
 const order=r=>r.tier==="NEEDS_REVIEW"?r.editionOnlyReview?0:r.completeness==="unknown"?1:2:3;
 const queue=rows.map(row=>{
  const gallery=row.gallery||summaries.get(row.itemId)||[];
  const urls=[...new Set([row.imageUrl,...gallery].filter(allowed))];
  // Prefer a cover for print marks and an alternate view for contents.
  const gap=row.photoGap||row.anyEdition?.photoGap;
  if(!data.candidate&&urls.length>1&&gap!=="platinum"&&gap!=="pal")urls.push(urls.shift());
  return {row,urls};
 }).sort((a,b)=>Number(a.row.tier==="LIKELY_MATCH")-Number(b.row.tier==="LIKELY_MATCH")||
   Number(b.urls.length>1)-Number(a.urls.length>1)||order(a.row)-order(b.row));
 let remaining=data.candidate?8:50;
 for(let i=0;i<(data.candidate?8:1)&&remaining;i++)for(const {row,urls} of queue){
  if(!urls[i]||!remaining)continue;
  const grant={expires,url:urls[i]};
  grant.signature=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC",key,message(grant)))));
  (row.photoGrants??=[]).push(grant);
  remaining--;
 }
 return data;
}

const unavailable=()=>new Response(null,{status:404,headers:{"cache-control":"private, no-store"}});
export async function readPhoto(grant,session,load=fetch){
 try{
  if(!session.tokenHash||!allowed(grant.url)||!Number.isSafeInteger(grant.expires)||grant.expires<=Date.now()||
    grant.expires>Date.now()+300000||!await crypto.subtle.verify("HMAC",await keyFor(session.tokenHash),
      Uint8Array.from(atob(grant.signature),c=>c.charCodeAt(0)),message(grant)))return unavailable();
  const response=await load(grant.url,{redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(7000),
   headers:{accept:"image/jpeg,image/png,image/webp"}});
  const mime=response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const limit=4*1024*1024;
  if(!response.ok||!["image/jpeg","image/png","image/webp"].includes(mime)||Number(response.headers.get("content-length"))>limit){
   await response.body?.cancel();return unavailable();
  }
  const reader=response.body.getReader(),chunks=[];
  let size=0;
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.length;
   if(size>limit){await reader.cancel();return unavailable();}
   chunks.push(value);
  }
  if(!size)return unavailable();
  return new Response(new Blob(chunks),{headers:{"content-type":mime,"cache-control":"private, no-store",
   "x-content-type-options":"nosniff","content-security-policy":"default-src 'none'","cross-origin-resource-policy":"same-origin"}});
 }catch{return unavailable();}
}
