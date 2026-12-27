// Owner-only localhost preview. --wikidata serves just the source search page
// and its dependencies so no incumbent build or production index is required.
// Default fixture mode needs no credentials. --live explicitly permits live API calls.
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {fileURLToPath} from "node:url";
import {buildCatalogueSearchIndex} from "../shared/catalogue-core.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {createEbayBrowseClient} from "../backend/ebay-browse-provider.js";
import {handleEbaySearch,EBAY_SEARCH_PATH,EBAY_DETAIL_PATH} from "../backend/ebay-search-response.js";
import {independentIndex,searchAssets,sampleGames} from "./independent-preview.mjs";
const args=process.argv.slice(2);
const photos=args.length===3&&["--sample","--live"].includes(args[0])&&args[1]==="--photos"&&args[2]&&!args[2].startsWith("-")?args.splice(1,2)[1]:null;
const sample=args.includes("--sample");
const independent=sample||args.includes("--wikidata");
const validSample=sample&&args.length===1;
const validCandidate=args.length===2&&args[0]==="--wikidata"&&args[1]&&!args[1].startsWith("-");
const standard=args.every(arg=>["--live","--artwork-demo"].includes(arg));
if(!validSample&&!validCandidate&&!standard)
 throw Error("Use --sample or --wikidata candidate.json alone. Each only supports simulated listings.");
const root=fileURLToPath(new URL("../",import.meta.url));
const directory=independent?resolve(root):resolve(root,"dist/public");
const live=!independent&&args.includes("--live");
const photoMode=photos?await (await import("./search-photos.mjs")).photoPreview(JSON.parse(await readFile(photos,"utf8")),live):null;
const artworkDemo=!independent&&args.includes("--artwork-demo");
const approvedArtwork=!independent&&process.env.CATALOGUE_ARTWORK_ENABLED==="true";
const port=independent?8790:8789,origin="http://127.0.0.1:"+port;
async function loadIndex(){
 if(sample)return sampleGames;
 if(independent)return independentIndex(JSON.parse(await readFile(resolve(args[1]),"utf8")));
 const document=JSON.parse(await readFile(resolve(root,"catalogue/base-catalogue.json"),"utf8"));
 const aliases=JSON.parse(await readFile(resolve(root,"catalogue/search-aliases.json"),"utf8"));
 return buildCatalogueSearchIndex(document,aliases.aliases||{},aliases.suppressAliases||{},{includeArtwork:approvedArtwork});
}
const catalogueIndex=await loadIndex();
const identityResolver=createCatalogueIdentityResolver(catalogueIndex);
// Original geometric design samples, not publisher artwork or release evidence.
// Never change the canonical dataset or emit these in a production build.
const sampleTitles=new Map([["PS1|Final Fantasy VII","#456b79"],["PS1|Silent Hill","#78645a"],["PS1|Metal Gear Solid","#56715b"],["Dreamcast|Shenmue","#8b6a48"],["PS1|Resident Evil 2","#75444e"],["PS1|Castlevania: Symphony of the Night","#65587e"]]);
const samplePaths=new Map();
const previewIndex=catalogueIndex.map(game=>{
 const color=sampleTitles.get(game.platform+"|"+game.title);
 if(!artworkDemo||!color||game.artwork)return game;
 const path="/__artwork_demo/"+encodeURIComponent(game.id)+".svg";
 samplePaths.set(path,color);
 return {...game,artwork:{kind:"DESIGN_FIXTURE",source:"GrailRaven private design sample",rightsStatus:"APPROVED",assetUrl:path,backdropAllowed:true}};
});
function sampleSvg(color){
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640"><rect width="640" height="640" fill="#10151c"/><circle cx="320" cy="270" r="230" fill="'+color+'"/><path d="M0 490L190 220 345 430 470 185 640 490V640H0Z" fill="#161e27"/><circle cx="320" cy="270" r="188" stroke="#e7dfcf" stroke-opacity=".7" stroke-width="2" fill="none"/><path d="M80 515H560" stroke="#e7dfcf" stroke-opacity=".7"/><text x="320" y="565" text-anchor="middle" font-size="24" font-family="sans-serif" fill="#e7dfcf">DESIGN SAMPLE</text></svg>';
}
const runtime="window.APP_CONFIG=Object.freeze({accountSyncEnabled:false,catalogueArtworkEnabled:"+(artworkDemo||approvedArtwork)+",artworkFixture:"+artworkDemo+",apiBase:'',ebayPreviewEnabled:true,ebayPreviewFixture:"+(!live)+"});window.RETRONOMAD_CONFIG=window.APP_CONFIG;";
const fixtureClient={async search(t,{offset=0}={}){
 const configured=photoMode&&!live?photoMode.rows(t):null;
 if(configured)return {rows:offset?[]:configured,total:configured.length,hasMore:false};
 const rows=[
  {title:t.game+" "+t.platform+" PAL UK black label CIB",itemPrice:24.99,postageEstimate:3},
  {title:t.game+" "+t.platform+" PAL Platinum CIB",itemPrice:19.99,postageEstimate:0},
  {title:t.game+" "+t.platform+" boxed",itemPrice:14.99,postageEstimate:null}
 ].map((r,i)=>({source:"ebay",externalId:"v1|"+String(900000000000+i)+"|0",canonicalUrl:"",imageUrl:"",currency:"GBP",...r}));
 if(offset===20)return {rows:[rows[0],{...rows[2],externalId:"v1|900000000003|0",title:t.game+" "+t.platform+" PAL UK black label complete"}],total:4,hasMore:false};
 return {rows,total:4,hasMore:true};
},async getItem(id,target){
 const first=await this.search(target),second=await this.search(target,{offset:20});
 const row=[...first.rows,...second.rows].find(r=>r.externalId===id);
 return row?{...row,description:"Synthetic fixture description — not a live listing.",images:[]}:null;
}};
let client;
try{
 client=live?createEbayBrowseClient({clientId:process.env.EBAY_PRODUCTION_CLIENT_ID,clientSecret:process.env.EBAY_PRODUCTION_CLIENT_SECRET}):fixtureClient;
}finally{
 delete process.env.EBAY_PRODUCTION_CLIENT_ID;
 delete process.env.EBAY_PRODUCTION_CLIENT_SECRET;
}
await readFile(resolve(directory,"search.html"));
let searches=0,last=0,inflight=false;
function reserve(){
 if(searches>=30||Date.now()-last<1000)return false;
 searches++;last=Date.now();return true;
}
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8"};
const baseHeaders={"cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","x-frame-options":"DENY"};
function send(res,status,body,type="text/plain; charset=utf-8"){
 res.writeHead(status,{...baseHeaders,"content-type":type});res.end(body);
}
const server=createServer(async(req,res)=>{
 try{
  if(req.headers.host!=="127.0.0.1:"+port||req.method!=="GET")return send(res,403,"Forbidden");
  const url=new URL(req.url,origin);
  if(url.origin!==origin)return send(res,403,"Forbidden");
  if([EBAY_SEARCH_PATH,EBAY_DETAIL_PATH].includes(url.pathname)){
   if(req.headers["x-grailraven-preview"]!=="1"||(req.headers["sec-fetch-site"]&&req.headers["sec-fetch-site"]!=="same-origin"))return send(res,403,"Forbidden");
   if(inflight)return send(res,429,JSON.stringify({error:"search_busy"}),"application/json");
   inflight=true;
   try{
    const result=await handleEbaySearch(new Request(url),{enabled:true,identityResolver,client,reserve,limit:20,allowExpanded:independent});
    if(photoMode&&result.ok){
     const data=await result.json();
     await photoMode.annotate(data,Object.fromEntries(url.searchParams));
     return send(res,result.status,JSON.stringify(data),"application/json; charset=utf-8");
    }
    return send(res,result.status,await result.text(),"application/json; charset=utf-8");
   }finally{inflight=false;}
  }
  if(artworkDemo&&samplePaths.has(url.pathname))return send(res,200,sampleSvg(samplePaths.get(url.pathname)),"image/svg+xml");
  if((independent||artworkDemo||approvedArtwork)&&url.pathname==="/catalogue-index.js")return send(res,200,"window.BASE_CATALOGUE_INDEX="+JSON.stringify(previewIndex)+";",mime[".js"]);
  if(url.pathname==="/runtime-config.js")return send(res,200,runtime,mime[".js"]);
  if(url.pathname==="/health")return send(res,200,JSON.stringify({preview:true,fixture:!live,catalogueRecords:identityResolver.size}),mime[".json"]);
  if(url.pathname.startsWith("/api/")||url.pathname.startsWith("/internal/"))return send(res,404,"Not available in preview");
  const name=["/","/search"].includes(url.pathname)?"search.html":url.pathname.slice(1);
  if(independent){
   if(name==="search.html"){
    const html=await readFile(resolve(root,name),"utf8");
    const label=sample?"Sample games only · "+sampleGames.map(g=>g.title+" ("+g.platform+")").join(" · "):"Independent catalogue preview";
    const notice='<p role="note" style="padding:12px;text-align:center;color:#fff;background:#293047">'+label+' · Simulated listings only</p>';
    return send(res,200,html.replace('<header class="v2-hero"',notice+'<header class="v2-hero"'),mime[".html"]);
   }
   if(name==="release-evidence.js")return send(res,200,"window.RELEASE_EVIDENCE=[];",mime[".js"]);
   if(!searchAssets.has(name))return send(res,404,"Search preview only");
  }
  if(!/^[a-zA-Z0-9_./-]+$/.test(name)||name.split("/").some(p=>p.startsWith(".")))return send(res,404,"Not found");
  const file=resolve(directory,name),type=mime[extname(file)];
  if(!type||!file.startsWith(directory+sep))return send(res,404,"Not found");
  try{return send(res,200,await readFile(file),type);}catch{return send(res,404,"Not found");}
 }catch{return send(res,500,"Preview unavailable");}
});
server.listen(port,"127.0.0.1",()=>console.log(independent?
 "Independent catalogue fixture preview: "+origin+"/search (Ctrl+C to stop). Simulated listings only.":
 "GrailRaven private "+(live?"LIVE":"FIXTURE")+" preview: "+origin+"/search (Ctrl+C to stop). Maximum 30 Browse requests per run; no listing storage."));
