// Owner-only localhost preview using the actual built GrailRaven search page.
// Default fixture mode needs no credentials. --live explicitly permits live API calls.
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {fileURLToPath} from "node:url";
import {buildCatalogueSearchIndex} from "../shared/catalogue-core.js";
import {createCatalogueIdentityResolver} from "../backend/catalogue-identity.js";
import {createEbayBrowseClient} from "../backend/ebay-browse-provider.js";
import {handleEbaySearch,EBAY_SEARCH_PATH,EBAY_DETAIL_PATH} from "../backend/ebay-search-response.js";
const root=fileURLToPath(new URL("../",import.meta.url));
const directory=resolve(root,"dist/public");
const live=process.argv.includes("--live");
const port=8789,origin="http://127.0.0.1:"+port;
const document=JSON.parse(await readFile(resolve(root,"catalogue/base-catalogue.json"),"utf8"));
const aliases=JSON.parse(await readFile(resolve(root,"catalogue/search-aliases.json"),"utf8"));
const identityResolver=createCatalogueIdentityResolver(buildCatalogueSearchIndex(document,aliases.aliases||{},aliases.suppressAliases||{}));
const runtime="window.APP_CONFIG=Object.freeze({accountSyncEnabled:false,catalogueArtworkEnabled:false,apiBase:'',ebayPreviewEnabled:true,ebayPreviewFixture:"+(!live)+"});window.RETRONOMAD_CONFIG=window.APP_CONFIG;";
const fixtureClient={async search(t,{offset=0}={}){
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
    const result=await handleEbaySearch(new Request(url),{enabled:true,identityResolver,client,reserve,limit:20});
    return send(res,result.status,await result.text(),"application/json; charset=utf-8");
   }finally{inflight=false;}
  }
  if(url.pathname==="/runtime-config.js")return send(res,200,runtime,mime[".js"]);
  if(url.pathname==="/health")return send(res,200,JSON.stringify({preview:true,fixture:!live,catalogueRecords:identityResolver.size}),mime[".json"]);
  if(url.pathname.startsWith("/api/")||url.pathname.startsWith("/internal/"))return send(res,404,"Not available in preview");
  const name=["/","/search"].includes(url.pathname)?"search.html":url.pathname.slice(1);
  if(!/^[a-zA-Z0-9_./-]+$/.test(name)||name.split("/").some(p=>p.startsWith(".")))return send(res,404,"Not found");
  const file=resolve(directory,name),type=mime[extname(file)];
  if(!type||!file.startsWith(directory+sep))return send(res,404,"Not found");
  try{return send(res,200,await readFile(file),type);}catch{return send(res,404,"Not found");}
 }catch{return send(res,500,"Preview unavailable");}
});
server.listen(port,"127.0.0.1",()=>console.log("GrailRaven private "+(live?"LIVE":"FIXTURE")+" preview: "+origin+"/search (Ctrl+C to stop). Maximum 30 Browse requests per run; no listing storage."));
