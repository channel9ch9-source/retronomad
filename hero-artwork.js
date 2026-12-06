// Selected-game artwork renderer. No listing data, provider fetches or storage.
// Only approved catalogue artwork is eligible. A separate backdrop permission
// is required because a cropped/blurred decorative reuse may be restricted.
(function(){
 "use strict";
 function safeArtworkUrl(value){
  if(typeof value!=="string"||!value.trim())return "";
  try{
   const u=new URL(value,window.location.origin);
   if(u.username||u.password||u.hash)return "";
   if(u.protocol==="https:"&&!u.port)return u.href;
   if(u.origin===window.location.origin&&u.protocol==="http:"&&u.hostname==="127.0.0.1")return u.href;
   return "";
  }catch{return "";}
 }
 function create(root){
  const $=id=>root.getElementById(id);
  const cover=$("heroArtImage"),backdrop=$("heroBackdropImage"),title=$("heroArtTitle"),note=$("heroArtFallbackNote"),credit=$("heroArtworkCredit");
  let generation=0;
  function clearImage(node){node.onload=null;node.onerror=null;node.hidden=true;node.removeAttribute("src");}
  function show(game,fallbackTitle=""){
   const version=++generation;
   const name=String(fallbackTitle||game?.title||"Select a game").trim()||"Select a game";
   clearImage(cover);clearImage(backdrop);cover.alt="";
   title.textContent=name;title.hidden=false;note.hidden=false;note.textContent="Artwork unavailable";
   credit.textContent="";credit.hidden=true;
   const art=game?.artwork,config=window.APP_CONFIG||{};
   if(config.catalogueArtworkEnabled!==true||art?.rightsStatus!=="APPROVED")return;
   const demo=art.kind==="DESIGN_FIXTURE";
   if(demo&&config.artworkFixture!==true)return;
   const url=safeArtworkUrl(art.assetUrl);
   if(!url||!String(art.source||"").trim())return;
   const background=art.backdropAllowed===true?safeArtworkUrl(art.backdropUrl||art.assetUrl):"";
   note.textContent="Loading artwork…";
   cover.alt=demo?name+" — synthetic design sample":name+" catalogue cover artwork";
   cover.onerror=()=>{
    if(version!==generation)return;
    clearImage(cover);clearImage(backdrop);cover.alt="";title.hidden=false;note.hidden=false;note.textContent="Artwork unavailable";credit.hidden=true;credit.textContent="";
   };
   cover.onload=()=>{
    if(version!==generation)return;
    cover.hidden=false;title.hidden=true;note.hidden=true;
    credit.textContent=demo?"Design sample — not official game artwork":String(art.attribution||"");
    credit.hidden=!credit.textContent;
    if(background){
     backdrop.onload=()=>{if(version===generation)backdrop.hidden=false;};
     backdrop.onerror=()=>{if(version===generation)clearImage(backdrop);};
     backdrop.src=background;
    }
   };
   cover.src=url;
  }
  return {show};
 }
 window.GrailRavenHeroArtwork={create,safeArtworkUrl};
})();