// Private preview only; production runtime does not enable this module.
(function(){
 "use strict";
 const $=id=>document.getElementById(id);
 const enabled=()=>window.APP_CONFIG?.ebayPreviewEnabled===true;
 const fixture=()=>window.APP_CONFIG?.ebayPreviewFixture===true;
 let controller=null,expiry=null,active=null;
 const route="/api/marketplace/ebay/uk";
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
 function stop(){controller?.abort();controller=null;clearTimeout(expiry);expiry=null;active=null;if(enabled())$("liveResults")?.replaceChildren();}
 function hideExamples(){$("demoResults").style.display="none";$("demoBanner").hidden=true;}
 function render(){
  if(!active)return;
  const {data,target}=active;
  const rows=Array.isArray(data.candidates)?data.candidates:[];
  const visible=rows.filter(r=>["LIKELY_MATCH","NEEDS_REVIEW"].includes(r.tier));
  if($("sortResults").selectedIndex===1)visible.sort((a,b)=>(a.itemPrice??Infinity)-(b.itemPrice??Infinity));
  const output=$("liveResults");output.replaceChildren();hideExamples();
  $("resultsHeading").textContent=visible.length+" "+(fixture()?"simulated":"eBay UK")+" candidates for “"+target.game+"”";
  $("resultNote").textContent=(fixture()?"PRIVATE FIXTURE PREVIEW — no live listings. ":"Private eBay UK preview. ")+rows.filter(r=>r.tier==="EXCLUDED").length+" excluded by your filters. Seller evidence only; photos are not independently verified. Item price is not a confirmed delivered total. Results expire after 5 minutes.";
  for(const row of visible){
   const card=append(output,"article","v2-card"),cover=append(card,"div","v2-cover");
   const photo=!fixture()&&safeUrl(row.imageUrl,true);
   if(photo){const img=append(cover,"img");img.src=photo;img.alt="Seller listing photograph";img.loading="lazy";img.referrerPolicy="no-referrer";img.style.cssText="max-width:100%;max-height:165px;object-fit:contain;display:block";}
   else append(cover,"div","v2-cover-main",target.game.slice(0,24));
   const body=append(card,"div","v2-cardbody"),chips=append(body,"div","v2-chips");
   append(chips,"span","v2-chip review",row.tier==="LIKELY_MATCH"?"Likely match — seller evidence":"Needs review");
   append(body,"h3","v2-title",row.title||"Untitled candidate");
   append(body,"p","v2-meta-line",[row.edition,row.completeness,row.market,row.condition].filter(Boolean).join(" · "));
   if(Array.isArray(row.evidence)&&row.evidence.length){
    append(body,"strong","","Supporting evidence");const ul=append(body,"ul","v2-desc");row.evidence.forEach(v=>append(ul,"li","",v));
   }
   if(Array.isArray(row.cautions)&&row.cautions.length){
    append(body,"strong","","Checks still needed");const ul=append(body,"ul","v2-desc");row.cautions.forEach(v=>append(ul,"li","",v));
   }
   const href=!fixture()&&safeUrl(row.url);
   if(href){const a=append(body,"a","","View original listing on eBay ↗");a.href=href;a.target="_blank";a.rel="noopener noreferrer";}
   append(body,"p","v2-provider-attribution",fixture()?"Source: synthetic test fixture":"Source: eBay UK");
   const price=append(card,"div","v2-pricecol");append(price,"div","v2-price",money(row.itemPrice));
   append(price,"p","","Item price");
   if(row.postageEstimate!=null)append(price,"p","","Postage estimate: "+money(row.postageEstimate));
   append(price,"p","","Delivered total unconfirmed");
  }
  if(!visible.length)append(output,"p","v2-preview-note","No candidates in this search page meet the selected filters. Try broader criteria; other listings may exist.");
 }
 async function run(target,status){
  stop();hideExamples();$("resultsHeading").textContent="Searching eBay UK…";
  status.textContent="Checking "+(fixture()?"synthetic preview":"live eBay UK")+" candidates…";
  const ctrl=new AbortController();controller=ctrl;
  const params=new URLSearchParams();
  for(const k of ["catalogueId","game","platform","releasePreference","editionPreference","completeness","condition","englishRequired","excludeBundles","excludePromo","maxDeliveredGbp"])if(target[k]!=null)params.set(k,String(target[k]));
  try{
   const response=await fetch(route+"?"+params,{signal:ctrl.signal,cache:"no-store",headers:{accept:"application/json","x-grailraven-preview":"1"}});
   const data=await response.json().catch(()=>({}));
   if(ctrl.signal.aborted)return;
   if(!response.ok)throw Object.assign(new Error("unavailable"),{status:response.status});
   active={data,target};render();
   status.textContent=fixture()?"Synthetic fixture preview.":"Live eBay UK search completed.";
   expiry=setTimeout(()=>{stop();$("resultsHeading").textContent="Results expired";$("resultNote").textContent="Search again for current listings.";status.textContent="Refresh required.";},300000);
  }catch(e){
   if(ctrl.signal.aborted)return;
   $("resultsHeading").textContent="eBay search unavailable";$("resultNote").textContent="No current listings can be shown.";
   status.textContent=e.status===429?"Private preview search budget reached.":"Search failed. Check the local preview server and try again.";
  }finally{if(controller===ctrl)controller=null;}
 }
 function init(){
  if(!enabled())return;
  $("regionUs").checked=false;$("regionUs").disabled=true;
  $("maxPrice").value="";$("maxPrice").placeholder="Optional — delivery unconfirmed";
  $("sortResults").options[1].text="Item price: Low to high";$("sortResults").options[2].disabled=true;
  $("sortResults").addEventListener("change",()=>{if(active)render();});
  $("demoBanner").hidden=true;
  $("demoResults").style.display="none";
  $("resultsHeading").textContent="Private eBay preview — choose a game";
  $("resultNote").textContent=fixture()?"Synthetic test data only.":"Live eBay UK search; results are not independently verified.";
  window.addEventListener("pagehide",stop);
 }
 window.GrailRavenEbayPreview={enabled,init,stop,run};
})();
