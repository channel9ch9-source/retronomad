// Local fixtures or an explicitly requested, server-authorised owner session.
(function(){
 "use strict";
 const $=id=>document.getElementById(id);
 let ownerEnabled=false;
 const localEnabled=()=>window.APP_CONFIG?.ebayPreviewEnabled===true&&(
  window.location.origin==="http://127.0.0.1:8789"||
  (window.location.origin==="http://127.0.0.1:8790"&&window.APP_CONFIG.ebayPreviewFixture===true&&window.APP_CONFIG.accountSyncEnabled===false)
 );
 const ownerRequested=()=>window.APP_CONFIG?.accountSyncEnabled===true&&window.location.protocol==="https:"&&new URLSearchParams(window.location.search).get("privatePreview")==="1";
 const enabled=()=>localEnabled()||ownerEnabled;
 const fixture=()=>window.APP_CONFIG?.ebayPreviewFixture===true;
 let controller=null,detailController=null,expiry=null,active=null;
 const route="/api/marketplace/ebay/uk";
 const privateRoute="/api/private/ebay/";
 function showAllowance(response){
  const box=$("privateSearchAllowance");
  if(!box)return;
  box.hidden=true;
  box.textContent="";
  const remaining=response?.headers.get("x-grailraven-search-remaining");
  const limit=response?.headers.get("x-grailraven-search-limit");
  if(!/^\d{1,4}$/.test(remaining)||!(/^[1-9]\d{0,3}$/).test(limit)||Number(remaining)>Number(limit))return;
  const fullAt=response.headers.get("x-grailraven-search-full-at");
  const pilot=response.headers.get("x-grailraven-psxpal");
  const parts=["Private test allowance · "+remaining+" of "+limit+" requests left."];
  if(Number(remaining)<Number(limit)&&fullAt&&Number.isFinite(Date.parse(fullAt))){
   const date=new Date(fullAt).toLocaleString("en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"UTC"});
   parts.push("Full allowance on "+date+" UTC if unused.");
  }
  if(pilot==="on"||pilot==="off")parts.push("PSX PAL pilot "+pilot+".");
  box.textContent=parts.join(" ");
  box.hidden=false;
 }
 async function requestPreview(action,params,signal){
  const headers={accept:"application/json","x-grailraven-preview":"1"};
  if(ownerEnabled){
   if(photosEnabled())headers["x-grailraven-photos"]="1";
   // A request can spend reservations even when interrupted. Don't show
   // an earlier balance as current if this response never arrives.
   showAllowance(null);
   const response=await fetch(privateRoute+action,{method:"POST",credentials:"same-origin",cache:"no-store",signal,headers:{...headers,"content-type":"application/json"},body:JSON.stringify(Object.fromEntries(params))});
   if(!signal.aborted){showAllowance(response);if(!$("privateSearchAllowance")?.hidden)accessMessage("");}
   return response;
  }
  if(!localEnabled())return Promise.reject(new Error("preview_unavailable"));
  return fetch(route+(action==="item"?"/item":"")+"?"+params,{signal,cache:"no-store",headers});
 }
 let accessVersion=0;
 function accessMessage(message,retry=false){
  const box=$("privateSearchAccess");
  const version=++accessVersion;
  if(!box)return;
  box.replaceChildren();
  box.hidden=!message;
  if(!message)return;
  const label=append(box,"span","",message);
  if(!retry)return;
  const link=append(box,"a","","Open account");
  link.href="/account?privatePreview=1";
  const button=append(box,"button","","Retry access");
  button.type="button";
  button.addEventListener("click",async()=>{
   button.disabled=true;
   await init();
   if(ownerEnabled)$("searchStatus").textContent="Access confirmed. Select a game and use Search listings.";
  });
  // Only the capability endpoint can grant access. Account state helps
  // explain a denial without exposing the configured owner or email.
  window.RetroNomadAccount?.me?.().then(session=>{
   if(version!==accessVersion)return;
   if(session.authenticated===false){
    label.textContent="You’re signed out in this browser. Sign in with the owner account to see the allowance and search eBay UK.";
    link.textContent="Sign in";
   }else if(session.authenticated===true){
    label.textContent="You’re signed in, but private search access couldn’t be confirmed. Check the account or retry.";
   }
  }).catch(()=>{});
 }
 async function checkOwner(){
  if(!ownerRequested())return false;
  accessMessage("Checking private search access…");
  try{
   const response=await fetch(privateRoute+"capability",{method:"POST",credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(5000),headers:{"content-type":"application/json","x-grailraven-preview":"1"},body:"{}"});
   if(response.status===204){
    if($("privateSampleSetup"))$("privateSampleSetup").hidden=false;
    showAllowance(response);
    accessMessage($("privateSearchAllowance")?.hidden?"Private search is available. The allowance could not be read. Reload to check it.":"");
    return true;
   }
   if([401,403,404].includes(response.status)){
    accessMessage("Private search access couldn’t be confirmed. Check your account in this browser.",true);
    return false;
   }
  }catch{}
  accessMessage("The private search check failed. Check your connection and retry.",true);
  return false;
 }
 function append(parent,tag,cls,text){
  const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);parent.append(n);return n;
 }
 function safeUrl(value,photo=false){
  try{const u=new URL(value);if(u.protocol!=="https:"||u.username||u.password||u.port)return "";
   if(photo)return ["i.ebayimg.com","thumbs.ebaystatic.com"].includes(u.hostname)?u.href:"";
   return ["www.ebay.co.uk","www.ebay.com"].includes(u.hostname)&&/^\/itm\/(?:[^/]+\/)?\d{9,15}\/?$/.test(u.pathname)&&!u.search&&!u.hash?u.href:"";
  }catch{return "";}
 }
 function money(value){return typeof value==="number"&&Number.isFinite(value)&&value>=0?"£"+value.toFixed(2):"Unavailable";}
 let batch=null;
 const photosEnabled=()=>ownerEnabled&&$("ownerPhotoCheck")?.checked===true;
 // Keep only reader-generated JPEGs in this tab, scoped to this row and
 // search. Never accept a blob URL from a provider or a stored listing.
 const checkedViews=new Map();
 let previewBytes=0;
 function releaseViews(row){
  for(const view of checkedViews.get(row)||[]){
   URL.revokeObjectURL(view.src);
   previewBytes-=view.size;
  }
  checkedViews.delete(row);
 }
 function keepViews(row,frames){
  const views=[];
  let alternate=0;
  for(const frame of frames){
   if(!frame)continue;
   frame.label=frame.alternate?"Alternate view "+(++alternate):"Main photo";
   const preview=frame.preview;
   delete frame.preview;
   if(!preview||preview.type!=="image/jpeg"||!preview.size||preview.size>256*1024||
      previewBytes+preview.size>24*1024*1024||!safeUrl(frame.url,true))continue;
   try{
    const src=URL.createObjectURL(preview);
    previewBytes+=preview.size;
    views.push({src,size:preview.size,frame});
   }catch{/* The original seller link remains available. */}
  }
  if(views.length)checkedViews.set(row,views);
 }
 function openCheckedViews(row,start=0){
  if(!current()||!photosEnabled()||!checkedViews.has(row))return;
  const views=checkedViews.get(row);
  const dialog=append($("liveResults"),"dialog","gr-compare gr-photo-dialog");
  dialog.setAttribute("aria-label","Checked seller photos");
  const head=append(dialog,"div","gr-compare-head");
  const heading=append(head,"strong","");
  const close=append(head,"button","gr-compare-button","Close");
  close.type="button";
  close.addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>dialog.remove());
  append(dialog,"p","",row.title);
  const img=append(dialog,"img");
  const caption=append(dialog,"p","");
  caption.setAttribute("aria-live","polite");
  const status=append(dialog,"p","");
  const nav=append(dialog,"div","gr-photo-nav");
  let index=start;
  if(views.length>1)for(const [label,step] of [["Previous",-1],["Next",1]]){
   const button=append(nav,"button","gr-compare-button",label);
   button.type="button";
   button.addEventListener("click",()=>show((index+step+views.length)%views.length));
  }
  const original=append(nav,"a","","Open original ↗");
  original.target="_blank";original.rel="noopener noreferrer";
  function show(i){
   if(!current()||checkedViews.get(row)!==views)return;
   index=i;
   const {src,frame}=views[i];
   heading.textContent="Photo "+(i+1)+" of "+views.length;
   img.alt=frame.label+" checked by the reader";
   img.src=src;
   caption.textContent=frame.label+" · "+(frame.clues.join(" · ")||"No clear clues. Check the photo yourself.");
   const checks={vision:"AI",barcode:"barcode",print:"text",artwork:"artwork"};
   status.textContent="Checked with "+frame.checks.map(k=>checks[k]).join(", ")+".";
   original.href=safeUrl(frame.url,true);
  }
  show(start);
  const prompt=active.target.completeness==="cib"?contentsPrompt(active.target)+" ":"";
  append(dialog,"p","",prompt+"Photos alone cannot confirm what the seller will send.");
  dialog.showModal();
 }
 function renderCover(cover,row,game){
  const views=checkedViews.get(row);
  const original=!fixture()&&safeUrl(row.imageUrl,true);
  function fallback(){
   cover.replaceChildren();
   if(!views||views!==checkedViews.get(row)){
    append(cover,"div","v2-cover-main",game.slice(0,24));
    return;
   }
   const index=Math.max(0,views.findIndex(v=>!v.frame.alternate));
   const {src,frame}=views[index];
   const button=append(cover,"button","gr-checked-cover");
   button.type="button";
   button.addEventListener("click",()=>openCheckedViews(row,index));
   const img=append(button,"img");
   img.alt="View checked photo · "+frame.label;img.loading="lazy";img.src=src;
   if(frame.alternate)append(button,"span","",frame.label);
  }
  if(!original||views?.some(v=>!v.frame.alternate))return fallback();
  const link=append(cover,"a");link.href=original;link.target="_blank";link.rel="noopener noreferrer";
  const img=append(link,"img");img.alt="Seller listing photograph — open full size";
  img.loading="lazy";img.referrerPolicy="no-referrer";
  img.addEventListener("error",fallback,{once:true});
  img.src=original;
 }
 function cancelPhotos(){
  batch?.abort();batch=null;
  for(const row of checkedViews.keys())releaseViews(row);
  if($("ownerPhotoProgress"))$("ownerPhotoProgress").textContent="";
 }
 function photoCheck(rows){
  if(!photosEnabled()||!active)return;
  const snapshot=active;
  const jobs=rows.flatMap(row=>(row.photoGrants||[]).map(grant=>({row,grant})));
  // Spend the existing print budget first on potentially decisive views.
  const eligible=job=>Number(!!(job.row.photoGap||job.row.anyEdition?.photoGap||job.row.strictEdition?.photoGap));
  jobs.sort((a,b)=>eligible(b)-eligible(a));
  if(!jobs.length){
   if(!batch)$("ownerPhotoProgress").textContent="No eligible photos in this response.";
   return;
  }
  // Finish a previous page first. Only use observations in their original snapshot.
  const previous=batch;
  const abort=new AbortController();
  batch=abort;
  const valid=()=>!abort.signal.aborted&&active===snapshot&&Date.now()<snapshot.expiresAt&&photosEnabled();
  const status=$("ownerPhotoProgress");
  abort.signal.addEventListener("abort",()=>previous?.abort());
  abort.done=(async()=>{
   if(previous)await previous.done;
   if(!valid())return;
   const worker=new Worker("/owner-photo-worker.js?v=7");
   abort.signal.addEventListener("abort",()=>worker.terminate(),{once:true});
   const results=new Map();
   let vision=0,barcodes=0,prints=0,alternates=0,inspected=0,clues=0,finished=0,partial=false;
   let refs={Booklet:$("ownerBooklet").files?.[0],Disc:$("ownerDisc").files?.[0]};
   const artwork=!!(refs.Booklet||refs.Disc);
   try{
    for(const {row,grant} of jobs){
     if(!valid())return;
     if(!snapshot.data.candidates.includes(row))continue;
     const fast=jobs.length>8&&finished>=6;
     status.textContent="Checking photo "+(++finished)+" of "+jobs.length+" · "+vision+" AI checks complete…";
     if(!results.has(row))results.set(row,[]);
     const frames=results.get(row);
     const index=frames.length;
     frames.push(null);
     const response=await fetch(privateRoute+"photo",{method:"POST",credentials:"same-origin",cache:"no-store",
      headers:{"content-type":"application/json","x-grailraven-preview":"1"},body:JSON.stringify(grant),signal:abort.signal}).catch(()=>null);
     if(!response?.ok)continue;
     const blob=await response.blob();
     if(!valid())return;
     const observation=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error("Photo timed out")),finished===1?90000:35000);
      const done=val=>{clearTimeout(timer);resolve(val);};
      worker.onmessage=e=>done(e.data);
      worker.onerror=()=>{clearTimeout(timer);reject(Error("Reader unavailable"));};
      abort.signal.addEventListener("abort",()=>done(null),{once:true});
      worker.postMessage({blob,refs,fast,game:snapshot.target.game,platform:snapshot.target.platform});
      refs=null;
     });
     if(!observation?.checks?.length)continue;
     if(observation.checks.includes("vision"))vision++;
     else partial=true;
     if(observation.checks.includes("barcode"))barcodes++;
     else partial=true;
     if(observation.checks.includes("print"))prints++;
     if(!fast&&(!observation.checks.includes("print")||
       (artwork&&!observation.checks.includes("artwork"))))partial=true;
     observation.url=grant.url;
     observation.alternate=!!(grant.url&&row.imageUrl&&grant.url!==row.imageUrl);
     frames[index]=observation;
     inspected++;
     if(observation.alternate)alternates++;
     if(observation.clues.length)clues++;
    }
   }finally{
    worker.terminate();
    if(valid()){
     for(const [row,frames] of results)if(snapshot.data.candidates.includes(row)){
      keepViews(row,frames);
      applyPhotoEvidence(row,frames,snapshot.target);
     }
     status.textContent=inspected+" of "+jobs.length+" photos analysed · "+vision+" AI check"+(vision===1?"":"s")+" · "+barcodes+" barcode scans · "+prints+" text scans · "+alternates+" alternate view"+(alternates===1?"":"s")+" · "+clues+" with clues. "+(partial||inspected<jobs.length?"Some checks unavailable. ":"")+"No additional Browse requests.";
     if(!$("liveResults").querySelector?.("dialog[open]"))render();
     else $("liveResults").querySelector("dialog[open]").addEventListener("close",()=>{if(valid())render();},{once:true});
    }
   }
  })().catch(()=>{if(valid())status.textContent="Photo checks incomplete. Seller results are still available.";})
   .finally(()=>{if(batch===abort)batch=null;});
 }
 // The owner can change just the edition requirement on the untouched first
 // page. Never mix a newer detail or another page with the initial assessments.
 const observations=new WeakMap();
 function comparable(){
  return ownerEnabled&&active?.strictScope&&active.additionalPages===0&&
   active.data.candidates.length>0&&active.data.candidates.every(row=>!row.detailLoaded&&row.anyEdition);
 }
 function switchRelease(value){
  if(!current()||!comparable()||controller||detailController||
    (value!=="any"&&value!==active.strictScope))return false;
  active.target={...active.target,editionPreference:value};
  active.view="all";
  for(const row of active.data.candidates){
   const state=value==="any"?row.anyEdition:row.strictEdition;
   Object.assign(row,{editionOnlyReview:false,contentsOnlyReview:false,photoGap:null,unresolved:0},state);
   const frames=observations.get(row);
   if(frames)applyPhotoEvidence(row,frames,active.target);
  }
  render();
  $("searchStatus").textContent="Release filter updated on the same listings. No extra request.";
  return true;
 }
 function releaseComparison(output){
  if(!comparable())return;
  const broad=active.target.editionPreference==="any";
  const next=broad?active.strictScope:"any";
  const label=broad?(active.startedBroad?"Require original or reissue":next==="original"?"Restore Original only":"Restore Original or reissue"):"Try Any edition";
  const line=append(output,"div","v2-preview-note");
  const button=append(line,"button","gr-compare-button",label);
  button.type="button";
  button.addEventListener("click",()=>{
   if(!current()||!output.contains(button)||!comparable()||controller||detailController)return;
   const select=$("releaseScope");
   select.value=next;
   select.dispatchEvent(new Event("change"));
  });
  // Run the exact same photo checks on a disposable copy for the alternative count.
  const altTarget={...active.target,editionPreference:next};
  let count=0;
  for(const row of active.data.candidates){
   const alt={...row,editionOnlyReview:false,contentsOnlyReview:false,photoGap:null,unresolved:0,...(broad?row.strictEdition:row.anyEdition)};
   const frames=observations.get(row);
   if(frames)applyPhotoEvidence(alt,frames,altTarget);
   if(alt.tier==="LIKELY_MATCH")count++;
  }
  append(line,"span",""," "+count+" likely with "+(broad?"release evidence required":"Any edition, including unstated releases")+". Same listings, no extra request.");
 }
 function resolvePhotoGap(row,frames,found){
  if(row.tier!=="NEEDS_REVIEW"||!row.photoGap||!row.unresolved||
    frames.some(f=>!f?.checks.includes("vision")||!f.checks.includes("print"))||
    found.has("AI: possible multi-game group")||found.has("GREATEST HITS print")||
    found.has("ESSENTIALS print")||found.has("BONUS DVD wording"))return;
  // Never assemble a title, platform and mark from unrelated frames.
  for(const {clues,checks} of frames){
   const has=c=>clues.includes(c);
   if(row.photoGap==="manual"&&checks.includes("artwork")&&has("Booklet artwork")&&
      has("AI: possible booklet")&&!found.has("PLATINUM print"))
    return "Seller lists all discs and case. A possible booklet matches your reference artwork. Confirm inclusion.";
   if(!has("Requested title print")||!has("Requested platform print"))continue;
   const cover=has("AI: possible front cover")||has("AI: possible back cover");
   if(row.photoGap==="platinum"&&cover&&has("PLATINUM print")&&has("PAL print"))
    return "PAL Platinum cover indicated by photo. Check the disc edition.";
   if(row.photoGap==="pal"&&cover&&has("PAL print")&&!found.has("PLATINUM print"))
    return "PAL cover indicated by photo. Country and disc compatibility unverified.";
   if(row.photoGap==="manual"&&has("AI: possible booklet")&&has("Manual heading")&&!found.has("PLATINUM print"))
    return "Seller lists all discs and case. Photo suggests a matching manual. Confirm inclusion.";
  }
 }
 // The legacy catalogue links identifiers to games, not individual copies.
 // Never infer an edition, packaging language or disc inventory from a code.
 function dreamcastClues(target,found){
  if(target.platform!=="Dreamcast"||!Array.isArray(window.RELEASE_EVIDENCE))return {};
  const rows=window.RELEASE_EVIDENCE.filter(r=>r[1]==="Dreamcast");
  const title=s=>s.trim().toLowerCase();
  if(!rows.some(r=>title(r[0])===title(target.game)))return {};
  const notes=[];
  let mismatch=false;
  for(const clue of found){
   const kind=clue.startsWith("Possible serial ")?"serial":clue.startsWith("Barcode ")?"barcode":null;
   if(!kind)continue;
   const value=clue.split(" ").pop();
   const matches=rows.filter(r=>r[3]===kind&&r[4]===value);
   if(new Set(matches.map(r=>title(r[0]))).size!==1||!matches.some(r=>["verified_v2","high"].includes(r[6])))continue;
   const game=matches[0][0];
   if(title(game)!==title(target.game)){
    mismatch=true;
    notes.unshift("Photo code "+value+" points to "+game+". Check which game is included.");
   }else notes.push("Photo code "+value+" fits the "+game+" reference. It cannot confirm the edition or contents.");
  }
  return {mismatch,reference:notes.join(" ")};
 }
 function contentsPrompt(target){
  return target.platform==="Dreamcast"&&target.game.toLowerCase()==="shenmue"?
   "Check for game discs 1, 2 and 3, the separate Passport disc, the cases and the manual.":
   "Check that the case, manual and all game discs are included.";
 }
 function applyPhotoEvidence(row,frames,target){
  observations.set(row,frames);
  const notes=[],found=new Set(),codes=new Set(),views=[];
  frames.forEach(frame=>{
   if(!frame?.clues.length)return;
   for(const clue of frame.clues){
    found.add(clue);
    if(/^Barcode [0-9]+$/.test(clue))codes.add(clue.slice(8).padStart(14,"0"));
   }
   const label=frame.label;
   if(frame.alternate)views.push({url:frame.url,label});
   notes.push(label+" · "+frame.clues.join(" · "));
  });
  const original=target.editionPreference==="original"||["Original","Original / black label"].includes(row.edition);
  const manual=found.has("Booklet artwork")||found.has("Manual heading");
  const disc=found.has("Disc artwork")||[...found].some(c=>/^DISC [1-9]/.test(c));
  const {reference,mismatch}=dreamcastClues(target,found);
  const conflict=mismatch||[...found].some(c=>/^NTSC/.test(c)||original&&/^(PLATINUM|GREATEST HITS|ESSENTIALS) print$/.test(c))||
   manual&&["no_manual","disc_only"].includes(row.completeness)||codes.size>1;
  if(conflict){
   row.tier="NEEDS_REVIEW";delete row.editionOnlyReview;delete row.contentsOnlyReview;
   const warning=mismatch?reference:codes.size>1?"Different barcodes appear in the photos. Check which package is for sale.":
    "Check a possible photo conflict with the release or contents.";
   row.cautions=[warning,...(row.cautions||[])];
  }
  // An interrupted batch must not promote a copy on a partial gallery.
  const complete=frames.length===row.photoGrants?.length&&frames.every(f=>f?.checks.includes("barcode"));
  const assisted=complete&&!conflict&&resolvePhotoGap(row,frames,found);
  if(assisted){
   row.tier="LIKELY_MATCH";
   delete row.editionOnlyReview;delete row.contentsOnlyReview;
   row.cautions=row.cautions.slice(row.unresolved);
   row.evidence=[...row.evidence,assisted];
  }
  const contents=row.completeness==="unknown"?Number(manual&&target.completeness==="cib")+Number(disc):0;
  const release=[...found].some(c=>/^(Barcode |Possible serial |PLATINUM print|ESSENTIALS print)/.test(c));
  // Model-only cues order reviews but never override seller claims or verify a copy.
  // Cross-view clues can steer inspection, never combine them into proof.
  const paired=target.completeness==="cib"&&row.completeness==="unknown"&&
   found.has("AI: possible booklet")&&found.has("AI: possible disc");
  const visual=paired ? 0.9 :found.has("AI: possible booklet and disc") ? 0.85 :
   found.has("AI: possible booklet")&&target.completeness==="cib" ? 0.75 :
   found.has("AI: possible disc") ? 0.6 :found.has("AI: possible back cover") ? 0.25 : 0;
  const possibleGroup=found.has("AI: possible multi-game group");
  const priority=!conflict&&row.tier==="NEEDS_REVIEW"&&!possibleGroup?
   Math.max(contents,release ? 0.5 : 0,visual):0;
  row.photoReview={read:frames.filter(Boolean).length,total:row.photoGrants?.length||frames.length,notes,views,priority,conflict,assisted,possibleGroup,reference};
 }

 function stop(){cancelPhotos();controller?.abort();controller=null;detailController?.abort();detailController=null;clearTimeout(expiry);expiry=null;active=null;if(enabled())$("liveResults")?.replaceChildren();}
 function expire(){stop();$("resultsHeading").textContent="Results expired";$("resultNote").textContent="Search again for current listings.";$("searchStatus").textContent="Refresh required.";}
 function accessLost(response){
  if(!ownerEnabled||![401,403,404].includes(response.status))return false;
  stop();
  ownerEnabled=false;
  if($("ownerPhotoTools"))$("ownerPhotoTools").hidden=true;
  if($("privateSampleSetup"))$("privateSampleSetup").hidden=true;
  showAllowance(null);
  accessMessage("Private search access was lost. Check your account in this browser.",true);
  $("resultsHeading").textContent="Private search unavailable";
  $("resultNote").textContent="No current listings can be shown.";
  $("searchStatus").textContent="Private access could not be confirmed. Sign in again or check preview configuration.";
  return true;
 }
 function current(){if(active&&Date.now()>=active.expiresAt){expire();return false;}return Boolean(active);}
 function hideExamples(){$("demoResults").style.display="none";$("demoBanner").hidden=true;}
 function targetParams(target){
  const params=new URLSearchParams();
  for(const k of ["catalogueId","game","platform","releasePreference","editionPreference","completeness","condition","englishRequired","excludeBundles","excludePromo","maxDeliveredGbp"])if(target[k]!=null)params.set(k,String(target[k]));
  return params;
 }
 async function inspect(row,button,notice){
  if(!current())return;
  const snapshot=active;
  if(!snapshot||!row.itemId||detailController||controller)return;
  const ctrl=new AbortController();detailController=ctrl;
  button.disabled=true;notice.textContent="Retrieving current listing details…";
  const params=targetParams(snapshot.target);params.set("itemId",row.itemId);
  try{
   const response=await requestPreview("item",params,ctrl.signal);
   const data=await response.json().catch(()=>({}));
   if(ctrl.signal.aborted||active!==snapshot||!current())return;
   if(response.status===404&&data.error==="listing_unavailable"){
    releaseViews(row);
    snapshot.unavailable.add(row.itemId);
    snapshot.data.candidates=snapshot.data.candidates.filter(r=>r.itemId!==row.itemId);
    render();$("searchStatus").textContent="Listing no longer available. It has been removed from the results.";return;
   }
   if(accessLost(response))return;
   if(!response.ok||!data.candidate||data.candidate.itemId!==row.itemId){
    notice.textContent=response.status===429?"Preview request limit reached. Try again shortly.":"Current details unavailable. Check the original listing before buying.";return;
   }
   releaseViews(row);
   const fresh={...data.candidate,detailLoaded:true};
   snapshot.data.candidates=snapshot.data.candidates.map(r=>r.itemId===row.itemId?fresh:r);
   render();photoCheck([fresh]);
   $("searchStatus").textContent=fresh.tier==="EXCLUDED"?"Fresh listing details no longer meet your filters.":"Fresh details retrieved. Inspect the photographs and confirm the physical copy yourself.";
  }catch{
   if(!ctrl.signal.aborted&&active===snapshot)notice.textContent="Could not retrieve current details. Check the original listing.";
  }finally{
   if(detailController===ctrl)detailController=null;
   button.disabled=false;
  }
 }
 async function more(button,notice){
  if(!current())return;
  const snapshot=active;
  if(!snapshot||controller||detailController||!Number.isInteger(snapshot.data.nextOffset))return;
  const ctrl=new AbortController();controller=ctrl;button.disabled=true;notice.textContent="Checking more listings…";
  const params=targetParams(snapshot.target);params.set("offset",String(snapshot.data.nextOffset));
  try{
   const response=await requestPreview("search",params,ctrl.signal);
   const data=await response.json().catch(()=>({}));
   if(ctrl.signal.aborted||active!==snapshot||!current())return;
   if(accessLost(response))return;
   if(!response.ok||!Array.isArray(data.candidates)){notice.textContent=response.status===429?"Preview request limit reached.":"More listings unavailable.";return;}
   const seen=new Set(snapshot.data.candidates.map(r=>r.itemId).filter(Boolean));
   for(const row of data.candidates){if(!row.itemId||seen.has(row.itemId)||snapshot.unavailable.has(row.itemId))continue;seen.add(row.itemId);snapshot.data.candidates.push(row);}
   photoCheck(data.candidates.filter(r=>snapshot.data.candidates.includes(r)));
   snapshot.additionalPages++;
   snapshot.data.nextOffset=Number.isInteger(data.nextOffset)&&data.nextOffset>snapshot.data.nextOffset?data.nextOffset:null;
   render();
   $("searchStatus").textContent="Additional page checked. Best-match ranking updated.";
  }catch{if(!ctrl.signal.aborted&&active===snapshot)notice.textContent="Could not retrieve more listings.";}
  finally{if(controller===ctrl)controller=null;button.disabled=false;}
 }
 const marketLabels={UK_EXACT:"UK reference match",UK_SHARED_PAL:"Shared UK/PAL",UK_VISUAL_REQUIRED:"UK claimed; check packaging",PAL_EUROPE:"European PAL",PAL_SHARED:"Shared PAL",UK_COMPATIBLE_EU_ENGLISH:"European English release",NON_UK_EXACT:"Non-UK release"};
 const contentsLabels={complete:"Complete (claimed)",no_manual:"No manual",disc_only:"Disc only",incomplete:"Incomplete",unknown:"Contents unconfirmed"};
 const contentsLabel=row=>row.photoReview?.assisted&&row.photoGap==="manual"?"All discs and case claimed · possible manual in photo":contentsLabels[row.completeness]||row.completeness;
 const likelyLabel=row=>row.photoReview?.assisted?"Likely match — seller + photo":"Likely match — seller evidence";
 const editionLabel=row=>row.photoReview?.assisted&&row.photoGap==="platinum"?"Platinum (photo)":["Original / not flagged","Unknown"].includes(row.edition)?"Edition unconfirmed":row.edition;
 function photoText(r){
  const info=r.photoReview;
  if(!info)return "No photo check";
  if(!info.read)return "Photo check unavailable. Use seller evidence.";
  return [info.total===1?"":info.read+" of "+info.total+" photos read.",
   info.reference,
   info.conflict?"Possible conflict. Check the seller’s photos.":"",
   info.notes.length?info.notes.join(". ")+".":"No clear photo clues.",
   "Artwork or print alone cannot confirm contents."].filter(Boolean).join(" ");
 }
 // Pin one ID within the active results only. Always read fresh visible rows
 // after pagination or inspection, never retain a second listing snapshot.
 function comparisonControls(output,visible){
  const snapshot=active;
  let pinned=visible.find(row=>row.itemId&&row.itemId===snapshot.compareId);
  if(!pinned)snapshot.compareId=null;
  const buttons=new Map();
  const selection=append(output,"div","gr-compare-selection");
  const selectedTitle=append(selection,"span","");
  const clear=append(selection,"button","gr-compare-button","Remove selection");
  clear.type="button";
  clear.addEventListener("click",()=>{
   if(!current()||active!==snapshot)return;
   pinned=null;snapshot.compareId=null;update();
  });
  const dialog=append(output,"dialog","gr-compare");
  dialog.setAttribute("aria-label","Compare two copies");
  dialog.addEventListener("close",()=>{if(!dialog.open)dialog.replaceChildren();});
  function compare(pair){
   dialog.replaceChildren();
   const head=append(dialog,"div","gr-compare-head");
   append(head,"strong","","Compare copies");
   const close=append(head,"button","gr-compare-button","Close");close.type="button";
   close.addEventListener("click",()=>dialog.close());
   append(dialog,"p","",fixture()?"Synthetic examples":"eBay UK · Seller claims and any photo clues. Delivery and physical copies are unverified.");
   const grid=append(dialog,"div","gr-compare-grid");
   function field(label,read){
    append(grid,"strong","",label);
    for(const row of pair)append(grid,"div","",read(row)||"Unconfirmed");
   }
   for(const row of pair){
    const cell=append(grid,"div","");
    const href=!fixture()&&safeUrl(row.url);
    const title=append(cell,href?"a":"b","",row.title||"Untitled candidate");
    if(href){title.href=href;title.target="_blank";title.rel="noopener noreferrer";}
   }
   field("Match",r=>r.tier==="LIKELY_MATCH"?(r.photoReview?.assisted?likelyLabel(r):"Likely match"):"Needs review");
   if(pair.some(r=>checkedViews.has(r))){
    append(grid,"strong","","Checked photos");
    for(const row of pair){
     const views=checkedViews.get(row);
     const cell=append(grid,"div","gr-photo-pair");
     if(!views)cell.textContent="No preview available";
     else views.forEach(({src,frame},index)=>{
      const button=append(cell,"button","gr-checked-cover");
      button.type="button";
      button.addEventListener("click",()=>openCheckedViews(row,index));
      const img=append(button,"img");
      img.alt=frame.label+" · "+row.title;img.src=src;
     });
    }
   }
   field("Item price",r=>money(r.itemPrice));
   field("Estimated postage",r=>money(r.postageEstimate));
   field("Edition",editionLabel);
   field("Contents",contentsLabel);
   if(pair.some(r=>r.photoReview))field("Photo clues",photoText);
   field("Release market",r=>marketLabels[r.market]||({PAL_CLAIM:"PAL claimed",NTSC_CLAIM:"NTSC claimed",CONFLICTING:"Conflicting claims"})[r.regionEvidence?.hardwareFamily]);
   field("Condition",r=>r.condition);
   field("Supporting evidence",r=>r.evidence?.join(" "));
   field("Checks still needed",r=>r.cautions?.join(" "));
   dialog.showModal();
   dialog.scrollTop=0;
  }
  function update(){
   selection.hidden=!pinned;
   selectedTitle.textContent=pinned?"Comparing with "+pinned.title:"";
   for(const [row,button] of buttons){
    button.textContent=!pinned?"Select to compare":row===pinned?"Clear selection":"Compare with selected";
    button.setAttribute("aria-pressed",String(row===pinned));
   }
  }
  return {
   add(row,parent){
    if(!row.itemId||visible.length<2)return;
    const button=append(parent,"button","gr-compare-button");button.type="button";
    buttons.set(row,button);
    button.addEventListener("click",()=>{
     if(!current()||active!==snapshot||!output.contains(button))return;
     if(pinned&&row!==pinned){compare([pinned,row]);return;}
     pinned=pinned?null:row;
     snapshot.compareId=pinned?.itemId||null;
     update();
    });
   },update
  };
 }
 // Match a pre-judged sample to the exact loaded snapshot, including hidden
 // exclusions. Never put the sample on active, in a URL or in a request.
 function compareManualSample(snapshot,groups,firstCards){
  const byNumber=new Map();
  function index(id,outcome,row){
   const parts=/^v1\|(\d{9,15})\|(\d{1,18})$/.exec(id);
   if(!parts)return false;
   const [,number,variation]=parts;
   // A listing-level number cannot identify the buyer's chosen variant.
   byNumber.set(number,variation!=="0"||byNumber.has(number)?{outcome:"ambiguous"}:{outcome,row});
   return true;
  }
  const tiers={LIKELY_MATCH:"likely",NEEDS_REVIEW:"review",EXCLUDED:"excluded"};
  for(const row of snapshot.data.candidates){
   if(!Object.hasOwn(tiers,row.tier)||!index(row.itemId,tiers[row.tier],row))return null;
  }
  for(const id of snapshot.unavailable)if(!index(id,"removed"))return null;
  const seen=new Set(),counts=[],exclusions=new Map();
  let checkEdition=0,firstEligible=0,firstIneligible=0;
  for(const [group,value] of groups.entries()){
   const tally={likely:0,review:0,excluded:0,absent:0,removed:0,ambiguous:0};
   for(const number of value.split(/[\s,]+/).filter(Boolean)){
    if(!/^\d{9,15}$/.test(number)||seen.has(number))return null;
    seen.add(number);
    const {outcome,row}=byNumber.get(number)||{outcome:"absent"};
    tally[outcome]++;
    // Ambiguous item numbers have no unique row. Never score them as misses.
    if(row&&firstCards.includes(row)){
     if(group===0)firstEligible++;
     if(group===1)firstIneligible++;
    }
    if(group===0&&outcome==="review"&&row.editionOnlyReview===true)checkEdition++;
    if(group===0&&outcome==="excluded"){
     // Count a reason once per copy. Report only fixed categories.
     const reasons=new Set((row.cautions||[]).map(exclusionCategory));
     if(!reasons.size)reasons.add("Other");
     for(const reason of reasons)exclusions.set(reason,(exclusions.get(reason)||0)+1);
    }
   }
   counts.push(tally);
  }
  return seen.size?{counts,exclusions,checkEdition,firstEligible,firstIneligible}:null;
 }
 function exclusionCategory(reason){
  if(/bundle|multi-game/i.test(reason))return "Bundle";
  if(/platform|console/i.test(reason))return "Platform";
  if(/merchandise|non-game|different (?:catalogue )?game/i.test(reason))return "Game or item type";
  if(/disc|complete|usable game|game and case/i.test(reason))return "Contents";
  if(/english/i.test(reason))return "Language";
  if(/promo|edition|reproduction|original|budget/i.test(reason))return "Edition";
  if(/price/i.test(reason))return "Price";
  if(/damage/i.test(reason))return "Condition";
  if(/UK|PAL|market/i.test(reason))return "Region";
  return "Other";
 }
 function manualSamplePanel(parent,snapshot,firstCards){
  const {data,target}=snapshot,d=data.discovery;
  // Do not report missing inventory for an interrupted or incomplete snapshot.
  if(d&&(d.partial!==false||!d.planned||d.completed!==d.planned||!d.quality?.details||d.quality.details.stopReason||
    (d.quality?.details?.removedUnavailable||0)>(data.unavailableIds?.length||0)))return;
  const panel=append(parent,"details","gr-ebay-evidence gr-sample-audit");
  append(panel,"summary","","Compare a manual eBay sample");
  const phase=d?"Expanded search":"Standard search";
  append(panel,"p","",phase+" · "+snapshot.additionalPages+" extra pages · English packaging only "+(target.englishRequired?"on":"off"));
  const broad=target.releasePreference==="pal-compatible"&&target.editionPreference==="budget-ok"&&
   target.completeness==="cib"&&target.condition==="any"&&target.englishRequired===false&&
   target.excludePromo&&target.excludeBundles&&target.maxDeliveredGbp==null;
  const edition={any:"Any edition",original:"Original only","budget-ok":"Original or reissue"}[target.editionPreference];
  if(edition)append(panel,"p","","Judge this sample using "+edition+". "+(target.completeness==="cib"?"A missing manual is ineligible. If the pictures and description leave it unclear, choose Unsure.":""));
  append(panel,"p","",broad?"Broad PAL comparison filters match.":"Filters differ from the previous PAL comparison preset.");
  append(panel,"p","","Use copies judged independently against the same filters. Enter unique eBay item numbers separated by spaces. This check stays in this tab, clears the inputs and uses no requests.");
  const labels=["Eligible","Ineligible","Unsure"];
  const inputs=labels.map(label=>{
   const field=append(append(panel,"label","",label),"input");
   field.type="text";field.autocomplete="off";field.spellcheck=false;
   field.placeholder="Item numbers only";
   return field;
  });
  const button=append(panel,"button","gr-compare-button","Compare this sample");
  button.type="button";
  const report=append(panel,"div");report.setAttribute("role","status");
  for(const field of inputs)field.addEventListener("input",()=>report.replaceChildren());
  button.addEventListener("click",()=>{
   if(!current()||snapshot!==active||!$("liveResults").contains(button))return;
   report.replaceChildren();
   if(controller||detailController){append(report,"p","","Wait for the current lookup to finish.");return;}
   const result=compareManualSample(snapshot,inputs.map(input=>input.value||""),firstCards);
   for(const input of inputs)input.value="";
   if(!result){
    append(report,"p","","No comparison made. Check that the sample contains unique 9–15 digit numbers and results have valid identifiers.");
    return;
   }
   const {counts,checkEdition,exclusions}=result;
   counts.forEach((c,i)=>{
    const total=Object.values(c).reduce((sum,n)=>sum+n,0);
    if(!total)return;
    append(report,"p","",labels[i]+" ("+total+") · "+c.likely+" likely · "+c.review+" review · "+c.excluded+" excluded · "+c.absent+" absent · "+c.removed+" unavailable · "+c.ambiguous+" ambiguous");
   });
   const [eligible,ineligible,unsure]=counts;
   const judgedLikely=eligible.likely+ineligible.likely;
   const knownEligible=eligible.likely+eligible.review+eligible.excluded+eligible.absent;
   if(judgedLikely)append(report,"p","",eligible.likely+" of "+judgedLikely+" judged likely matches met your filters. "+ineligible.likely+" false positives.");
   if(knownEligible)append(report,"p","",eligible.likely+" of "+knownEligible+" eligible copies made the shortlist. "+eligible.review+" need review, "+eligible.excluded+" were excluded and "+eligible.absent+" were not retrieved.");
   if(firstCards.length){
    const {firstEligible,firstIneligible}=result;
    const unscored=firstCards.length-firstEligible-firstIneligible;
    append(report,"p","","First "+firstCards.length+" in All copies (current order) · "+firstEligible+" eligible · "+firstIneligible+" ineligible · "+unscored+" unscored (unsampled, unsure or ambiguous).");
   }
   if(unsure.likely)append(report,"p","",unsure.likely+" likely matches were unconfirmed and left out of the score.");
   append(report,"p","","Sample only. Scores omit unsure, unavailable and ambiguous entries.");
   if(counts[0].review)append(report,"p","",checkEdition+" of the eligible reviews appear under Check edition.");
   if(exclusions.size)append(report,"p","","Filters excluding eligible copies (may overlap) · "+[...exclusions].map(([key,n])=>key+" "+n).join(" · "));
   append(report,"p","","Absent means missing from these loaded results. Variations and repeated listing numbers are ambiguous. Counts apply only to your sample.");
  });
 }
 function render(focusView=false){
  if(!current())return;
  const {data,target}=active;
  const rows=Array.isArray(data.candidates)?data.candidates:[];
  const candidates=rows.filter(r=>["LIKELY_MATCH","NEEDS_REVIEW"].includes(r.tier));
  const views=[
   ["all","All copies",()=>true],
   ["likely","Likely matches",r=>r.tier==="LIKELY_MATCH"],
   ["review","Needs review",r=>r.tier==="NEEDS_REVIEW"],
   ["checked","Details checked",r=>r.autoInspected===true||r.detailLoaded===true]
  ];
  const editionReview=r=>r.tier==="NEEDS_REVIEW"&&r.editionOnlyReview===true;
  const checkGroup=r=>target.excludeBundles&&r.photoReview?.possibleGroup;
  const contentsReview=r=>r.tier==="NEEDS_REVIEW"&&r.contentsOnlyReview===true&&
   !r.photoReview?.conflict&&!checkGroup(r);
  const checkTitles=r=>checkGroup(r)&&!r.photoReview.conflict;
  const bothClues=r=>r.tier==="NEEDS_REVIEW"&&r.photoReview?.priority===2&&!r.photoReview.conflict;
  const withClues=r=>r.photoReview?.notes?.length>0;
  const contentsClue=r=>r.photoReview?.notes?.some(note=>/AI: possible (?:booklet|disc)/.test(note));
  if(candidates.some(contentsReview))views.push(["contents","Check contents",contentsReview]);
  if(candidates.some(checkTitles))views.push(["titles","Check titles",checkTitles]);
  if(candidates.some(contentsClue))views.push(["ai","Possible contents",contentsClue]);
  if(candidates.some(withClues))views.push(["clues","Photo clues",withClues]);
  if(candidates.some(bothClues))views.push(["photos","Booklet + disc clues",bothClues]);
  if(candidates.some(editionReview))views.push(["edition","Check edition",editionReview]);
  // A fresh inspection can resolve the last outstanding edition check.
  const view=views.some(([key])=>key===active.view)?active.view:"all";
  active.view=view;
  const visible=candidates.filter(views.find(([key])=>key===view)[2]);
  const photoRank=r=>active.textOrder||r.tier!=="NEEDS_REVIEW"||r.photoReview?.conflict?0:r.photoReview?.priority||0;
  // The evaluator issues these gaps only when all other requirements pass.
  // A generic photo clue cannot establish the right game, console or release.
  const remainingCheck=r=>r.tier==="NEEDS_REVIEW"&&!r.photoReview?.conflict&&r.unresolved>0&&
   (r.photoGap==="manual"||r.photoGap==="pal");
  const priority=r=>r.tier==="LIKELY_MATCH"?0:r.photoReview?.conflict?5:editionReview(r)?1:remainingCheck(r)?2:contentsReview(r)?3:4;
  // One multi-disc game can resemble a bundle. Order within each group only.
  const groupPenalty=r=>!active.textOrder&&checkGroup(r)?1:0;
  if($("sortResults").selectedIndex===1)visible.sort((a,b)=>(a.itemPrice??Infinity)-(b.itemPrice??Infinity));
  else visible.sort((a,b)=>priority(a)-priority(b)||groupPenalty(a)-groupPenalty(b)||photoRank(b)-photoRank(a)||(b.rank||0)-(a.rank||0));
  const output=$("liveResults");output.replaceChildren();hideExamples();
  $("resultsHeading").textContent=(view==="all"?visible.length:visible.length+" of "+candidates.length)+" "+(fixture()?"simulated":"eBay UK")+" candidates for “"+target.game+"”";
  const summary=append(output,"div","gr-ebay-summary");
  summary.setAttribute("role","group");
  summary.setAttribute("aria-label","Filter current listings without a new search");
  if(candidates.some(r=>r.photoReview)&&$("sortResults").selectedIndex!==1){
   const toggle=append(summary,"button","gr-compare-button",active.textOrder?"Use photo clues":"Use text order");
   toggle.type="button";
   toggle.addEventListener("click",()=>{
    if(!current()||!output.contains(toggle))return;
    active.textOrder=!active.textOrder;render();
   });
  }
  for(const [key,label,matches] of views){
   const count=candidates.filter(matches).length;
   const button=append(summary,"button","gr-compare-button",label+" ("+count+")");
   button.type="button";
   button.setAttribute("aria-pressed",String(view===key));
   button.disabled=!count&&key!==view&&key!=="all";
   button.addEventListener("click",()=>{
    if(!current()||!output.contains(button)||view===key)return;
    active.view=key;
    render(true);
   });
   if(focusView&&view===key)button.focus?.({preventScroll:true});
  }
  releaseComparison(output);
  if(ownerEnabled&&Number.isInteger(data.summaryCount)&&!active.additionalPages)
   append(summary,"span","",data.summaryCount+" of "+rows.length+" listings had extra summary text");
  if(rows.some(r=>r.photoReview)){
   const added=rows.filter(r=>r.photoReview?.assisted).length;
   append(summary,"span","",added+" additional likely "+(added===1?"match":"matches")+" from photos");
  }
  append(summary,"span","",""+rows.filter(r=>r.tier==="EXCLUDED").length+" excluded");
  $("resultNote").textContent=(fixture()?"PRIVATE FIXTURE PREVIEW — no live listings. ":"Private eBay UK preview. ")+rows.filter(r=>r.tier==="EXCLUDED").length+" excluded by your filters. Seller claims and photo clues are unverified. Item price is not a confirmed delivered total. Results expire after 5 minutes.";
  if(view==="contents")append(output,"p","v2-preview-note","Only the contents filter remains unresolved. "+contentsPrompt(target)+" A photo alone cannot establish what the seller will send.");
  if(view==="titles")append(output,"p","v2-preview-note","Compare the titles on the cases and discs. A single game can come in several cases. This photo warning alone does not establish a bundle.");
  if(view==="edition")append(output,"p","v2-preview-note","Sellers describe these copies as complete. The only filter still flagged is edition. Check the cover and disc photos before buying.");
  if(ownerEnabled){
   const controls=append(output,"div","gr-ebay-controls");
   if(data.discovery){
    const d=data.discovery;
    append(controls,"p","",`Expanded search: ${d.completed}/${d.planned} queries completed · ${d.firstQueryUnique} original-query listings · ${d.additionalUnique} additional unique listings · ${d.duplicates} duplicate results removed.`);
    append(controls,"p","",d.partial?"Partial results: "+(d.stopReason==="BUDGET"?"private API budget reached.":"a provider request failed."):"All planned queries completed. These figures cover the first page of each query.");
    if(active.additionalPages)append(controls,"p","",`Additional original-search pages checked: ${active.additionalPages}. Results below include those pages.`);
    if(d.pagesWithMore)append(controls,"p","","The initial search reported more pages. Alternative searches cover their first page only.");
    if(d.quality){
     const q=d.quality,details=q.details;
     append(controls,"p","","Automatic detail checks: "+details.retrieved+"/"+details.attempted+" retrieved · "+details.upgraded+" upgraded to likely match · "+details.removedUnavailable+" unavailable removed.");
     if(details.stopReason)append(controls,"p","","Detail checking stopped: "+(details.stopReason==="BUDGET"?"private API budget reached.":"provider unavailable."));
     if(Array.isArray(q.queries)&&q.queries.length){
      const panel=append(controls,"details","gr-ebay-evidence");
      append(panel,"summary","","What each search found");
      append(panel,"p","",d.partial?"Some searches did not finish. Overlap cannot be compared.":"Each count covers one first page. The breakdown shows listings found on that page alone, after automatic checks and before any manual inspection.");
      const list=append(panel,"ol","gr-ebay-evidence-list");
      for(const {returned,onlyHere} of q.queries){
       const extra=onlyHere?" · Only here — "+onlyHere.likely+" likely, "+onlyHere.review+" need review, "+onlyHere.excluded+" excluded":"";
       append(list,"li","",returned+" returned"+extra);
      }
     }
     const labels={identity:"Game identity",platform:"Platform",region:"Region",edition:"Edition",completeness:"Contents",language:"English materials",price:"Delivered price",referenceCoverage:"Limited reference coverage",other:"Other checks"};
     const reasons=Object.entries(q.after.blockers).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
     if(reasons.length){
      append(controls,"strong","","Review blockers after automatic checks (a listing may have several)");
      const list=append(controls,"ul","gr-ebay-evidence-list");
      for(const [key,n] of reasons)append(list,"li","",(labels[key]||"Other checks")+": "+n);
     }
    }
   }else{
    const button=append(controls,"button","v2-search-submit","Find more listings");button.type="button";
    append(controls,"p","","Search alternative game and console names with the same filters. This uses up to eight private requests, including up to four listing checks.");
    button.addEventListener("click",()=>{if(current()&&!controller&&!detailController)run(target,$("searchStatus"),{expanded:true});});
   }
   manualSamplePanel(controls,active,view==="all"?visible.slice(0,5):[]);
  }
  const comparison=comparisonControls(output,candidates);
  for(const row of visible){
   const card=append(output,"article","v2-card gr-ebay-card"),cover=append(card,"div","v2-cover gr-ebay-photo");
   renderCover(cover,row,target.game);
   const body=append(card,"div","v2-cardbody"),chips=append(body,"div","v2-chips");
   append(chips,"span",row.tier==="LIKELY_MATCH"?"v2-chip gr-ebay-likely":"v2-chip review",row.tier==="LIKELY_MATCH"?likelyLabel(row):editionReview(row)?"Needs review — check edition":"Needs review");
   append(body,"h3","v2-title",row.title||"Untitled candidate");
   append(body,"p","v2-meta-line",[editionLabel(row),contentsLabel(row),marketLabels[row.market]||row.market,row.condition].filter(Boolean).join(" · "));
   if(checkGroup(row))append(body,"p","v2-meta-line","Check the titles in the photo. Several cases or discs can belong to one game.");
   if(!checkGroup(row)&&target.editionPreference==="any"&&row.tier==="LIKELY_MATCH"&&editionLabel(row)==="Edition unconfirmed")
    append(body,"p","v2-meta-line","Matches your other filters. The seller has not established the edition.");
   if(editionReview(row))append(body,"p","v2-meta-line","Seller claims a complete PAL copy. Check the cover and disc for the release edition.");
   else if(row.tier==="NEEDS_REVIEW"&&Array.isArray(row.cautions)){
    const check=row.cautions.find(note=>note&&!["Physical copy and seller claims are not independently verified.","Delivered price is unconfirmed.","Catalogue title recognized; detailed physical-release reference coverage is limited."].includes(note));
    if(remainingCheck(row))append(body,"p","v2-meta-line",row.photoGap==="manual"?
     "The seller lists the case and all discs. Check whether the manual is included.":
     "Check the cover and disc for a PAL marking. The seller has not established compatibility.");
    else if(contentsReview(row))append(body,"p","v2-meta-line","Only contents unclear. "+contentsPrompt(target));
    else if(check)append(body,"p","v2-meta-line","Why review? "+check);
    if(row.photoReview?.priority===2)append(body,"p","v2-meta-line","Check that the seller includes the pictured items and all required discs.");
   }
   if(row.photoReview?.assisted)append(body,"p","v2-meta-line",row.photoReview.assisted);
   if(row.photoReview){
    const info=row.photoReview;
    if(info.reference&&!info.conflict)append(body,"p","v2-meta-line",info.reference);
    const ai=info.notes.flatMap(n=>n.split(" · ")).filter(n=>n.startsWith("AI: "));
    if(ai.length)append(body,"p","v2-meta-line",[...new Set(ai)].join(" · ")+" — check the photo");
    const views=checkedViews.get(row);
    if(views){
     const button=append(body,"button","gr-compare-button","View checked photos ("+views.length+")");
     button.type="button";
     button.addEventListener("click",()=>openCheckedViews(row));
    }
    const panel=append(body,"details","gr-ebay-evidence");
    const label=info.conflict?"Check photo conflict":!info.read?"Photo check unavailable":
     info.priority===2?"Possible booklet and disc":info.notes.length?"Review photo clues":"No clear photo clues";
    append(panel,"summary","",label);
    append(panel,"p","",photoText(row));
    // Details already include the gallery. Show each cited summary view.
    if(!row.detailLoaded)for(const {url,label} of info.views||[]){
     const src=views?.find(v=>v.frame.url===url)?.src||safeUrl(url,true);
     if(src){
      const img=append(panel,"img");
      img.alt=label+" checked by the reader";img.loading="lazy";
      img.style.cssText="max-width:100%;max-height:360px";img.referrerPolicy="no-referrer";
      img.src=src;
     }
    }
   }
   const evidenceBox=append(body,"details","gr-ebay-evidence");
   evidenceBox.open=row.detailLoaded===true;
   append(evidenceBox,"summary","","Matching evidence and checks");
   if(Array.isArray(row.evidence)&&row.evidence.length){
    append(evidenceBox,"strong","","Supporting evidence");const ul=append(evidenceBox,"ul","gr-ebay-evidence-list");row.evidence.forEach(v=>append(ul,"li","",v));
   }
   if(Array.isArray(row.cautions)&&row.cautions.length){
    append(evidenceBox,"strong","","Checks still needed");const ul=append(evidenceBox,"ul","gr-ebay-evidence-list");row.cautions.forEach(v=>append(ul,"li","",v));
   }
   if(row.copyEvidence){
    const a=row.copyEvidence.attributes,labels={SUPPORTED:"Seller-supported",CONTRADICTED:"Contradicted",CONFLICTING:"Conflicting",UNKNOWN:"Not established"};
    append(evidenceBox,"strong","","Separate language evidence");
    const ul=append(evidenceBox,"ul","gr-ebay-evidence-list");
    for(const [key,label] of [["packaging","Printed packaging"],["manual","Manual"],["gameLanguage","In-game language"]]){
     const v=a?.[key];if(!v)continue;
     const sources=[...new Set((v.claims||[]).map(c=>({TITLE:"title",SUMMARY:"summary",DETAIL:"description",ITEM_SPECIFIC:"item specific"}[c.source])).filter(Boolean))];
     append(ul,"li","",label+": "+(labels[v.state]||"Not established")+(sources.length?" ("+sources.join(", ")+")":""));
    }
    if(row.copyEvidence.languageBasis==="UK_RELEASE_CLAIM")append(evidenceBox,"p","","UK release wording is indirect evidence, not verified English packaging.");
   }
   if(row.releaseReference){
    const labels={
     PACKAGING_REFERENCE:"Seller barcode matches a reference for this game.",
     IDENTITY_CONFLICT:"A recorded identifier points to a different game.",
     IDENTIFIER_CONFLICT:"Recorded identifiers point to incompatible reference records.",
     INCOMPLETE_REFERENCE_EVIDENCE:"Some identifiers could not be checked against the pilot.",
     NO_SCOPED_IDENTIFIER:"No explicitly scoped barcode or disc identifier supplied.",
     INVALID_OBSERVATION:"The recorded identifier could not be validated.",
     UNKNOWN:"No matching identifier in the pilot reference set.",
     AMBIGUOUS:"More than one reference candidate remains.",
     DISC_REFERENCE_ONLY:"Disc reference only; printed packaging not established.",
     REFERENCE_UNAVAILABLE:"Reference comparison unavailable."
    };
    append(body,"p","v2-meta-line","Reference check: "+(labels[row.releaseReference.status]||"Not established"));
    append(evidenceBox,"strong","","Independent release reference — limited pilot");
    append(evidenceBox,"p","",labels[row.releaseReference.status]||"Not established");
    append(evidenceBox,"p","","Reference comparison uses seller-supplied identifiers. It does not verify the actual copy, edition, packaging language, completeness or authenticity. No reference match does not mean the listing is wrong.");
    const attribution=append(evidenceBox,"p","","Reference data: ");
    const source=append(attribution,"a","","PSX PAL Database (2026), v2026.12");source.href="https://www.psxpaldb.com/dataset/";source.target="_blank";source.rel="noopener noreferrer";
    append(attribution,"span",""," · ");
    const licence=append(attribution,"a","","CC BY 4.0");licence.href="https://creativecommons.org/licenses/by/4.0/";licence.target="_blank";licence.rel="noopener noreferrer";
    append(attribution,"span",""," · GrailRaven catalogue association and barcode comparison.");
   }
   const actions=append(body,"div","gr-ebay-actions");
   const href=!fixture()&&safeUrl(row.url);
   if(href){const a=append(actions,"a","","View on eBay ↗");a.href=href;a.target="_blank";a.rel="noopener noreferrer";}
   comparison.add(row,actions);
   function requestButton(parent,label){
    const controls=append(parent,"div","gr-ebay-inspect");
    const button=append(controls,"button","v2-search-submit",label);button.type="button";
    const notice=append(controls,"p","",ownerEnabled?"Uses 1 request.":"");notice.setAttribute("role","status");
    button.addEventListener("click",()=>inspect(row,button,notice));
   }
   const automatic=row.autoInspected===true;
   if(row.itemId&&automatic){
    const controls=append(actions,"div","gr-ebay-inspect");
    const button=append(controls,"button","v2-search-submit","");button.type="button";
    append(controls,"p","","Already checked · opens without using a request.");
    function updateToggle(){
     button.textContent=row.detailLoaded?"Hide checked details":"Show checked details";
     button.setAttribute("aria-expanded",String(!!row.detailLoaded));
    }
    updateToggle();
    button.addEventListener("click",()=>{
     if(!current()||!active.data.candidates.includes(row))return;
     row.detailLoaded=!row.detailLoaded;
     updateToggle();
     evidenceBox.open=row.detailLoaded;
     renderDetail();
    });
   }else if(row.itemId)requestButton(actions,row.detailLoaded?"Refresh listing details":"Inspect listing details");
   const detailSlot=append(body,"div","");
   function renderDetail(){
    detailSlot.replaceChildren();
    if(!row.detailLoaded)return;
    const detail=append(detailSlot,"section","gr-ebay-detail");
    append(detail,"strong","",row.autoInspected?"Checked during expanded search — seller supplied":"Fresh listing details — seller supplied");
    if(row.description)append(detail,"p","",row.description);
    const photos=Array.isArray(row.gallery)?row.gallery.filter(v=>!fixture()&&safeUrl(v,true)).slice(0,12):[];
    if(photos.length){
     const gallery=append(detail,"div","");gallery.style.cssText="display:flex;flex-wrap:wrap;gap:10px";
     for(const value of photos){
      const a=append(gallery,"a");a.href=safeUrl(value,true);a.target="_blank";a.rel="noopener noreferrer";
      const img=append(a,"img");img.src=checkedViews.get(row)?.find(v=>v.frame.url===value)?.src||a.href;img.alt="Seller photograph — open full size";img.loading="lazy";img.referrerPolicy="no-referrer";img.style.cssText="max-width:120px;max-height:120px;object-fit:contain";
     }
    }else append(detail,"p","","No additional photographs available.");
    append(detail,"p","","Check disc serials, packaging, contents and condition against the original listing. Photos are not independently authenticated.");
    if(automatic&&row.itemId)requestButton(detail,"Refresh listing details");
   }
   renderDetail();
   append(body,"p","v2-provider-attribution",fixture()?"Source: synthetic test fixture":"Source: eBay UK");
   if(!fixture()&&Number.isFinite(Date.parse(row.fetchedAt)))append(body,"p","v2-meta-line","Retrieved "+new Date(row.fetchedAt).toLocaleTimeString());
   const price=append(card,"div","v2-pricecol");append(price,"div","v2-price",money(row.itemPrice));
   append(price,"p","","Item price");
   if(row.postageEstimate!=null)append(price,"p","","Postage estimate: "+money(row.postageEstimate));
   append(price,"p","","Delivery unconfirmed");
  }
  comparison.update();
  if(!visible.length)append(output,"p","v2-preview-note",candidates.length?"No copies in this view. Choose All copies to see the other results.":"No candidates in the pages checked meet the selected filters. Try broader criteria or check more listings.");
  if(Number.isInteger(data.nextOffset)){
   const controls=append(output,"div","gr-ebay-controls");
   if(data.discovery)append(controls,"p","","Check the next page of the original search for one additional request.");
   const button=append(controls,"button","v2-search-submit","Check more eBay listings");button.type="button";
   const notice=append(controls,"p","","");notice.setAttribute("role","status");button.addEventListener("click",()=>more(button,notice));
  }else append(output,"p","v2-preview-note","End of this bounded search. Other listings may exist; refine your search to find more.");
 }
 // Fixed owner diagnostics only. Never render arbitrary response text.
 const failureHints=new Map([
  ["TIMEOUT","The marketplace request timed out."],
  ["NETWORK","The marketplace connection failed."],
  ["PROVIDER_LIMIT","The marketplace rate limit was reached."],
  ["PROVIDER_ACCESS","The marketplace declined app access."],
  ["PROVIDER_AUTH","Marketplace authentication failed."],
  ["PROVIDER_HTTP","The marketplace returned an error."],
  ["PROVIDER_DATA","The marketplace response was invalid."],
  ["LOOKUP","The listing lookup failed."],
  ["PROCESSING","GrailRaven could not process the results."],
  ["RESERVATION","GrailRaven could not reserve a request."]
 ]);
 async function run(target,status,{expanded=false}={}){
  if(!enabled())return;
  const previous=expanded&&current()&&targetParams(active.target).toString()===targetParams(target).toString()?active:null;
  if(previous){if(controller||detailController)return;}else stop();
  hideExamples();$("resultsHeading").textContent="Searching eBay UK…";
  status.textContent="Checking "+(fixture()?"synthetic preview":"live eBay UK")+" candidates…";
  const ctrl=new AbortController();controller=ctrl;
  const params=targetParams(target);
  if(expanded&&ownerEnabled)params.set("discovery","expanded");
  try{
   const response=await requestPreview("search",params,ctrl.signal);
   const data=await response.json().catch(()=>({}));
   if(ctrl.signal.aborted)return;
   if(accessLost(response))return;
   if(!response.ok||!Array.isArray(data.candidates))throw Object.assign(new Error("unavailable"),{status:response.status,stage:response.headers.get("x-grailraven-search-failure")});
   clearTimeout(expiry);
   cancelPhotos();
   active={data,target,additionalPages:0,unavailable:new Set(data.unavailableIds||[]),expiresAt:Date.now()+300000};
   const startedBroad=target.editionPreference==="any";
   if(ownerEnabled&&!expanded&&["any","original","budget-ok"].includes(target.editionPreference)&&
     data.candidates.every(r=>startedBroad?r.strictEdition:r.anyEdition)){
    active.startedBroad=startedBroad;
    active.strictScope=startedBroad?"budget-ok":target.editionPreference;
    for(const row of data.candidates){
     const {tier,rank,evidence,cautions,editionOnlyReview,contentsOnlyReview,photoGap,unresolved}=row;
     row[startedBroad?"anyEdition":"strictEdition"]={tier,rank,evidence,cautions,editionOnlyReview,contentsOnlyReview,photoGap,unresolved};
    }
   }
   render();photoCheck(data.candidates);
   status.textContent=fixture()?"Synthetic fixture preview.":data.discovery?.partial?"Expanded search returned partial results.":data.discovery?"Expanded eBay UK search completed.":"Live eBay UK search completed.";
   expiry=setTimeout(expire,300000);
  }catch(e){
   if(ctrl.signal.aborted)return;
   const hint=ownerEnabled&&e.status===503&&failureHints.get(e.stage);
   const reason=hint?hint+" ":"";
   if(previous&&active===previous&&current()){
    render();status.textContent=e.status===429?"Private testing limit reached. Your previous results are still available.":reason+"Could not find more listings. Your previous results are still available.";return;
   }
   $("resultsHeading").textContent="eBay search unavailable";$("resultNote").textContent="No current listings can be shown.";
   if(e.status===429)status.textContent="Private testing limit reached. Try again when the allowance refreshes.";
   else if(!ownerEnabled)status.textContent="Search failed. Check the local preview server and try again.";
   else if(e.status===503)status.textContent="Search temporarily unavailable (503). "+reason+"This attempt may have used a request. Check your allowance before trying again later.";
   else status.textContent="Private search could not complete. Check your connection and allowance before trying again.";
  }finally{if(controller===ctrl)controller=null;}
 }
 let initialized=false,checking=null;
 async function init(){
  if(!localEnabled()&&!ownerEnabled){
   if(!checking)checking=checkOwner().finally(()=>{checking=null;});
   ownerEnabled=await checking;
  }
  if(!enabled()||initialized)return;
  initialized=true;
  if(ownerEnabled&&$("ownerReleaseScope")){
   $("legacyReleaseScope").hidden=true;
   $("ownerReleaseScope").hidden=false;
   document.dispatchEvent?.(new Event("ownerSearchReady"));
  }
  if(ownerEnabled&&$("ownerPhotoCheck")){
   $("ownerPhotoTools").hidden=false;
   $("ownerPhotoCheck").addEventListener("change",()=>{
    cancelPhotos();
    if(active)render();
    $("ownerPhotoProgress").textContent=photosEnabled()?"Automatic checks enabled for the next search.":"Automatic checks off.";
   });
   function clearReferences(){
    $("ownerBooklet").value="";$("ownerDisc").value="";
   }
   $("game")?.addEventListener("input",clearReferences);
   document.querySelectorAll?.(".v2-platform").forEach(button=>button.addEventListener("click",clearReferences));
   window.addEventListener("pagehide",clearReferences);
  }
  $("regionUs").checked=false;$("regionUs").disabled=true;
  // A delayed capability check must never erase an entered or restored limit.
  $("privatePriceHelp").hidden=false;
  $("maxPrice").placeholder="Optional — delivery unconfirmed";
  $("sortResults").options[1].text="Item price: Low to high";$("sortResults").options[2].disabled=true;
  $("sortResults").addEventListener("change",()=>{if(active)render();});
  $("demoBanner").hidden=true;
  $("demoResults").style.display="none";
  $("resultsHeading").textContent="Private eBay preview — choose a game";
  $("resultNote").textContent=fixture()?"Synthetic test data only.":"Live eBay UK search; results are not independently verified.";
  window.addEventListener("pagehide",stop);
  window.addEventListener("pageshow",event=>{if(event.persisted&&ownerRequested()){stop();window.location.reload();}});
  document.addEventListener("visibilitychange",()=>{if(active)current();});
 }
 window.GrailRavenEbayPreview={enabled,init,stop,run,switchRelease};
})();
